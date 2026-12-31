export type CitizenshipStatus = 'sg-pr';

export type ProfileMode = 'simple' | 'detailed';

export type PastTaxMode = 'simple' | 'yearly';

export interface PastYearEntry {
  year: number;
  salary: number;
  existingReliefs: number;
  contribution: number;
}

export type FirstContributionCohort = 'pre-2022-07' | '2022-07-to-2026-06' | 'post-2026-07' | 'not-started';

export type TaxSavingsMode = 'same-as-srs' | 'custom-rate' | 'spent';

export type DrawdownStrategy = 'even' | 'lump' | 'custom' | 'early';

export interface YearlyOverride {
  salary?: number;
  contribution?: number;
  existingReliefs?: number;
}

export interface UserProfile {
  citizenship: CitizenshipStatus;
  currentAge: number;
  currentYear: number;
  firstContributionCohort: FirstContributionCohort;
  /** Whether the user already has an existing SRS portfolio / past contributions */
  hasExistingSrs: boolean;
  /** Current market value of existing SRS investments + cash */
  existingSrsBalance: number;
  /** Total cumulative SRS principal contributed in the past */
  pastSrsContributions: number;
  /** Estimated total income tax already saved on past SRS contributions */
  pastTaxSavings: number;
  /** Simple total vs year-by-year past tax savings editor */
  pastTaxMode: PastTaxMode;
  /** Past calendar years' salary, reliefs, and SRS contributions (used when pastTaxMode === 'yearly') */
  pastTaxHistory: PastYearEntry[];
  /** Simple mode: flat annual salary (or starting salary before growth) */
  annualSalary: number;
  /** Simple mode: annual existing non-SRS tax reliefs */
  existingReliefs: number;
  /** Simple mode: planned annual SRS contribution (capped at S$15,300) */
  annualContribution: number;
  /** Detailed mode: per-calendar-year overrides keyed by calendar year */
  profileMode: ProfileMode;
  yearlyPlan: Record<number, YearlyOverride>;
  /** Expected annual other taxable income during the 10-year retirement drawdown */
  otherRetirementIncome: number;
}

export interface ModelAssumptions {
  /** Headline annual return % (e.g., 50 means 50%) for accumulation phase */
  accumulationReturnPct: number;
  /** Separate annual return % for the 10-year drawdown phase */
  drawdownReturnPct: number;
  /** Per-year return overrides keyed by calendar year (takes priority over headline rate) */
  returnOverrides: Record<number, number>;
  /** Extra annual fee drag inside SRS vs direct cash investing (percentage points, e.g. 0.4) */
  srsFeeDragPct: number;
  /** How tax savings are treated */
  taxSavingsMode: TaxSavingsMode;
  /** Custom annual return % for tax savings (when taxSavingsMode === 'custom-rate') */
  taxSavingsReturnPct: number;
  /** Drawdown strategy */
  drawdownStrategy: DrawdownStrategy;
  /** Custom annual withdrawal amounts for drawdown years 1..9 (year 10 takes remaining balance) */
  customWithdrawals: Record<number, number>;
}

export interface AccumulationYearRow {
  phase: 'accumulation';
  year: number;
  age: number;
  salary: number;
  existingReliefs: number;
  reliefRoomLeft: number;
  intendedContribution: number;
  deductibleContribution: number;
  grossReturnPct: number;
  srsNetReturnPct: number;
  cashReturnPct: number;
  taxSavingsReturnPct: number;
  taxWithoutSrs: number;
  taxWithSrs: number;
  taxSaved: number;
  effectiveEntryRatePct: number;
  srsStartBalance: number;
  srsGrowth: number;
  srsEndBalance: number;
  /** Cumulative reinvested tax savings (outside SRS, tax-free capital gains) */
  taxSavingsEndBalance: number;
  /** Equivalent cash path: contributing same gross amount directly outside SRS */
  directCashEndBalance: number;
  cumulativeContributed: number;
  cumulativeTaxSavedNominal: number;
}

