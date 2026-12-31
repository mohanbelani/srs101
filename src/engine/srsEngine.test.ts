import { describe, expect, it } from 'vitest';
import {
  calculateSgIncomeTax,
  getLockedRetirementAge,
  getMarginalTaxRate,
} from './sgRules';
import {
  findNominalCrossoverReturnPct,
  runSrsSimulation,
} from './srsEngine';
import type { ModelAssumptions, UserProfile } from '../types';

const baseProfile: UserProfile = {
  citizenship: 'sg-pr',
  currentAge: 54,
  currentYear: 2026,
  firstContributionCohort: 'post-2026-07', // locked age 64 => 10 years accumulation
  hasExistingSrs: true,
  existingSrsBalance: 0,
  pastSrsContributions: 0,
  pastTaxSavings: 0,
  pastTaxMode: 'simple',
  pastTaxHistory: [],
  annualSalary: 200_000,
  existingReliefs: 0,
  annualContribution: 15_300,
  profileMode: 'simple',
  yearlyPlan: {},
  otherRetirementIncome: 0,
};

const baseAssumptions: ModelAssumptions = {
  accumulationReturnPct: 50,
  drawdownReturnPct: 0,
  returnOverrides: {},
  srsFeeDragPct: 0,
  taxSavingsMode: 'same-as-srs',
  taxSavingsReturnPct: 7,
  drawdownStrategy: 'even',
  customWithdrawals: {},
};

describe('Singapore Tax Brackets (YA 2024+)', () => {
  it('computes exact IRAS progressive tax checkpoints', () => {
    expect(calculateSgIncomeTax(20_000)).toBe(0);
    expect(calculateSgIncomeTax(30_000)).toBe(200);
    expect(calculateSgIncomeTax(40_000)).toBe(550);
    expect(calculateSgIncomeTax(80_000)).toBe(3_350);
    expect(calculateSgIncomeTax(120_000)).toBe(7_950);
    expect(calculateSgIncomeTax(160_000)).toBe(13_950);
    expect(calculateSgIncomeTax(200_000)).toBe(21_150);
    expect(calculateSgIncomeTax(320_000)).toBe(44_550);
    expect(calculateSgIncomeTax(500_000)).toBe(84_150);
    expect(calculateSgIncomeTax(1_000_000)).toBe(199_150);
    expect(calculateSgIncomeTax(1_100_000)).toBe(223_150);
  });

  it('returns accurate marginal rates', () => {
    expect(getMarginalTaxRate(20_000)).toBe(0);
    expect(getMarginalTaxRate(100_000)).toBe(0.115);
    expect(getMarginalTaxRate(200_000)).toBe(0.18);
    expect(getMarginalTaxRate(1_200_000)).toBe(0.24);
  });

  it('maps statutory retirement age lock-in dates correctly', () => {
    expect(getLockedRetirementAge('pre-2022-07')).toBe(62);
    expect(getLockedRetirementAge('2022-07-to-2026-06')).toBe(63);
    expect(getLockedRetirementAge('post-2026-07')).toBe(64);
    expect(getLockedRetirementAge('not-started')).toBe(64);
  });
});

