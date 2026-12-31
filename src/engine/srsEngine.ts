import {
  SG_SRS_RULES,
  calculateSgIncomeTax,
  getLockedRetirementAge,
  getMarginalTaxRate,
} from './sgRules';
import type {
  AccumulationYearRow,
  DrawdownYearRow,
  ModelAssumptions,
  PastYearEntry,
  SensitivityPoint,
  SimulationResult,
  SimulationSummary,
  UserProfile,
} from '../types';

export function getAccumulationYears(profile: UserProfile): number[] {
  const lockedAge = getLockedRetirementAge(profile.firstContributionCohort);
  const count = Math.max(0, lockedAge - profile.currentAge);
  return Array.from({ length: count }, (_, idx) => profile.currentYear + idx);
}

export function getDrawdownYears(profile: UserProfile): number[] {
  const lockedAge = getLockedRetirementAge(profile.firstContributionCohort);
  const startYear = profile.currentYear + Math.max(0, lockedAge - profile.currentAge);
  return Array.from({ length: SG_SRS_RULES.drawdownWindowYears }, (_, idx) => startYear + idx);
}

export function getYearlyProfileInput(
  profile: UserProfile,
  year: number,
): { salary: number; contribution: number; existingReliefs: number } {
  const override = profile.profileMode === 'detailed' ? profile.yearlyPlan[year] : undefined;
  const rawSalary = override?.salary ?? profile.annualSalary;
  const rawContribution = override?.contribution ?? profile.annualContribution;
  const rawReliefs = override?.existingReliefs ?? profile.existingReliefs;

  return {
    salary: Math.max(0, rawSalary),
    contribution: Math.min(SG_SRS_RULES.annualContributionCap, Math.max(0, rawContribution)),
    existingReliefs: Math.max(0, rawReliefs),
  };
}

/**
 * Compute exact level withdrawal for remaining balance over variable annual return rates,
 * assuming end-of-year withdrawal (balance compounds first, then withdrawn), draining to 0.
 */
function computeLevelWithdrawal(balance: number, remainingRates: number[]): number {
  const n = remainingRates.length;
  if (n <= 0 || balance <= 0) return 0;
  if (n === 1) {
    return balance * Math.max(0, 1 + remainingRates[0]);
  }

  let discountSum = 0;
  let discount = 1;
  let valid = true;

  for (let i = 0; i < n; i++) {
    const factor = 1 + remainingRates[i];
    if (factor <= 0.0001) {
      valid = false;
      break;
    }
    discount /= factor;
    discountSum += discount;
  }

  if (!valid || discountSum <= 0) {
    return (balance * Math.max(0, 1 + remainingRates[0])) / n;
  }

  return balance / discountSum;
}

function getEffectiveSavingsRate(
  assumptions: ModelAssumptions,
  cashReturnPct: number,
): number {
  if (assumptions.taxSavingsMode === 'spent') return 0;
  if (assumptions.taxSavingsMode === 'same-as-srs') return cashReturnPct;
  return assumptions.taxSavingsReturnPct;
}

export interface PastYearTaxRow extends PastYearEntry {
  deductibleContribution: number;
  chargeableIncomeBefore: number;
  chargeableIncomeAfter: number;
  marginalRatePct: number;
  taxWithoutSrs: number;
  taxWithSrs: number;
  taxSaved: number;
}

export function computePastYearTaxRow(entry: PastYearEntry): PastYearTaxRow {
  const salary = Math.max(0, entry.salary);
  const existingReliefs = Math.max(0, entry.existingReliefs);
  const contribution = Math.min(SG_SRS_RULES.annualContributionCap, Math.max(0, entry.contribution));

  const reliefRoomLeft = Math.max(0, SG_SRS_RULES.overallReliefCap - existingReliefs);
  const deductibleContribution = Math.min(contribution, reliefRoomLeft);
  const chargeableIncomeBefore = Math.max(
    0,
    salary - Math.min(existingReliefs, SG_SRS_RULES.overallReliefCap),
  );
  const chargeableIncomeAfter = Math.max(0, chargeableIncomeBefore - deductibleContribution);
  const taxWithoutSrs = calculateSgIncomeTax(chargeableIncomeBefore);
  const taxWithSrs = calculateSgIncomeTax(chargeableIncomeAfter);
  const taxSaved = Math.max(0, taxWithoutSrs - taxWithSrs);
  const marginalRatePct = getMarginalTaxRate(chargeableIncomeBefore) * 100;

  return {
    year: entry.year,
    salary,
    existingReliefs,
    contribution,
    deductibleContribution,
    chargeableIncomeBefore,
    chargeableIncomeAfter,
    marginalRatePct,
    taxWithoutSrs,
    taxWithSrs,
    taxSaved,
  };
}