export interface DrawdownYearRow {
  phase: 'drawdown';
  drawdownIndex: number; // 1..10
  year: number;
  age: number;
  otherTaxableIncome: number;
  grossReturnPct: number;
  srsNetReturnPct: number;
  cashReturnPct: number;
  taxSavingsReturnPct: number;
  srsStartBalance: number;
  srsGrowth: number;
  withdrawal: number;
  taxableWithdrawal: number; // 50% (or 100% if early)
  earlyPenalty: number; // 0 normally, 5% if early
  taxOnOtherIncomeOnly: number;
  taxOnTotalIncome: number;
  withdrawalTaxPaid: number; // incremental tax attributable to SRS withdrawal
  totalSrsCost: number; // withdrawalTaxPaid + earlyPenalty
  effectiveExitTaxRatePct: number; // totalSrsCost / withdrawal
  netWithdrawalReceived: number;
  srsEndBalance: number;
  /** Liquid personal pool holding reinvested tax savings + after-tax withdrawals received */
  taxSavingsPoolEndBalance: number;
  /** Direct cash investing benchmark (no SRS, same gross outlay) */
  directCashEndBalance: number;
  cumulativeWithdrawalTaxNominal: number;
  cumulativeEarlyPenaltyNominal: number;
}

export type LedgerRow = AccumulationYearRow | DrawdownYearRow;

export interface SimulationSummary {
  lockedRetirementAge: number;
  accumulationYears: number;
  totalContributed: number;
  totalPastContributions: number;
  totalFutureContributions: number;
  totalDeductibleContributed: number;
  existingSrsBalance: number;
  existingSrsGain: number;
  existingSrsGainPct: number | null;
  srsBalanceAtRetirement: number;
  totalNominalTaxSaved: number;
  totalPastTaxSaved: number;
  totalFutureTaxSaved: number;
  totalNominalWithdrawalTax: number;
  totalNominalEarlyPenalty: number;
  totalNominalSrsTaxAndPenalty: number;
  /** Positive means you paid MORE nominal tax/penalty on exit than you saved on entry */
  nominalTaxExcess: number;
  didNominalTaxExceedSavings: boolean;
  /** Value of reinvested tax savings at end of 10-year drawdown (at chosen reinvestment rate) */
  reinvestedTaxSavingsAtEnd: number;
  /** Total cost of SRS exit taxes + penalties compounded to end of 10-year drawdown */
  compoundedWithdrawalTaxAtEnd: number;
  /** Final after-tax wealth: SRS path (net withdrawals + tax savings pool) */
  srsPathFinalWealth: number;
  /** Final after-tax wealth: Direct Cash path (same gross cash outlay invested directly) */
  directCashFinalWealth: number;
  /** Positive means SRS path beats Direct Cash path */
  netWealthDelta: number;
  netWealthDeltaPct: number;
  doesSrsBeatCash: boolean;
  averageEntryMarginalRatePct: number;
  averageEffectiveExitRatePct: number;
  /** Return % at which nominal withdrawal tax first exceeds nominal tax saved (or null if never within 0..100%) */
  nominalCrossoverReturnPct: number | null;
  /** Quick verdict label for the direct thesis question */
  thesisVerdict: 'nominal-exceeds-wealth-wins' | 'nominal-exceeds-wealth-loses' | 'nominal-lower-wealth-wins' | 'nominal-lower-wealth-loses';
}

export interface SensitivityPoint {
  returnPct: number;
  nominalTaxSaved: number;
  nominalTaxPaid: number;
  nominalNetTax: number; // paid - saved
  srsPathWealth: number;
  directCashWealth: number;
  netWealthDelta: number; // srs - cash
}

export interface SimulationResult {
  accumulationRows: AccumulationYearRow[];
  drawdownRows: DrawdownYearRow[];
  ledger: LedgerRow[];
  summary: SimulationSummary;
}
