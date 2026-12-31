import type { FirstContributionCohort } from '../types';

/**
 * Singapore SRS & Individual Income Tax Rules (Citizens & PRs only)
 * Source: IRAS / MOF rules effective YA 2024 onwards & statutory retirement age schedule.
 */
export const SG_SRS_RULES = {
  /** Annual SRS contribution cap for Singapore Citizens & Permanent Residents (S$) */
  annualContributionCap: 15_300,
  /** Overall personal income tax relief cap across all reliefs including SRS (S$) */
  overallReliefCap: 80_000,
  /** Default idle cash interest inside SRS account (% p.a.) */
  idleCashInterestPct: 0.05,
  /** Fraction of retirement withdrawal subject to income tax */
  retirementTaxableFraction: 0.5,
  /** Fraction of early withdrawal subject to income tax */
  earlyTaxableFraction: 1.0,
  /** Early withdrawal penalty rate applied to full withdrawn amount */
  earlyWithdrawalPenaltyRate: 0.05,
  /** Maximum penalty-free drawdown window (years from first penalty-free withdrawal) */
  drawdownWindowYears: 10,
} as const;

export interface TaxBracket {
  /** Width of this bracket in SGD (Infinity for top bracket) */
  width: number;
  /** Marginal tax rate as decimal (e.g., 0.15 for 15%) */
  rate: number;
  /** Upper bound label for display */
  label: string;
}

/**
 * Resident Individual Income Tax Rates (YA 2024 onwards)
 */
export const SG_TAX_BRACKETS_YA2024: TaxBracket[] = [
  { width: 20_000, rate: 0.0, label: 'First S$20,000' },
  { width: 10_000, rate: 0.02, label: 'S$20,001 – S$30,000' },
  { width: 10_000, rate: 0.035, label: 'S$30,001 – S$40,000' },
  { width: 40_000, rate: 0.07, label: 'S$40,001 – S$80,000' },
  { width: 40_000, rate: 0.115, label: 'S$80,001 – S$120,000' },
  { width: 40_000, rate: 0.15, label: 'S$120,001 – S$160,000' },
  { width: 40_000, rate: 0.18, label: 'S$160,001 – S$200,000' },
  { width: 40_000, rate: 0.19, label: 'S$200,001 – S$240,000' },
  { width: 40_000, rate: 0.195, label: 'S$240,001 – S$280,000' },
  { width: 40_000, rate: 0.2, label: 'S$280,001 – S$320,000' },
  { width: 180_000, rate: 0.22, label: 'S$320,001 – S$500,000' },
  { width: 500_000, rate: 0.23, label: 'S$500,001 – S$1,000,000' },
  { width: Number.POSITIVE_INFINITY, rate: 0.24, label: 'Above S$1,000,000' },
];

export interface RetirementAgeCohort {
  id: FirstContributionCohort;
  label: string;
  description: string;
  retirementAge: number;
}

export const RETIREMENT_AGE_COHORTS: RetirementAgeCohort[] = [
  {
    id: 'pre-2022-07',
    label: 'Before 1 Jul 2022',
    description: 'Locked in statutory age 62',
    retirementAge: 62,
  },
  {
    id: '2022-07-to-2026-06',
    label: '1 Jul 2022 – 30 Jun 2026',
    description: 'Locked in statutory age 63',
    retirementAge: 63,
  },
  {
    id: 'post-2026-07',
    label: 'From 1 Jul 2026',
    description: 'Locked in statutory age 64',
    retirementAge: 64,
  },
  {
    id: 'not-started',
    label: "Haven't contributed yet",
    description: 'Locks in age 64 if started now (projected 65 around 2030)',
    retirementAge: 64,
  },
];

export function getLockedRetirementAge(cohort: FirstContributionCohort): number {
  const found = RETIREMENT_AGE_COHORTS.find((c) => c.id === cohort);
  return found ? found.retirementAge : 64;
}

/**
 * Calculate Singapore resident personal income tax on a given chargeable income.
 */
export function calculateSgIncomeTax(chargeableIncome: number): number {
  let remaining = Math.max(0, chargeableIncome);
  let tax = 0;

  for (const bracket of SG_TAX_BRACKETS_YA2024) {
    if (remaining <= 0) break;
    const taxableInBracket = Math.min(remaining, bracket.width);
    tax += taxableInBracket * bracket.rate;
    remaining -= taxableInBracket;
  }

  return Math.round(tax * 100) / 100;
}

/**
 * Get the marginal tax rate (0..0.24) for a given chargeable income.
 */
export function getMarginalTaxRate(chargeableIncome: number): number {
  if (chargeableIncome <= 0) return 0;
  let threshold = 0;
  for (const bracket of SG_TAX_BRACKETS_YA2024) {
    threshold += bracket.width;
    if (chargeableIncome <= threshold) {
      return bracket.rate;
    }
  }
  return 0.24;
}
