import { useId, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Calendar,
  ChevronDown,
  ChevronRight,
  Info,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  RETIREMENT_AGE_COHORTS,
  SG_SRS_RULES,
  calculateSgIncomeTax,
  getLockedRetirementAge,
  getMarginalTaxRate,
} from '../engine/sgRules';
import {
  computePastYearTaxRow,
  getAccumulationYears,
  getYearlyProfileInput,
} from '../engine/srsEngine';
import { formatPct, formatSGD, formatSGDExact, formatSignedSGD, parseSafeNumber } from '../utils/format';
import { DisclaimerFooter } from './DisclaimerFooter';
import type {
  FirstContributionCohort,
  PastTaxMode,
  PastYearEntry,
  ProfileMode,
  UserProfile,
  YearlyOverride,
} from '../types';

import type { PresetId } from '../App';

interface ProfileScreenProps {
  profile: UserProfile;
  activePreset: PresetId | null;
  onChange: (next: UserProfile) => void;
  onSubmit: () => void;
  onApplyPreset: (presetId: PresetId) => void;
  onReset: () => void;
}

export function ProfileScreen({
  profile,
  activePreset,
  onChange,
  onSubmit,
  onApplyPreset,
  onReset,
}: ProfileScreenProps) {
  const formTitleId = useId();
  const [growthRatePct, setGrowthRatePct] = useState(4);
  const [showPastEstimator, setShowPastEstimator] = useState(false);
  const [pastAvgSalary, setPastAvgSalary] = useState(profile.annualSalary);
  const [pastAvgReliefs, setPastAvgReliefs] = useState(profile.existingReliefs);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [blankFields, setBlankFields] = useState<Partial<Record<keyof UserProfile, boolean>>>(
    () => ({
      currentAge: profile.currentAge === 0,
      annualSalary: profile.annualSalary === 0,
      existingReliefs: profile.existingReliefs === 0,
      annualContribution: profile.annualContribution === 0,
      existingSrsBalance: profile.existingSrsBalance === 0,
      pastSrsContributions: profile.pastSrsContributions === 0,
      pastTaxSavings: profile.pastTaxSavings === 0,
      otherRetirementIncome: profile.otherRetirementIncome === 0,
    }),
  );

  const displayNumber = (key: keyof UserProfile, value: number, useLocale = true): string => {
    if (value === 0 && blankFields[key]) return '';
    return useLocale ? value.toLocaleString('en-SG') : String(value);
  };

  const handleNumericChange = (
    key: keyof UserProfile,
    raw: string,
    max?: number,
  ) => {
    const trimmed = raw.trim();
    if (trimmed === '') {
      setBlankFields((prev) => ({ ...prev, [key]: true }));
      updateField(key, 0 as UserProfile[typeof key]);
      return;
    }
    const parsed = Math.max(0, Math.round(parseSafeNumber(trimmed, 0)));
    const bounded = max !== undefined ? Math.min(max, parsed) : parsed;
    setBlankFields((prev) => ({ ...prev, [key]: false }));
    updateField(key, bounded as UserProfile[typeof key]);
  };

  const handlePresetClick = (presetId: PresetId) => {
    setBlankFields({});
    setErrors({});
    onApplyPreset(presetId);
  };

  const handleResetClick = () => {
    setBlankFields({
      currentAge: true,
      annualSalary: true,
      existingReliefs: true,
      annualContribution: true,
      existingSrsBalance: true,
      pastSrsContributions: true,
      pastTaxSavings: true,
      otherRetirementIncome: true,
    });
    setErrors({});
    onReset();
  };

  const lockedAge = getLockedRetirementAge(profile.firstContributionCohort);
  const accumYears = useMemo(() => getAccumulationYears(profile), [profile]);
  const hasValidAge = profile.currentAge >= 18 && profile.currentAge <= 75;
  const isAlreadyRetired = hasValidAge && accumYears.length === 0;

  // Live Year-1 tax preview for Simple mode
  const simplePreview = useMemo(() => {
    const cappedRelief = Math.min(profile.existingReliefs, SG_SRS_RULES.overallReliefCap);
    const reliefRoom = Math.max(0, SG_SRS_RULES.overallReliefCap - profile.existingReliefs);
    const deductible = Math.min(profile.annualContribution, reliefRoom);
    const ciBefore = Math.max(0, profile.annualSalary - cappedRelief);
    const ciAfter = Math.max(0, ciBefore - deductible);
    const taxWithoutSrs = calculateSgIncomeTax(ciBefore);
    const taxWithSrs = calculateSgIncomeTax(ciAfter);
    const taxSaved = Math.max(0, taxWithoutSrs - taxWithSrs);
    const marginalRate = getMarginalTaxRate(ciBefore) * 100;
    const effectiveSavedRate = deductible > 0 ? (taxSaved / deductible) * 100 : 0;
    return {
      reliefRoom,
      deductible,
      ciBefore,
      ciAfter,
      taxWithoutSrs,
      taxWithSrs,
      taxSaved,
      marginalRate,
      effectiveSavedRate,
    };
  }, [profile.annualSalary, profile.existingReliefs, profile.annualContribution]);

  const updateField = <K extends keyof UserProfile>(key: K, value: UserProfile[K]) => {
    onChange({ ...profile, [key]: value });
    if (errors[key as string]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key as string];
        return next;
      });
    }
  };

  const handleModeSwitch = (mode: ProfileMode) => {
    if (mode === profile.profileMode) return;
    if (mode === 'detailed') {
      // Seed yearlyPlan with current simple values for any unpopulated years
      const seeded: Record<number, YearlyOverride> = { ...profile.yearlyPlan };
      for (const year of accumYears) {
        if (!seeded[year]) {
          seeded[year] = {
            salary: profile.annualSalary,
            existingReliefs: profile.existingReliefs,
            contribution: profile.annualContribution,
          };
        }
      }
      onChange({ ...profile, profileMode: 'detailed', yearlyPlan: seeded });
    } else {
      onChange({ ...profile, profileMode: 'simple' });
    }
  };

  const updateYearRow = (year: number, patch: Partial<YearlyOverride>) => {
    const existing = profile.yearlyPlan[year] ?? {
      salary: profile.annualSalary,
      existingReliefs: profile.existingReliefs,
      contribution: profile.annualContribution,
    };
    onChange({
      ...profile,
      yearlyPlan: {
        ...profile.yearlyPlan,
        [year]: { ...existing, ...patch },
      },
    });
  };

  const applySalaryGrowthToAll = () => {
    const nextPlan: Record<number, YearlyOverride> = { ...profile.yearlyPlan };
    accumYears.forEach((year, idx) => {
      const existing = nextPlan[year] ?? {
        existingReliefs: profile.existingReliefs,
        contribution: profile.annualContribution,
      };
      const projectedSalary = Math.round(
        profile.annualSalary * Math.pow(1 + growthRatePct / 100, idx),
      );
      nextPlan[year] = {
        ...existing,
        salary: projectedSalary,
        existingReliefs: existing.existingReliefs ?? profile.existingReliefs,
        contribution: existing.contribution ?? profile.annualContribution,
      };
    });
    onChange({ ...profile, yearlyPlan: nextPlan });
  };

  const handlePastTaxModeSwitch = (mode: PastTaxMode) => {
    if (mode === profile.pastTaxMode) return;
    if (mode === 'yearly' && profile.pastTaxHistory.length === 0) {
      const startYear =
        profile.firstContributionCohort === 'pre-2022-07'
          ? Math.max(2001, profile.currentYear - 6)
          : profile.firstContributionCohort === '2022-07-to-2026-06'
            ? 2022
            : profile.currentYear - 1;
      const years: number[] = [];
      for (let y = startYear; y < profile.currentYear; y++) {
        years.push(y);
      }
      const seeded: PastYearEntry[] = years.map((year) => ({
        year,
        salary: profile.annualSalary,
        existingReliefs: profile.existingReliefs,
        contribution: Math.min(SG_SRS_RULES.annualContributionCap, 0),
      }));
      onChange({ ...profile, pastTaxMode: 'yearly', pastTaxHistory: seeded });
      return;
    }
    onChange({ ...profile, pastTaxMode: mode });
  };

  const updatePastYearRow = (year: number, patch: Partial<PastYearEntry>) => {
    const nextHistory = profile.pastTaxHistory.map((entry) =>
      entry.year === year ? { ...entry, ...patch } : entry,
    );
    onChange({ ...profile, pastTaxHistory: nextHistory });
  };

  const addEarlierPastYear = () => {
    const earliest =
      profile.pastTaxHistory.length > 0
        ? Math.min(...profile.pastTaxHistory.map((e) => e.year))
        : profile.currentYear;
    const newYear = Math.max(2001, earliest - 1);
    if (profile.pastTaxHistory.some((e) => e.year === newYear)) return;
    const newEntry: PastYearEntry = {
      year: newYear,
      salary: profile.annualSalary,
      existingReliefs: profile.existingReliefs,
      contribution: 0,
    };
    const nextHistory = [newEntry, ...profile.pastTaxHistory].sort((a, b) => a.year - b.year);
    onChange({ ...profile, pastTaxHistory: nextHistory });
  };

  const setPastStartYear = (startYear: number) => {
    const clampedStart = Math.max(2001, Math.min(profile.currentYear - 1, startYear));
    const byYear = new Map<number, PastYearEntry>(
      profile.pastTaxHistory.map((entry) => [entry.year, entry]),
    );
    const nextHistory: PastYearEntry[] = [];
    for (let y = clampedStart; y < profile.currentYear; y++) {
      nextHistory.push(
        byYear.get(y) ?? {
          year: y,
          salary: profile.annualSalary,
          existingReliefs: profile.existingReliefs,
          contribution: 0,
        },
      );
    }
    onChange({ ...profile, pastTaxHistory: nextHistory });
  };

  const removePastYearRow = (year: number) => {
    onChange({
      ...profile,
      pastTaxHistory: profile.pastTaxHistory.filter((entry) => entry.year !== year),
    });
  };

  const resetDetailedToSimple = () => {
    const nextPlan: Record<number, YearlyOverride> = {};
    for (const year of accumYears) {
      nextPlan[year] = {
        salary: profile.annualSalary,
        existingReliefs: profile.existingReliefs,
        contribution: profile.annualContribution,
      };
    }
    onChange({ ...profile, yearlyPlan: nextPlan });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (profile.currentAge < 18 || profile.currentAge > 75) {
      nextErrors.currentAge = 'Enter your current age (between 18 and 75).';
    }
    if (profile.annualContribution < 0 || profile.annualContribution > SG_SRS_RULES.annualContributionCap) {
      nextErrors.annualContribution = `Contribution must be between S$0 and ${formatSGD(SG_SRS_RULES.annualContributionCap)}.`;
    }
    if (profile.existingSrsBalance < 0) {
      nextErrors.existingSrsBalance = 'Portfolio value cannot be negative.';
    }
    if (profile.pastSrsContributions < 0) {
      nextErrors.pastSrsContributions = 'Past contributions cannot be negative.';
    }
    if (profile.pastTaxSavings < 0) {
      nextErrors.pastTaxSavings = 'Past tax savings cannot be negative.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      const firstKey = Object.keys(nextErrors)[0];
      const el = document.getElementById(`field-${firstKey}`);
      el?.focus();
      return;
    }

    onSubmit();
  };

  return (
    <div className="min-h-screen">
      {/* Archival Masthead Band */}
      <div className="border-b-2 border-brass bg-ink text-canvas">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em]">
            <Calculator className="h-3.5 w-3.5 text-brass-light" aria-hidden="true" />
            <span>SRS 101</span>
            <span className="text-canvas/40">/</span>
            <span className="text-canvas/75">Singapore Edition</span>
          </div>
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-brass-light">
            Citizens &amp; PRs · YA 2024+ IRAS Brackets
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-12">
        {/* Editorial Hero Header */}
        <header className="mb-8">
          <h1 className="font-serif text-4xl font-medium leading-[1.08] tracking-tight text-ink sm:text-5xl">
            Model your SRS investments across{' '}
            <em className="italic text-accent">every scenario.</em>
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            Set up your profile below, choose a quick single-salary view or edit your income year by
            year, and stress-test whether future SRS withdrawal taxes outweigh your upfront income
            tax savings.
          </p>

          <div className="double-rule my-6" aria-hidden="true" />

          {/* Quick Preset Scenarios */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
              Sample Profiles
            </span>
            <button
              type="button"
              onClick={() => handlePresetClick('moonshot')}
              aria-pressed={activePreset === 'moonshot'}
              className={`inline-flex items-center gap-1.5 rounded-[2px] border px-3 py-1.5 font-mono text-[11px] font-semibold transition ${
                activePreset === 'moonshot'
                  ? 'border-ink bg-ink text-canvas'
                  : 'border-rule-strong bg-surface text-ink hover:border-ink'
              }`}
            >
              <Sparkles className={`h-3.5 w-3.5 ${activePreset === 'moonshot' ? 'text-brass-light' : 'text-brass'}`} aria-hidden="true" />
              Age 54 · S$200k · 10-yr Thesis
            </button>
            <button
              type="button"
              onClick={() => handlePresetClick('young')}
              aria-pressed={activePreset === 'young'}
              className={`inline-flex items-center gap-1.5 rounded-[2px] border px-3 py-1.5 font-mono text-[11px] font-semibold transition ${
                activePreset === 'young'
                  ? 'border-ink bg-ink text-canvas'
                  : 'border-rule-strong bg-surface text-ink hover:border-ink'
              }`}
            >
              <TrendingUp className={`h-3.5 w-3.5 ${activePreset === 'young' ? 'text-brass-light' : 'text-accent'}`} aria-hidden="true" />
              Age 32 · S$110k · Long Horizon
            </button>
            <button
              type="button"
              onClick={() => handlePresetClick('peak')}
              aria-pressed={activePreset === 'peak'}
              className={`inline-flex items-center gap-1.5 rounded-[2px] border px-3 py-1.5 font-mono text-[11px] font-semibold transition ${
                activePreset === 'peak'
                  ? 'border-ink bg-ink text-canvas'
                  : 'border-rule-strong bg-surface text-ink hover:border-ink'
              }`}
            >
              <Calendar className={`h-3.5 w-3.5 ${activePreset === 'peak' ? 'text-brass-light' : 'text-accent'}`} aria-hidden="true" />
              Age 45 · S$320k · Peak Earner
            </button>
            <button
            type="button"
            onClick={handleResetClick}
            className="ml-auto inline-flex items-center gap-1 rounded-[2px] border border-rule bg-transparent px-3 py-1.5 text-xs font-semibold text-muted transition hover:border-slate-400 hover:bg-white hover:text-ink"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>
      </header>

      <form
        onSubmit={handleSubmit}
        aria-labelledby={formTitleId}
        className="space-y-6"
        noValidate
      >
        <h2 id={formTitleId} className="sr-only">
          Your SRS profile and income inputs
        </h2>

        {/* Section 1: Personal Basics */}
        <section className="rounded-[2px] border border-rule-strong border-t-[3px] border-t-ink bg-surface p-6">
          <div className="mb-5 flex items-start justify-between gap-4 border-b border-rule pb-4">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-brass-dark">Section 01</p><h3 className="mt-0.5 font-serif text-2xl font-medium text-ink">Starting Profile</h3>
              <p className="mt-0.5 text-sm text-muted">
                Determines your S$15,300 cap, locked-in statutory retirement age, and time horizon.
              </p>
            </div>
            <div className="rounded-[2px] border border-accent/30 bg-accent-soft px-4 py-2 text-right">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-accent-dark">
                Locked Retirement Age
              </div>
              <div className="text-2xl font-extrabold tabular-nums text-accent">
                {lockedAge}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Residency Status */}
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-ink">
                Residency Status
              </legend>
              <label className="flex min-h-[48px] cursor-default items-center gap-2.5 rounded-[2px] border border-ink bg-accent-soft px-4 py-2.5 text-sm font-semibold text-accent-dark ring-1 ring-accent">
                <input
                  type="radio"
                  name="citizenship"
                  value="sg-pr"
                  checked
                  readOnly
                  className="h-4 w-4 accent-[#196a5e]"
                />
                Singaporean / PR
              </label>
              <p className="mt-1.5 text-xs text-muted">
                Selected by default · {formatSGD(SG_SRS_RULES.annualContributionCap)}/year SRS cap.
              </p>
            </fieldset>

            {/* Current Age */}
            <div>
              <label htmlFor="field-currentAge" className="mb-1.5 block text-sm font-semibold text-ink">
                Current Age
              </label>
              <input
                id="field-currentAge"
                name="currentAge"
                type="number"
                inputMode="numeric"
                min={18}
                max={75}
                placeholder="e.g. 35"
                value={displayNumber('currentAge', profile.currentAge, false)}
                onChange={(e) => handleNumericChange('currentAge', e.target.value)}
                aria-invalid={Boolean(errors.currentAge)}
                aria-describedby={errors.currentAge ? 'err-age' : 'hint-age'}
                className="min-h-[48px] w-full rounded-[2px] border border-rule-strong bg-white px-3.5 py-2 font-semibold tabular-nums text-ink placeholder:font-normal placeholder:text-slate-400 focus:border-accent"
              />
              {errors.currentAge ? (
                <p id="err-age" className="mt-1 text-xs font-medium text-signal-loss" role="alert">
                  {errors.currentAge}
                </p>
              ) : (
                <p id="hint-age" className="mt-1 text-xs text-muted">
                  {!hasValidAge
                    ? 'Enter your age (18–75) to calculate years to retirement.'
                    : isAlreadyRetired
                      ? 'Already at or past your locked-in statutory retirement age.'
                      : `${accumYears.length} contribution years remaining to locked age ${lockedAge}.`}
                </p>
              )}
            </div>
          </div>

          {/* Existing SRS Portfolio Toggle */}
          <div className="mt-6 rounded-[2px] border border-rule bg-surface-muted/80 p-4">
            <label
              htmlFor="toggle-hasExistingSrs"
              className="flex cursor-pointer items-center justify-between gap-4"
            >
              <div>
                <span className="block text-sm font-semibold text-ink">
                  Have you invested in SRS?
                </span>
                <span className="mt-0.5 block text-xs text-muted">
                  {profile.hasExistingSrs
                    ? 'Enter your current SRS portfolio, past contributions, and past tax savings below.'
                    : 'Turn on to include an existing SRS portfolio and past tax savings.'}
                </span>
              </div>
              <span className="relative inline-flex h-8 w-[72px] shrink-0 items-center">
                <input
                  id="toggle-hasExistingSrs"
                  type="checkbox"
                  checked={profile.hasExistingSrs}
                  onChange={(e) => updateField('hasExistingSrs', e.target.checked)}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className="h-8 w-[72px] rounded-[2px] bg-rule-strong transition peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-2.5 text-[11px] font-bold tracking-wide text-white opacity-0 transition-opacity peer-checked:opacity-100"
                >
                  YES
                </span>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-2.5 text-[11px] font-bold tracking-wide text-slate-700 opacity-100 transition-opacity peer-checked:opacity-0"
                >
                  NO
                </span>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1 h-6 w-6 rounded-[1px] bg-white shadow-sm transition-transform peer-checked:translate-x-10"
                />
              </span>
            </label>

            {profile.hasExistingSrs && (
              <div className="mt-4 grid grid-cols-1 gap-4 border-t border-rule pt-4 md:grid-cols-2">
                <div>
                  <label htmlFor="field-existingSrsBalance" className="mb-1.5 block text-sm font-semibold text-ink">
                    Current SRS Portfolio
                  </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted">
                  S$
                </span>
                <input
                  id="field-existingSrsBalance"
                  name="existingSrsBalance"
                  type="text"
                  inputMode="numeric"
                  placeholder="e.g. 45,000"
                  value={displayNumber('existingSrsBalance', profile.existingSrsBalance)}
                  onChange={(e) => handleNumericChange('existingSrsBalance', e.target.value)}
                  aria-invalid={Boolean(errors.existingSrsBalance)}
                  className="min-h-[48px] w-full rounded-[2px] border border-rule-strong bg-white py-2 pl-9 pr-3 font-semibold tabular-nums text-ink placeholder:font-normal placeholder:text-slate-400 focus:border-accent"
                />
              </div>
              {errors.existingSrsBalance ? (
                <p className="mt-1 text-xs font-medium text-signal-loss" role="alert">
                  {errors.existingSrsBalance}
                </p>
              ) : (
                <p className="mt-1 text-xs text-muted">
                  Current market value of investments + idle cash
                </p>
              )}
            </div>

            <div>
              <label htmlFor="field-pastSrsContributions" className="mb-1.5 block text-sm font-semibold text-ink">
                Total Past SRS Contributions
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted">
                  S$
                </span>
                <input
                  id="field-pastSrsContributions"
                  name="pastSrsContributions"
                  type="text"
                  inputMode="numeric"
                  placeholder="e.g. 30,600"
                  value={displayNumber('pastSrsContributions', profile.pastSrsContributions)}
                  onChange={(e) => handleNumericChange('pastSrsContributions', e.target.value)}
                  aria-invalid={Boolean(errors.pastSrsContributions)}
                  className="min-h-[48px] w-full rounded-[2px] border border-rule-strong bg-white py-2 pl-9 pr-3 font-semibold tabular-nums text-ink placeholder:font-normal placeholder:text-slate-400 focus:border-accent"
                />
              </div>
              {errors.pastSrsContributions ? (
                <p className="mt-1 text-xs font-medium text-signal-loss" role="alert">
                  {errors.pastSrsContributions}
                </p>
              ) : (
                <p className="mt-1 text-xs text-muted">
                  Total principal you have contributed so far
                </p>
              )}
            </div>

            {(profile.existingSrsBalance > 0 || profile.pastSrsContributions > 0) && (() => {
              const gain = profile.existingSrsBalance - profile.pastSrsContributions;
              const gainPct =
                profile.pastSrsContributions > 0
                  ? (gain / profile.pastSrsContributions) * 100
                  : null;
              const multiple =
                profile.pastSrsContributions > 0
                  ? profile.existingSrsBalance / profile.pastSrsContributions
                  : null;

              return (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3 text-xs md:col-span-2">
                  <span className="font-semibold text-muted">
                    Growth already achieved in SRS:
                  </span>
                  <div className="flex items-center gap-2 font-mono font-bold tabular-nums">
                    <span
                      className={
                        gain > 0
                          ? 'text-signal-win'
                          : gain < 0
                            ? 'text-signal-loss'
                            : 'text-ink'
                      }
                    >
                      {formatSignedSGD(gain)}
                    </span>
                    {gainPct !== null && multiple !== null && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] ${
                          gain > 0
                            ? 'bg-emerald-100 text-emerald-900'
                            : gain < 0
                              ? 'bg-rose-100 text-rose-900'
                              : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {gainPct >= 0 ? '+' : ''}
                        {formatPct(gainPct, 1)} ({multiple.toFixed(2)}×)
                      </span>
                    )}
                  </div>
                </div>
              );
            })()}

            {(profile.existingSrsBalance > 0 || profile.pastSrsContributions > 0) && (() => {
              const cappedPastRelief = Math.min(pastAvgReliefs, SG_SRS_RULES.overallReliefCap);
              const pastRoom = Math.max(0, SG_SRS_RULES.overallReliefCap - pastAvgReliefs);
              const sampleDeductible = Math.min(SG_SRS_RULES.annualContributionCap, pastRoom);
              const pastCiBefore = Math.max(0, pastAvgSalary - cappedPastRelief);
              const pastCiAfter = Math.max(0, pastCiBefore - sampleDeductible);
              const sampleTaxSaved = Math.max(
                0,
                calculateSgIncomeTax(pastCiBefore) - calculateSgIncomeTax(pastCiAfter),
              );
              const pastEffRate =
                sampleDeductible > 0 ? sampleTaxSaved / sampleDeductible : 0;
              const estPastTaxSaved = Math.round(profile.pastSrsContributions * pastEffRate);
              const pastMarginalPct = getMarginalTaxRate(pastCiBefore) * 100;

              const pastRows = profile.pastTaxHistory.map(computePastYearTaxRow);
              const totalPastRowContrib = pastRows.reduce((s, r) => s + r.contribution, 0);
              const totalPastRowTaxSaved = pastRows.reduce((s, r) => s + r.taxSaved, 0);
              const contribMismatch =
                profile.pastTaxMode === 'yearly' &&
                Math.abs(totalPastRowContrib - profile.pastSrsContributions) > 1;

              return (
                <div className="space-y-3 border-t border-rule pt-3.5 md:col-span-2">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="text-sm font-semibold text-ink">
                        Past Income Tax Saved{' '}
                        <span className="font-normal text-muted">(for higher accuracy)</span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        Capture tax breaks already received on past SRS contributions so
                        high-return comparisons stay fair.
                      </p>
                    </div>

                    <fieldset className="shrink-0">
                      <legend className="sr-only">Past tax savings input mode</legend>
                      <div className="inline-flex rounded-[2px] border border-rule-strong bg-surface-muted p-0.5">
                        {(
                          [
                            { id: 'simple', label: 'Simple Total' },
                            { id: 'yearly', label: 'Year-by-Year' },
                          ] as const
                        ).map((mode) => {
                          const selected = profile.pastTaxMode === mode.id;
                          return (
                            <label
                              key={mode.id}
                              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                                selected
                                  ? 'bg-white text-accent-dark shadow-sm'
                                  : 'text-muted hover:text-ink'
                              }`}
                            >
                              <input
                                type="radio"
                                name="pastTaxMode"
                                value={mode.id}
                                checked={selected}
                                onChange={() => handlePastTaxModeSwitch(mode.id)}
                                className="sr-only"
                              />
                              {mode.label}
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  </div>

                  {profile.pastTaxMode === 'simple' ? (
                    <>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                        <div className="flex-1">
                          <label htmlFor="field-pastTaxSavings" className="sr-only">
                            Total past income tax saved in Singapore dollars
                          </label>
                          <div className="relative max-w-xs">
                            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted">
                              S$
                            </span>
                            <input
                              id="field-pastTaxSavings"
                              name="pastTaxSavings"
                              type="text"
                              inputMode="numeric"
                              placeholder="e.g. 3,500"
                              value={displayNumber('pastTaxSavings', profile.pastTaxSavings)}
                              onChange={(e) => handleNumericChange('pastTaxSavings', e.target.value)}
                              aria-invalid={Boolean(errors.pastTaxSavings)}
                              className="min-h-[44px] w-full rounded-[2px] border border-rule-strong bg-white py-2 pl-9 pr-3 font-semibold tabular-nums text-ink placeholder:font-normal placeholder:text-slate-400 focus:border-accent"
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (!showPastEstimator) {
                              setPastAvgSalary(profile.annualSalary);
                              setPastAvgReliefs(profile.existingReliefs);
                            }
                            setShowPastEstimator((prev) => !prev);
                          }}
                          aria-expanded={showPastEstimator}
                          className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-[2px] border border-rule-strong bg-white px-3.5 py-2 text-xs font-semibold text-accent-dark transition hover:border-accent hover:bg-accent-soft"
                        >
                          {showPastEstimator
                            ? 'Hide past salary estimator'
                            : 'Estimate from past salary'}
                        </button>
                      </div>

                      {showPastEstimator && (
                        <div className="space-y-3 rounded-[2px] border border-accent/35 bg-accent-soft/60 p-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                              Quick bracket:
                            </span>
                            {[7, 11.5, 15, 18, 22].map((rate) => (
                              <button
                                key={rate}
                                type="button"
                                onClick={() =>
                                  updateField(
                                    'pastTaxSavings',
                                    Math.round(profile.pastSrsContributions * (rate / 100)),
                                  )
                                }
                                className="rounded-[2px] border border-rule-strong bg-white px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:border-accent hover:text-accent-dark"
                              >
                                {rate}% ({formatSGD(profile.pastSrsContributions * (rate / 100))})
                              </button>
                            ))}
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
                            <div>
                              <label
                                htmlFor="est-past-salary"
                                className="mb-1 block text-xs font-semibold text-ink"
                              >
                                Avg Past Annual Salary (S$)
                              </label>
                              <input
                                id="est-past-salary"
                                type="text"
                                inputMode="numeric"
                                value={pastAvgSalary.toLocaleString('en-SG')}
                                onChange={(e) =>
                                  setPastAvgSalary(
                                    Math.max(0, Math.round(parseSafeNumber(e.target.value, 0))),
                                  )
                                }
                                className="min-h-[40px] w-full rounded-[2px] border border-rule-strong bg-white px-3 py-1.5 text-sm font-semibold tabular-nums text-ink focus:border-accent"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor="est-past-reliefs"
                                className="mb-1 block text-xs font-semibold text-ink"
                              >
                                Avg Past Reliefs (S$)
                              </label>
                              <input
                                id="est-past-reliefs"
                                type="text"
                                inputMode="numeric"
                                value={pastAvgReliefs.toLocaleString('en-SG')}
                                onChange={(e) =>
                                  setPastAvgReliefs(
                                    Math.max(0, Math.round(parseSafeNumber(e.target.value, 0))),
                                  )
                                }
                                className="min-h-[40px] w-full rounded-[2px] border border-rule-strong bg-white px-3 py-1.5 text-sm font-semibold tabular-nums text-ink focus:border-accent"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => updateField('pastTaxSavings', estPastTaxSaved)}
                              className="min-h-[40px] rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-accent-dark"
                            >
                              Apply {formatSGD(estPastTaxSaved)}
                            </button>
                          </div>

                          <p className="text-[11px] text-muted">
                            Based on {formatSGD(pastCiBefore)} chargeable income (
                            {formatPct(pastMarginalPct, 1)} bracket,{' '}
                            {formatPct(pastEffRate * 100, 1)} eff. rate on S$15,300) applied to{' '}
                            {formatSGD(profile.pastSrsContributions)} contributed.
                          </p>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <label
                            htmlFor="past-start-year"
                            className="text-xs font-semibold text-muted"
                          >
                            First year:
                          </label>
                          <div className="relative inline-flex items-center">
                            <select
                              id="past-start-year"
                              value={
                                profile.pastTaxHistory.length > 0
                                  ? Math.min(...profile.pastTaxHistory.map((e) => e.year))
                                  : profile.currentYear - 1
                              }
                              onChange={(e) => setPastStartYear(Number(e.target.value))}
                              className="min-h-[36px] appearance-none rounded-[2px] border border-rule-strong bg-white pl-3 pr-8 py-1 text-xs font-semibold tabular-nums text-ink focus:border-accent"
                            >
                              {Array.from(
                                { length: profile.currentYear - 2001 },
                                (_, i) => profile.currentYear - 1 - i,
                              ).map((yr) => (
                                <option key={yr} value={yr}>
                                  {yr}
                                </option>
                              ))}
                            </select>
                            <ChevronDown
                              className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-muted"
                              aria-hidden="true"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={addEarlierPastYear}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-[2px] border border-rule-strong bg-white px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent-dark"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            Add Earlier Year
                          </button>
                        </div>
                        <div className="text-xs font-semibold text-ink">
                          Total Past Tax Saved:{' '}
                          <span className="font-mono text-signal-win">
                            {formatSGDExact(totalPastRowTaxSaved)}
                          </span>
                        </div>
                      </div>

                      <div
                        tabIndex={0}
                        role="region"
                        aria-labelledby="past-tax-caption"
                        className="table-wrapper"
                      >
                        <table className="srs-table">
                          <caption id="past-tax-caption" className="sr-only">
                            Year-by-year past salary, reliefs, SRS contributions, and tax saved
                          </caption>
                          <thead>
                            <tr>
                              <th scope="col">Year</th>
                              <th scope="col">Salary (S$)</th>
                              <th scope="col">Other Reliefs (S$)</th>
                              <th scope="col">SRS Contrib. (S$)</th>
                              <th scope="col">Bracket</th>
                              <th scope="col">Tax w/o SRS</th>
                              <th scope="col">Tax w/ SRS</th>
                              <th scope="col">Tax Saved</th>
                              <th scope="col" aria-label="Remove row" />
                            </tr>
                          </thead>
                          <tbody>
                            {pastRows.map((row) => (
                              <tr key={row.year}>
                                <th scope="row">{row.year}</th>
                                <td>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    aria-label={`Past salary for ${row.year}`}
                                    value={row.salary.toLocaleString('en-SG')}
                                    onChange={(e) =>
                                      updatePastYearRow(row.year, {
                                        salary: Math.max(
                                          0,
                                          Math.round(parseSafeNumber(e.target.value, 0)),
                                        ),
                                      })
                                    }
                                    className="w-28 rounded-[2px] border border-rule-strong bg-white px-2 py-1 text-right text-sm font-semibold tabular-nums text-ink focus:border-accent"
                                  />
                                </td>
                                <td>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    aria-label={`Past reliefs for ${row.year}`}
                                    value={row.existingReliefs.toLocaleString('en-SG')}
                                    onChange={(e) =>
                                      updatePastYearRow(row.year, {
                                        existingReliefs: Math.max(
                                          0,
                                          Math.round(parseSafeNumber(e.target.value, 0)),
                                        ),
                                      })
                                    }
                                    className="w-24 rounded-[2px] border border-rule-strong bg-white px-2 py-1 text-right text-sm tabular-nums text-ink focus:border-accent"
                                  />
                                </td>
                                <td>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    aria-label={`Past SRS contribution for ${row.year}`}
                                    value={row.contribution.toLocaleString('en-SG')}
                                    onChange={(e) =>
                                      updatePastYearRow(row.year, {
                                        contribution: Math.min(
                                          SG_SRS_RULES.annualContributionCap,
                                          Math.max(
                                            0,
                                            Math.round(parseSafeNumber(e.target.value, 0)),
                                          ),
                                        ),
                                      })
                                    }
                                    className="w-24 rounded-[2px] border border-rule-strong bg-white px-2 py-1 text-right text-sm font-semibold tabular-nums text-ink focus:border-accent"
                                  />
                                </td>
                                <td className="font-medium text-muted">
                                  {formatPct(row.marginalRatePct, 1)}
                                </td>
                                <td className="text-muted">{formatSGDExact(row.taxWithoutSrs)}</td>
                                <td className="text-muted">{formatSGDExact(row.taxWithSrs)}</td>
                                <td className="font-semibold text-signal-win">
                                  {formatSGDExact(row.taxSaved)}
                                </td>
                                <td>
                                  <button
                                    type="button"
                                    onClick={() => removePastYearRow(row.year)}
                                    aria-label={`Remove ${row.year}`}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-rose-50 hover:text-signal-loss"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                            <tr className="bg-surface-muted font-bold">
                              <th scope="row" className="!bg-surface-muted">
                                Total
                              </th>
                              <td className="text-muted">—</td>
                              <td className="text-muted">—</td>
                              <td>{formatSGD(totalPastRowContrib)}</td>
                              <td className="text-muted">—</td>
                              <td className="text-muted">—</td>
                              <td className="text-muted">—</td>
                              <td className="text-signal-win">
                                {formatSGDExact(totalPastRowTaxSaved)}
                              </td>
                              <td />
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      {contribMismatch && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-brass/40 bg-signal-warn-bg px-3 py-2 text-xs text-amber-900">
                          <span>
                            Yearly contributions sum to{' '}
                            <strong>{formatSGD(totalPastRowContrib)}</strong>, while Total Past SRS
                            Contributions above is{' '}
                            <strong>{formatSGD(profile.pastSrsContributions)}</strong>.
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateField('pastSrsContributions', totalPastRowContrib)
                            }
                            className="shrink-0 rounded-md bg-amber-200/80 px-2.5 py-1 font-semibold text-amber-950 transition hover:bg-amber-300"
                          >
                            Sync Total to {formatSGD(totalPastRowContrib)}
                          </button>
                        </div>
                      )}

                      <p className="text-[11px] text-muted">
                        Uses YA 2024+ IRAS brackets (S$80k relief cap, S$15,300 SRS cap). Calculated
                        total tax saved is automatically fed into your dashboard.
                      </p>
                    </div>
                  )}
                </div>
              );
            })()}
              </div>
            )}
          </div>

          {/* First Contribution Date Cohort */}
          <fieldset className="mt-6">
            <legend className="mb-2 text-sm font-semibold text-ink">
              First SRS Contribution Date
              <span className="ml-2 font-normal text-muted">
                (locks in your penalty-free withdrawal age for life)
              </span>
            </legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {RETIREMENT_AGE_COHORTS.map((cohort) => {
                const selected = profile.firstContributionCohort === cohort.id;
                return (
                  <label
                    key={cohort.id}
                    className={`flex cursor-pointer flex-col gap-1 rounded-xl border p-3.5 transition ${
                      selected
                        ? 'border-accent bg-accent-soft ring-1 ring-accent'
                        : 'border-slate-300 bg-white hover:border-slate-400'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                      <input
                        type="radio"
                        name="firstContributionCohort"
                        value={cohort.id}
                        checked={selected}
                        onChange={() =>
                          updateField('firstContributionCohort', cohort.id as FirstContributionCohort)
                        }
                        className="h-4 w-4 accent-[#196a5e]"
                      />
                      {cohort.label}
                    </span>
                    <span className="pl-6 text-xs text-muted">{cohort.description}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        </section>

        {/* Section 2: Income & Contributions (Simple vs Detailed) */}
        <section className="rounded-[2px] border border-rule-strong border-t-[3px] border-t-ink bg-surface p-6">
          <div className="mb-5 flex flex-col gap-4 border-b border-rule pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-brass-dark">Section 02</p><h3 className="mt-0.5 font-serif text-2xl font-medium text-ink">Salary, Reliefs &amp; Yearly SRS Contribution</h3>
              <p className="mt-0.5 text-sm text-muted">
                Your salary determines which progressive IRAS bracket your SRS tax savings fall in.
              </p>
            </div>

            {/* Simple vs Detailed Mode Toggle */}
            <fieldset className="shrink-0">
              <legend className="sr-only">Income input mode</legend>
              <div className="inline-flex rounded-[2px] border border-rule-strong bg-surface-muted p-0.5">
                {(
                  [
                    { id: 'simple', label: 'Simple' },
                    { id: 'detailed', label: 'Detailed (Year-by-Year)' },
                  ] as const
                ).map((mode) => {
                  const selected = profile.profileMode === mode.id;
                  return (
                    <label
                      key={mode.id}
                      className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                        selected
                          ? 'bg-white text-accent-dark shadow-sm ring-1 ring-slate-200'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      <input
                        type="radio"
                        name="profileMode"
                        value={mode.id}
                        checked={selected}
                        onChange={() => handleModeSwitch(mode.id)}
                        className="sr-only"
                      />
                      {mode.label}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </div>

          {profile.profileMode === 'simple' ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {/* Annual Salary */}
                <div>
                  <label htmlFor="field-annualSalary" className="mb-1.5 block text-sm font-semibold text-ink">
                    Annual Income (Salary + Bonus)
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted">
                      S$
                    </span>
                    <input
                      id="field-annualSalary"
                      name="annualSalary"
                      type="text"
                      inputMode="numeric"
                      placeholder="e.g. 100,000"
                      value={displayNumber('annualSalary', profile.annualSalary)}
                      onChange={(e) => handleNumericChange('annualSalary', e.target.value)}
                      aria-describedby="hint-salary"
                      className="min-h-[48px] w-full rounded-[2px] border border-rule-strong bg-white py-2 pl-9 pr-3 font-semibold tabular-nums text-ink placeholder:font-normal placeholder:text-slate-400 focus:border-accent"
                    />
                  </div>
                  <p id="hint-salary" className="mt-1 text-xs text-muted">
                    Held constant every year (switch to Detailed to vary yearly)
                  </p>
                </div>

                {/* Existing Tax Reliefs */}
                <div>
                  <label htmlFor="field-existingReliefs" className="mb-1.5 block text-sm font-semibold text-ink">
                    Other Tax Reliefs / Year
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted">
                      S$
                    </span>
                    <input
                      id="field-existingReliefs"
                      name="existingReliefs"
                      type="text"
                      inputMode="numeric"
                      placeholder="e.g. 5,000"
                      value={displayNumber('existingReliefs', profile.existingReliefs)}
                      onChange={(e) => handleNumericChange('existingReliefs', e.target.value)}
                      aria-describedby="hint-reliefs"
                      className="min-h-[48px] w-full rounded-[2px] border border-rule-strong bg-white py-2 pl-9 pr-3 font-semibold tabular-nums text-ink placeholder:font-normal placeholder:text-slate-400 focus:border-accent"
                    />
                  </div>
                  <p id="hint-reliefs" className="mt-1 text-xs text-muted">
                    Earned Income, CPF RSTU, NSman, etc. (max cap S$80k)
                  </p>
                </div>

                {/* Yearly SRS Contribution */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="field-annualContribution" className="text-sm font-semibold text-ink">
                      Yearly SRS Contribution
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setBlankFields((prev) => ({ ...prev, annualContribution: false }));
                        updateField('annualContribution', SG_SRS_RULES.annualContributionCap);
                      }}
                      className="text-xs font-semibold text-accent hover:underline"
                    >
                      Set Max (S$15,300)
                    </button>
                  </div>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted">
                      S$
                    </span>
                    <input
                      id="field-annualContribution"
                      name="annualContribution"
                      type="text"
                      inputMode="numeric"
                      placeholder="e.g. 15,300"
                      value={displayNumber('annualContribution', profile.annualContribution)}
                      onChange={(e) =>
                        handleNumericChange(
                          'annualContribution',
                          e.target.value,
                          SG_SRS_RULES.annualContributionCap,
                        )
                      }
                      aria-invalid={Boolean(errors.annualContribution)}
                      className="min-h-[48px] w-full rounded-[2px] border border-rule-strong bg-white py-2 pl-9 pr-3 font-semibold tabular-nums text-ink placeholder:font-normal placeholder:text-slate-400 focus:border-accent"
                    />
                  </div>
                  {errors.annualContribution ? (
                    <p className="mt-1 text-xs font-medium text-signal-loss" role="alert">
                      {errors.annualContribution}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-muted">
                      SC/PR annual cap: {formatSGD(SG_SRS_RULES.annualContributionCap)}
                    </p>
                  )}
                </div>
              </div>

              {/* Inline Live Tax Savings Strip + Derivation */}
              <div className="space-y-3 rounded-[2px] border border-rule bg-surface-muted p-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                      Chargeable Income
                    </div>
                    <div className="mt-0.5 text-base font-bold tabular-nums text-ink">
                      {formatSGD(simplePreview.ciBefore)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                      Marginal Tax Bracket
                    </div>
                    <div className="mt-0.5 text-base font-bold tabular-nums text-ink">
                      {formatPct(simplePreview.marginalRate, 1)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                      Relief Room Left
                    </div>
                    <div
                      className={`mt-0.5 text-base font-bold tabular-nums ${
                        simplePreview.reliefRoom < profile.annualContribution
                          ? 'text-signal-warn'
                          : 'text-ink'
                      }`}
                    >
                      {formatSGD(simplePreview.reliefRoom)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                      Est. Tax Saved / Yr
                    </div>
                    <div className="mt-0.5 text-base font-bold tabular-nums text-signal-win">
                      {formatSGDExact(simplePreview.taxSaved)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 border-t border-rule pt-3 sm:grid-cols-3">
                  <div className="rounded-[2px] border border-rule bg-white px-3 py-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                      Tax without SRS
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-ink">
                      {formatSGDExact(simplePreview.taxWithoutSrs)}
                    </div>
                    <div className="text-[11px] text-muted">
                      On {formatSGD(simplePreview.ciBefore)} chargeable income
                    </div>
                  </div>
                  <div className="rounded-[2px] border border-rule bg-white px-3 py-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                      Tax with SRS
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-ink">
                      {formatSGDExact(simplePreview.taxWithSrs)}
                    </div>
                    <div className="text-[11px] text-muted">
                      On {formatSGD(simplePreview.ciAfter)} chargeable income
                    </div>
                  </div>
                  <div className="rounded-lg border border-accent/35 bg-signal-win-bg px-3 py-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-900">
                      How it&apos;s worked out
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-signal-win">
                      {formatSGDExact(simplePreview.taxWithoutSrs)} −{' '}
                      {formatSGDExact(simplePreview.taxWithSrs)}
                    </div>
                    <div className="text-[11px] text-emerald-900/80">
                      = {formatSGDExact(simplePreview.taxSaved)} saved (
                      {formatPct(simplePreview.effectiveSavedRate, 1)} eff. on{' '}
                      {formatSGD(simplePreview.deductible)})
                    </div>
                  </div>
                </div>
              </div>

              {simplePreview.reliefRoom < profile.annualContribution && (
                <div className="flex items-start gap-2.5 rounded-xl border border-brass/40 bg-signal-warn-bg px-4 py-3 text-sm text-amber-900">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-signal-warn" aria-hidden="true" />
                  <p>
                    Only <strong>{formatSGD(simplePreview.deductible)}</strong> of your{' '}
                    <strong>{formatSGD(profile.annualContribution)}</strong> contribution earns tax
                    relief due to the S$80,000 personal relief cap. The extra{' '}
                    <strong>
                      {formatSGD(profile.annualContribution - simplePreview.deductible)}
                    </strong>{' '}
                    still grows in SRS and is taxed on withdrawal—often hurting returns.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Auto-fill Growth Toolbar */}
              <div className="flex flex-col gap-3 rounded-[2px] border border-rule bg-surface-muted p-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label htmlFor="detail-base-salary" className="mb-1 block text-xs font-semibold text-muted">
                      Starting Salary ({profile.currentYear})
                    </label>
                    <input
                      id="detail-base-salary"
                      type="text"
                      inputMode="numeric"
                      value={profile.annualSalary.toLocaleString('en-SG')}
                      onChange={(e) =>
                        updateField('annualSalary', Math.max(0, Math.round(parseSafeNumber(e.target.value, 0))))
                      }
                      className="min-h-[40px] w-36 rounded-[2px] border border-rule-strong bg-white px-3 py-1.5 text-sm font-semibold tabular-nums text-ink"
                    />
                  </div>
                  <div>
                    <label htmlFor="detail-growth" className="mb-1 block text-xs font-semibold text-muted">
                      Annual Growth (%)
                    </label>
                    <input
                      id="detail-growth"
                      type="number"
                      step="0.5"
                      min="-20"
                      max="50"
                      value={growthRatePct}
                      onChange={(e) => setGrowthRatePct(parseSafeNumber(e.target.value, 0))}
                      className="min-h-[40px] w-24 rounded-[2px] border border-rule-strong bg-white px-3 py-1.5 text-sm font-semibold tabular-nums text-ink"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={applySalaryGrowthToAll}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-accent-dark"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    Apply {growthRatePct}%/yr Growth
                  </button>
                </div>
                <button
                  type="button"
                  onClick={resetDetailedToSimple}
                  className="min-h-[40px] rounded-[2px] border border-rule-strong bg-white px-3 py-1.5 text-xs font-semibold text-muted transition hover:border-slate-400 hover:text-ink"
                >
                  Reset All Rows to Flat Salary
                </button>
              </div>

              {accumYears.length === 0 ? (
                <p className="rounded-[2px] border border-rule bg-surface-muted p-4 text-sm text-muted">
                  You are already at or past your locked-in statutory retirement age ({lockedAge}),
                  so there are no future accumulation years to edit.
                </p>
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby="yearly-salary-caption"
                  className="table-wrapper"
                >
                  <table className="srs-table">
                    <caption id="yearly-salary-caption" className="sr-only">
                      Year-by-year salary, reliefs, and SRS contribution editor
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Year / Age</th>
                        <th scope="col">Annual Salary (S$)</th>
                        <th scope="col">Other Reliefs (S$)</th>
                        <th scope="col">SRS Contribution (S$)</th>
                        <th scope="col">Marginal Rate</th>
                        <th scope="col">Tax w/o SRS</th>
                        <th scope="col">Tax w/ SRS</th>
                        <th scope="col">Est. Tax Saved</th>
                      </tr>
                    </thead>
                    <tbody>
                      {accumYears.map((year, idx) => {
                        const row = getYearlyProfileInput(profile, year);
                        const cappedRelief = Math.min(row.existingReliefs, SG_SRS_RULES.overallReliefCap);
                        const roomLeft = Math.max(0, SG_SRS_RULES.overallReliefCap - row.existingReliefs);
                        const deductible = Math.min(row.contribution, roomLeft);
                        const ciBefore = Math.max(0, row.salary - cappedRelief);
                        const ciAfter = Math.max(0, ciBefore - deductible);
                        const taxWithoutSrs = calculateSgIncomeTax(ciBefore);
                        const taxWithSrs = calculateSgIncomeTax(ciAfter);
                        const taxSaved = Math.max(0, taxWithoutSrs - taxWithSrs);
                        const marginalPct = getMarginalTaxRate(ciBefore) * 100;

                        return (
                          <tr key={year}>
                            <th scope="row">
                              {year}{' '}
                              <span className="ml-1 text-xs font-normal text-muted">
                                (Age {profile.currentAge + idx})
                              </span>
                            </th>
                            <td>
                              <input
                                type="text"
                                inputMode="numeric"
                                aria-label={`Annual salary for ${year}`}
                                value={row.salary.toLocaleString('en-SG')}
                                onChange={(e) =>
                                  updateYearRow(year, {
                                    salary: Math.max(0, Math.round(parseSafeNumber(e.target.value, 0))),
                                  })
                                }
                                className="w-28 rounded-[2px] border border-rule-strong bg-white px-2.5 py-1 text-right text-sm font-semibold tabular-nums text-ink focus:border-accent"
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                inputMode="numeric"
                                aria-label={`Other tax reliefs for ${year}`}
                                value={row.existingReliefs.toLocaleString('en-SG')}
                                onChange={(e) =>
                                  updateYearRow(year, {
                                    existingReliefs: Math.max(
                                      0,
                                      Math.round(parseSafeNumber(e.target.value, 0)),
                                    ),
                                  })
                                }
                                className="w-24 rounded-[2px] border border-rule-strong bg-white px-2.5 py-1 text-right text-sm tabular-nums text-ink focus:border-accent"
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                inputMode="numeric"
                                aria-label={`SRS contribution for ${year}`}
                                value={row.contribution.toLocaleString('en-SG')}
                                onChange={(e) =>
                                  updateYearRow(year, {
                                    contribution: Math.min(
                                      SG_SRS_RULES.annualContributionCap,
                                      Math.max(0, Math.round(parseSafeNumber(e.target.value, 0))),
                                    ),
                                  })
                                }
                                className="w-24 rounded-[2px] border border-rule-strong bg-white px-2.5 py-1 text-right text-sm font-semibold tabular-nums text-ink focus:border-accent"
                              />
                            </td>
                            <td className="font-medium text-muted">{formatPct(marginalPct, 1)}</td>
                            <td className="text-muted">{formatSGDExact(taxWithoutSrs)}</td>
                            <td className="text-muted">{formatSGDExact(taxWithSrs)}</td>
                            <td className="font-semibold text-signal-win">
                              {formatSGDExact(taxSaved)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="text-xs text-muted">
                Tip: Edit any cell directly—for example, model a promotion jump, a sabbatical year,
                or tapering off contributions near retirement.
              </p>
            </div>
          )}
        </section>

        {/* Section 3: Retirement Taxable Income */}
        <section className="rounded-[2px] border border-rule-strong border-t-[3px] border-t-ink bg-surface p-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[1.4fr_1fr] md:items-center">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-brass-dark">Section 03</p><h3 className="mt-0.5 font-serif text-2xl font-medium text-ink">Other Taxable Income in Retirement</h3>
              <p className="mt-0.5 text-sm text-muted">
                Rental income, part-time consulting, or dividends from REITs/shares taxed as income
                during your 10-year SRS withdrawal window.{' '}
                <strong className="text-ink">CPF LIFE payouts are tax-exempt</strong>—do not include
                them here.
              </p>
            </div>
            <div>
              <label htmlFor="field-otherRetirementIncome" className="mb-1.5 block text-sm font-semibold text-ink">
                Annual Taxable Income (Age {lockedAge}–{lockedAge + 9})
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted">
                  S$
                </span>
                <input
                  id="field-otherRetirementIncome"
                  name="otherRetirementIncome"
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={displayNumber('otherRetirementIncome', profile.otherRetirementIncome)}
                  onChange={(e) => handleNumericChange('otherRetirementIncome', e.target.value)}
                  className="min-h-[48px] w-full rounded-[2px] border border-rule-strong bg-white py-2 pl-9 pr-3 font-semibold tabular-nums text-ink placeholder:font-normal placeholder:text-slate-400 focus:border-accent"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Sticky Submit Bar */}
        <div className="flex flex-col items-stretch justify-between gap-4 rounded-[2px] border border-ink border-t-[3px] border-t-brass bg-ink px-6 py-5 text-canvas sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-brass-light">
              {hasValidAge ? (
                <>
                  <span>{accumYears.length} contribution yrs</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  <span>10-yr penalty-free drawdown (Age {lockedAge}–{lockedAge + 9})</span>
                </>
              ) : (
                <span>Enter your age above to see your timeline (or pick a quick preset)</span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-canvas/75">
              Next: Fine-tune yearly investment returns (including 50%/yr stress tests) &amp; compare
              SRS vs direct cash investing.
            </p>
          </div>
          <button
            type="submit"
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-[2px] bg-brass px-6 py-3 font-mono text-xs font-semibold uppercase tracking-[0.08em] text-white transition hover:bg-brass-dark"
          >
            Model My SRS Scenario
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>

      <DisclaimerFooter />
      </div>
    </div>
  );
}