export function getEffectivePastTaxSavings(profile: UserProfile): number {
  if (!profile.hasExistingSrs) return 0;
  if (profile.pastTaxMode === 'yearly') {
    return profile.pastTaxHistory.reduce(
      (sum, entry) => sum + computePastYearTaxRow(entry).taxSaved,
      0,
    );
  }
  return Math.max(0, profile.pastTaxSavings);
}

export function runSrsSimulation(
  profile: UserProfile,
  assumptions: ModelAssumptions,
): SimulationResult {
  const lockedRetirementAge = getLockedRetirementAge(profile.firstContributionCohort);
  const accumYears = getAccumulationYears(profile);
  const drawdownYears = getDrawdownYears(profile);

  const accumulationRows: AccumulationYearRow[] = [];

  const existingSrsStart = profile.hasExistingSrs ? Math.max(0, profile.existingSrsBalance) : 0;
  const pastTaxSavings = getEffectivePastTaxSavings(profile);
  let srsBalance = existingSrsStart;
  let taxSavingsPool = pastTaxSavings; // Tracks ONLY tax savings (past + future) and their growth
  let withdrawalsPool = 0; // Tracks net after-tax withdrawals received during drawdown
  let directCashPool = existingSrsStart;
  let cumulativeContributed = 0;
  let cumulativeDeductibleContributed = 0;
  let cumulativeFutureTaxSavedNominal = 0;
  let cumulativeTaxSavedNominal = pastTaxSavings;

  // --- Phase 1: Accumulation ---
  for (let i = 0; i < accumYears.length; i++) {
    const year = accumYears[i];
    const age = profile.currentAge + i;
    const { salary, contribution, existingReliefs } = getYearlyProfileInput(profile, year);

    const reliefRoomLeft = Math.max(0, SG_SRS_RULES.overallReliefCap - existingReliefs);
    const deductibleContribution = Math.min(contribution, reliefRoomLeft);

    const ciWithoutSrs = Math.max(0, salary - Math.min(existingReliefs, SG_SRS_RULES.overallReliefCap));
    const ciWithSrs = Math.max(0, ciWithoutSrs - deductibleContribution);

    const taxWithoutSrs = calculateSgIncomeTax(ciWithoutSrs);
    const taxWithSrs = calculateSgIncomeTax(ciWithSrs);
    const taxSaved = Math.max(0, taxWithoutSrs - taxWithSrs);
    const effectiveEntryRatePct = contribution > 0 ? (taxSaved / contribution) * 100 : 0;

    const grossReturnPct = assumptions.returnOverrides[year] ?? assumptions.accumulationReturnPct;
    const cashReturnPct = grossReturnPct;
    const srsNetReturnPct = grossReturnPct - assumptions.srsFeeDragPct;
    const taxSavingsReturnPct = getEffectiveSavingsRate(assumptions, srsNetReturnPct);

    const srsStartBalance = srsBalance;
    const srsPreGrowth = srsStartBalance + contribution;
    const srsGrowth = srsPreGrowth * (srsNetReturnPct / 100);
    srsBalance = Math.max(0, srsPreGrowth + srsGrowth);

    // Count tax savings outside SRS (tax-free capital gains in Singapore).
    // In 'spent' mode, taxSavingsReturnPct is 0% so principal is counted at face value with zero growth.
    taxSavingsPool = Math.max(0, (taxSavingsPool + taxSaved) * (1 + taxSavingsReturnPct / 100));

    // Direct Cash Path: invest the exact same gross contribution outside SRS (no fee drag)
    directCashPool = Math.max(0, (directCashPool + contribution) * (1 + cashReturnPct / 100));

    cumulativeContributed += contribution;
    cumulativeDeductibleContributed += deductibleContribution;
    cumulativeFutureTaxSavedNominal += taxSaved;
    cumulativeTaxSavedNominal += taxSaved;

    accumulationRows.push({
      phase: 'accumulation',
      year,
      age,
      salary,
      existingReliefs,
      reliefRoomLeft,
      intendedContribution: contribution,
      deductibleContribution,
      grossReturnPct,
      srsNetReturnPct,
      cashReturnPct,
      taxSavingsReturnPct,
      taxWithoutSrs,
      taxWithSrs,
      taxSaved,
      effectiveEntryRatePct,
      srsStartBalance,
      srsGrowth,
      srsEndBalance: srsBalance,
      taxSavingsEndBalance: taxSavingsPool,
      directCashEndBalance: directCashPool,
      cumulativeContributed,
      cumulativeTaxSavedNominal,
    });
  }

  const srsBalanceAtRetirement = srsBalance;

  // --- Phase 2: Drawdown (up to 10 years, penalty-free on/after locked retirement age) ---
  const drawdownRows: DrawdownYearRow[] = [];
  const otherIncome = Math.max(0, profile.otherRetirementIncome);
  const taxOnOtherIncomeOnly = calculateSgIncomeTax(otherIncome);

  let cumulativeWithdrawalTaxNominal = 0;
  let cumulativeEarlyPenaltyNominal = 0;
  let compoundedWithdrawalTaxAtEnd = 0;

  const isEarlyMode = assumptions.drawdownStrategy === 'early';

  const drawdownNetRates = drawdownYears.map((year) => {
    const gross = assumptions.returnOverrides[year] ?? assumptions.drawdownReturnPct;
    return (gross - assumptions.srsFeeDragPct) / 100;
  });

  for (let k = 0; k < drawdownYears.length; k++) {
    const year = drawdownYears[k];
    const drawdownIndex = k + 1;
    const age = lockedRetirementAge + k;

    const grossReturnPct = assumptions.returnOverrides[year] ?? assumptions.drawdownReturnPct;
    const cashReturnPct = grossReturnPct;
    const srsNetReturnPct = grossReturnPct - assumptions.srsFeeDragPct;
    // During drawdown, net withdrawals received compound at cashReturnPct (matching Direct Cash).
    // The tax savings pool compounds at cashReturnPct too, EXCEPT in 'spent' mode where it stays at 0%
    // (face value only, zero investment growth).
    const taxSavingsReturnPct = assumptions.taxSavingsMode === 'spent' ? 0 : cashReturnPct;

    const srsStartBalance = srsBalance;
    const srsGrowth =
      isEarlyMode && k === 0 ? 0 : srsStartBalance * (srsNetReturnPct / 100);
    const availableAfterGrowth = Math.max(0, srsStartBalance + srsGrowth);

    let withdrawal = 0;
    if (availableAfterGrowth > 0) {
      if (isEarlyMode) {
        withdrawal = k === 0 ? availableAfterGrowth : 0;
      } else if (assumptions.drawdownStrategy === 'lump') {
        withdrawal = k === 0 ? availableAfterGrowth : 0;
      } else if (assumptions.drawdownStrategy === 'custom') {
        if (k === drawdownYears.length - 1) {
          withdrawal = availableAfterGrowth; // Deemed withdrawal of remaining balance in Year 10
        } else {
          const requested = Math.max(0, assumptions.customWithdrawals[drawdownIndex] ?? 0);
          withdrawal = Math.min(availableAfterGrowth, requested);
        }
      } else {
        // Optimal level 10-year drawdown
        const remainingRates = drawdownNetRates.slice(k);
        const level = computeLevelWithdrawal(srsStartBalance, remainingRates);
        withdrawal = k === drawdownYears.length - 1 ? availableAfterGrowth : Math.min(availableAfterGrowth, level);
      }
    }

    const taxableFraction = isEarlyMode
      ? SG_SRS_RULES.earlyTaxableFraction
      : SG_SRS_RULES.retirementTaxableFraction;
    const taxableWithdrawal = withdrawal * taxableFraction;
    const earlyPenalty = isEarlyMode ? withdrawal * SG_SRS_RULES.earlyWithdrawalPenaltyRate : 0;

    const taxOnTotalIncome = calculateSgIncomeTax(otherIncome + taxableWithdrawal);
    const withdrawalTaxPaid = Math.max(0, taxOnTotalIncome - taxOnOtherIncomeOnly);
    const totalSrsCost = withdrawalTaxPaid + earlyPenalty;
    const effectiveExitTaxRatePct = withdrawal > 0 ? (totalSrsCost / withdrawal) * 100 : 0;
    const netWithdrawalReceived = Math.max(0, withdrawal - totalSrsCost);

    srsBalance = Math.max(0, availableAfterGrowth - withdrawal);

    // Keep tax savings pool and net withdrawals pool cleanly separated so 'spent' stays at exact 0% growth
    // while net withdrawals compound at cashReturnPct just like Direct Cash.
    taxSavingsPool = Math.max(0, taxSavingsPool * (1 + taxSavingsReturnPct / 100));
    withdrawalsPool = Math.max(0, withdrawalsPool * (1 + cashReturnPct / 100) + netWithdrawalReceived);
    const outsideCashPoolEnd = taxSavingsPool + withdrawalsPool;

    // Compound direct cash benchmark over the exact same drawdown year
    directCashPool = Math.max(0, directCashPool * (1 + cashReturnPct / 100));

    // Compound taxes paid to end of year 10 for apples-to-apples tax comparison
    compoundedWithdrawalTaxAtEnd =
      compoundedWithdrawalTaxAtEnd * (1 + cashReturnPct / 100) + totalSrsCost;

    cumulativeWithdrawalTaxNominal += withdrawalTaxPaid;
    cumulativeEarlyPenaltyNominal += earlyPenalty;

    drawdownRows.push({
      phase: 'drawdown',
      drawdownIndex,
      year,
      age,
      otherTaxableIncome: otherIncome,
      grossReturnPct,
      srsNetReturnPct,
      cashReturnPct,
      taxSavingsReturnPct,
      srsStartBalance,
      srsGrowth,
      withdrawal,
      taxableWithdrawal,
      earlyPenalty,
      taxOnOtherIncomeOnly,
      taxOnTotalIncome,
      withdrawalTaxPaid,
      totalSrsCost,
      effectiveExitTaxRatePct,
      netWithdrawalReceived,
      srsEndBalance: srsBalance,
      taxSavingsPoolEndBalance: outsideCashPoolEnd,
      directCashEndBalance: directCashPool,
      cumulativeWithdrawalTaxNominal,
      cumulativeEarlyPenaltyNominal,
    });
  }

  const totalNominalSrsTaxAndPenalty = cumulativeWithdrawalTaxNominal + cumulativeEarlyPenaltyNominal;
  const nominalTaxExcess = totalNominalSrsTaxAndPenalty - cumulativeTaxSavedNominal;
  const didNominalTaxExceedSavings = nominalTaxExcess > 0;

  const standaloneTaxSavings = taxSavingsPool;
  const srsPathFinalWealth = taxSavingsPool + withdrawalsPool;
  const directCashFinalWealth = directCashPool;
  const netWealthDelta = srsPathFinalWealth - directCashFinalWealth;
  const netWealthDeltaPct =
    directCashFinalWealth > 0 ? (netWealthDelta / directCashFinalWealth) * 100 : 0;
  const doesSrsBeatCash = netWealthDelta >= 0;

  const totalWithdrawals = drawdownRows.reduce((sum, r) => sum + r.withdrawal, 0);
  const totalPastContributions = profile.hasExistingSrs
    ? Math.max(0, profile.pastSrsContributions)
    : 0;
  const existingSrsBalanceSafe = existingSrsStart;
  const existingSrsGain = existingSrsBalanceSafe - totalPastContributions;
  const existingSrsGainPct =
    totalPastContributions > 0 ? (existingSrsGain / totalPastContributions) * 100 : null;
  const totalContributedAllTime = totalPastContributions + cumulativeContributed;

  const avgEntryDenominator =
    cumulativeContributed + (pastTaxSavings > 0 ? totalPastContributions : 0);
  const averageEntryMarginalRatePct =
    avgEntryDenominator > 0 ? (cumulativeTaxSavedNominal / avgEntryDenominator) * 100 : 0;
  const averageEffectiveExitRatePct =
    totalWithdrawals > 0 ? (totalNominalSrsTaxAndPenalty / totalWithdrawals) * 100 : 0;

  const thesisVerdict: SimulationSummary['thesisVerdict'] = didNominalTaxExceedSavings
    ? doesSrsBeatCash
      ? 'nominal-exceeds-wealth-wins'
      : 'nominal-exceeds-wealth-loses'
    : doesSrsBeatCash
      ? 'nominal-lower-wealth-wins'
      : 'nominal-lower-wealth-loses';

  const summary: SimulationSummary = {
    lockedRetirementAge,
    accumulationYears: accumYears.length,
    totalContributed: totalContributedAllTime,
    totalPastContributions,
    totalFutureContributions: cumulativeContributed,
    totalDeductibleContributed: cumulativeDeductibleContributed,
    existingSrsBalance: existingSrsBalanceSafe,
    existingSrsGain,
    existingSrsGainPct,
    srsBalanceAtRetirement,
    totalNominalTaxSaved: cumulativeTaxSavedNominal,
    totalPastTaxSaved: pastTaxSavings,
    totalFutureTaxSaved: cumulativeFutureTaxSavedNominal,
    totalNominalWithdrawalTax: cumulativeWithdrawalTaxNominal,
    totalNominalEarlyPenalty: cumulativeEarlyPenaltyNominal,
    totalNominalSrsTaxAndPenalty,
    nominalTaxExcess,
    didNominalTaxExceedSavings,
    reinvestedTaxSavingsAtEnd: standaloneTaxSavings,
    compoundedWithdrawalTaxAtEnd,
    srsPathFinalWealth,
    directCashFinalWealth,
    netWealthDelta,
    netWealthDeltaPct,
    doesSrsBeatCash,
    averageEntryMarginalRatePct,
    averageEffectiveExitRatePct,
    nominalCrossoverReturnPct: null,
    thesisVerdict,
  };

  return {
    accumulationRows,
    drawdownRows,
    ledger: [...accumulationRows, ...drawdownRows],
    summary,
  };
}