describe('SRS Engine — 50%/yr Moonshot Thesis', () => {
  it('matches hand-verified 10-year 50%/yr numbers for S$200k earner', () => {
    const res = runSrsSimulation(baseProfile, baseAssumptions);

    expect(res.accumulationRows).toHaveLength(10);
    expect(res.drawdownRows).toHaveLength(10);
    expect(Math.round(res.summary.totalContributed)).toBe(153_000);
    expect(Math.round(res.summary.totalNominalTaxSaved)).toBe(27_540);
    expect(Math.round(res.summary.srsBalanceAtRetirement)).toBe(2_600_925);
    expect(Math.round(res.summary.totalNominalWithdrawalTax)).toBe(94_569);
    expect(res.summary.didNominalTaxExceedSavings).toBe(true);
    // Reinvesting tax savings at the SAME 50%/yr beats cash despite huge nominal tax bill
    expect(res.summary.doesSrsBeatCash).toBe(true);
    expect(Math.round(res.summary.netWealthDelta)).toBe(373_597);
    expect(res.summary.thesisVerdict).toBe('nominal-exceeds-wealth-wins');
  });

  it('flips verdict to SRS LOSES when tax savings are reinvested at only 7%/yr', () => {
    const res = runSrsSimulation(baseProfile, {
      ...baseAssumptions,
      taxSavingsMode: 'custom-rate',
      taxSavingsReturnPct: 7,
    });

    expect(res.summary.didNominalTaxExceedSavings).toBe(true);
    expect(res.summary.doesSrsBeatCash).toBe(false);
    expect(Math.round(res.summary.netWealthDelta)).toBe(-53_855);
    expect(res.summary.thesisVerdict).toBe('nominal-exceeds-wealth-loses');
  });

  it('respects the S$80,000 overall personal income tax relief cap', () => {
    const res = runSrsSimulation(
      { ...baseProfile, existingReliefs: 75_000, annualContribution: 15_300 },
      { ...baseAssumptions, accumulationReturnPct: 5 },
    );

    // Only S$5,000 relief room left
    expect(res.accumulationRows[0].reliefRoomLeft).toBe(5_000);
    expect(res.accumulationRows[0].deductibleContribution).toBe(5_000);
    // At S$200k salary - S$75k reliefs = S$125k CI (15% bracket)
    expect(res.accumulationRows[0].taxSaved).toBe(750);
  });

  it('applies 5% penalty and 100% taxable treatment on early withdrawal', () => {
    const res = runSrsSimulation(baseProfile, {
      ...baseAssumptions,
      drawdownStrategy: 'early',
    });

    const first = res.drawdownRows[0];
    expect(first.earlyPenalty).toBeCloseTo(res.summary.srsBalanceAtRetirement * 0.05, 2);
    expect(first.taxableWithdrawal).toBeCloseTo(res.summary.srsBalanceAtRetirement, 2);
    expect(res.drawdownRows[1].withdrawal).toBe(0);
  });

  it('supports detailed per-year salary overrides', () => {
    const res = runSrsSimulation(
      {
        ...baseProfile,
        profileMode: 'detailed',
        annualSalary: 100_000,
        yearlyPlan: {
          2026: { salary: 100_000 },
          2027: { salary: 350_000 },
        },
      },
      { ...baseAssumptions, accumulationReturnPct: 5 },
    );

    // Year 2026 at S$100k (11.5% marginal)
    expect(Math.round(res.accumulationRows[0].taxSaved)).toBe(1_760);
    // Year 2027 at S$350k (22% marginal)
    expect(Math.round(res.accumulationRows[1].taxSaved)).toBe(3_366);
  });

  it('drains SRS balance to exactly zero over 10 years with compounding drawdown', () => {
    const res = runSrsSimulation(baseProfile, {
      ...baseAssumptions,
      accumulationReturnPct: 10,
      drawdownReturnPct: 12,
    });

    const finalBal = res.drawdownRows[9].srsEndBalance;
    expect(finalBal).toBeCloseTo(0, 6);
    // All 10 withdrawals should be nearly identical
    const w0 = res.drawdownRows[0].withdrawal;
    const w9 = res.drawdownRows[9].withdrawal;
    expect(w9).toBeCloseTo(w0, 2);
  });

  it('finds nominal crossover return between 0% and 50%', () => {
    const crossover = findNominalCrossoverReturnPct(baseProfile, baseAssumptions);
    expect(crossover).not.toBeNull();
    expect(crossover!).toBeGreaterThan(20);
    expect(crossover!).toBeLessThan(50);
  });

  it('tracks past SRS contributions separately from current portfolio value', () => {
    const res = runSrsSimulation(
      {
        ...baseProfile,
        existingSrsBalance: 90_000,
        pastSrsContributions: 60_000,
      },
      { ...baseAssumptions, accumulationReturnPct: 5 },
    );

    expect(res.summary.existingSrsBalance).toBe(90_000);
    expect(res.summary.totalPastContributions).toBe(60_000);
    expect(res.summary.existingSrsGain).toBe(30_000);
    expect(res.summary.existingSrsGainPct).toBeCloseTo(50, 5);
    expect(res.summary.totalFutureContributions).toBe(153_000);
    expect(res.summary.totalContributed).toBe(213_000);
  });

  it('counts tax savings at face value with 0% growth across accum and drawdown when spent', () => {
    const res = runSrsSimulation(baseProfile, {
      ...baseAssumptions,
      accumulationReturnPct: 5,
      drawdownReturnPct: 5,
      taxSavingsMode: 'spent',
    });

    // Each accumulation year holds exact cumulative nominal tax savings (0% compounding)
    const lastAccum = res.accumulationRows[res.accumulationRows.length - 1];
    expect(lastAccum.taxSavingsEndBalance).toBeCloseTo(res.summary.totalNominalTaxSaved, 2);
    // Remains strictly at face value (0% growth) through drawdown too
    expect(res.summary.reinvestedTaxSavingsAtEnd).toBeCloseTo(res.summary.totalNominalTaxSaved, 2);
    // Net wealth delta equals nominal tax savings minus compounded exit tax
    expect(res.summary.netWealthDelta).toBeCloseTo(
      res.summary.totalNominalTaxSaved - res.summary.compoundedWithdrawalTaxAtEnd,
      2,
    );

    // On a 50%/yr moonshot, SRS still loses even with nominal tax savings counted at face value
    const moonshotSpent = runSrsSimulation(baseProfile, {
      ...baseAssumptions,
      accumulationReturnPct: 50,
      drawdownReturnPct: 0,
      taxSavingsMode: 'spent',
    });
    expect(moonshotSpent.summary.doesSrsBeatCash).toBe(false);
    expect(Math.round(moonshotSpent.summary.netWealthDelta)).toBe(-67_029);
  });

  it('includes past tax savings in both nominal totals and tax savings pool', () => {
    const res = runSrsSimulation(
      {
        ...baseProfile,
        existingSrsBalance: 45_000,
        pastSrsContributions: 30_600,
        pastTaxSavings: 3_519,
      },
      {
        ...baseAssumptions,
        accumulationReturnPct: 5,
        drawdownReturnPct: 5,
        taxSavingsMode: 'spent',
      },
    );

    expect(res.summary.totalPastTaxSaved).toBe(3_519);
    expect(res.summary.totalNominalTaxSaved).toBeCloseTo(res.summary.totalFutureTaxSaved + 3_519, 2);
    // In 'spent' mode, past tax savings remain strictly at face value (0% growth)
    expect(res.summary.reinvestedTaxSavingsAtEnd).toBeCloseTo(res.summary.totalNominalTaxSaved, 2);

    const compounded = runSrsSimulation(
      {
        ...baseProfile,
        existingSrsBalance: 45_000,
        pastSrsContributions: 30_600,
        pastTaxSavings: 3_519,
      },
      {
        ...baseAssumptions,
        accumulationReturnPct: 10,
        drawdownReturnPct: 10,
        taxSavingsMode: 'same-as-srs',
      },
    );
    const baselineNoPast = runSrsSimulation(
      {
        ...baseProfile,
        existingSrsBalance: 45_000,
        pastSrsContributions: 30_600,
        pastTaxSavings: 0,
      },
      {
        ...baseAssumptions,
        accumulationReturnPct: 10,
        drawdownReturnPct: 10,
        taxSavingsMode: 'same-as-srs',
      },
    );
    // Past tax savings compound for 10 accum + 10 drawdown = 20 years at 10%
    expect(compounded.summary.netWealthDelta - baselineNoPast.summary.netWealthDelta).toBeCloseTo(
      3_519 * Math.pow(1.1, 20),
      2,
    );
  });

  it('sums year-by-year past tax savings accurately when pastTaxMode is yearly', () => {
    const res = runSrsSimulation(
      {
        ...baseProfile,
        existingSrsBalance: 45_000,
        pastSrsContributions: 30_600,
        pastTaxSavings: 999, // ignored in yearly mode
        pastTaxMode: 'yearly',
        pastTaxHistory: [
          { year: 2024, salary: 120_000, existingReliefs: 20_000, contribution: 15_301 },
          { year: 2025, salary: 130_000, existingReliefs: 15_000, contribution: 15_300 },
        ],
      },
      { ...baseAssumptions, accumulationReturnPct: 5, drawdownReturnPct: 5, taxSavingsMode: 'spent' },
    );

    // 2024: contribution capped at S$15,300; CI=100k (11.5% bracket) => S$1,759.50
    // 2025: CI=115k (11.5% bracket) => S$1,759.50
    expect(res.summary.totalPastTaxSaved).toBeCloseTo(3_519, 2);
    expect(res.summary.totalNominalTaxSaved).toBeCloseTo(res.summary.totalFutureTaxSaved + 3_519, 2);
  });

  it('ignores existing SRS balance, past contributions, and past tax savings when hasExistingSrs is false', () => {
    const res = runSrsSimulation(
      {
        ...baseProfile,
        hasExistingSrs: false,
        existingSrsBalance: 50_000,
        pastSrsContributions: 30_000,
        pastTaxSavings: 5_000,
      },
      { ...baseAssumptions, accumulationReturnPct: 10, drawdownReturnPct: 5 },
    );

    expect(res.summary.existingSrsBalance).toBe(0);
    expect(res.summary.totalPastContributions).toBe(0);
    expect(res.summary.totalPastTaxSaved).toBe(0);
    expect(res.summary.totalContributed).toBe(153_000);
  });
});