/**
 * Find the flat annual return % (using no per-year overrides) where nominal withdrawal tax + penalty
 * overtakes nominal income tax saved. Returns null if it never crosses between 0% and 100%.
 */
export function findNominalCrossoverReturnPct(
  profile: UserProfile,
  baseAssumptions: ModelAssumptions,
): number | null {
  const evalAt = (pct: number): number => {
    const res = runSrsSimulation(profile, {
      ...baseAssumptions,
      accumulationReturnPct: pct,
      drawdownReturnPct: baseAssumptions.drawdownReturnPct,
      returnOverrides: {},
    });
    return res.summary.nominalTaxExcess;
  };

  // Already exceeds even at 0% return
  if (evalAt(0) > 0) return 0;
  // Never exceeds even at 100% return
  if (evalAt(100) <= 0) return null;

  // Binary search to 0.1% precision
  let low = 0;
  let high = 100;
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2;
    if (evalAt(mid) > 0) {
      high = mid;
    } else {
      low = mid;
    }
  }
  return Math.round(high * 10) / 10;
}

/**
 * Generate a sensitivity curve across uniform annual returns (default 0% to 60%)
 * to visualize the exact thesis crossover.
 */
export function buildReturnSensitivityCurve(
  profile: UserProfile,
  baseAssumptions: ModelAssumptions,
  rates: number[] = [0, 2, 4, 6, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60],
): SensitivityPoint[] {
  return rates.map((returnPct) => {
    const res = runSrsSimulation(profile, {
      ...baseAssumptions,
      accumulationReturnPct: returnPct,
      drawdownReturnPct: baseAssumptions.drawdownReturnPct,
      returnOverrides: {},
    });
    return {
      returnPct,
      nominalTaxSaved: res.summary.totalNominalTaxSaved,
      nominalTaxPaid: res.summary.totalNominalSrsTaxAndPenalty,
      nominalNetTax: res.summary.nominalTaxExcess,
      srsPathWealth: res.summary.srsPathFinalWealth,
      directCashWealth: res.summary.directCashFinalWealth,
      netWealthDelta: res.summary.netWealthDelta,
    };
  });
}
