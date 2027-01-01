import { useEffect, useMemo, useRef, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { ArrowLeft, Calculator, ShieldCheck } from 'lucide-react';
import { ProfileScreen } from './components/ProfileScreen';
import { ThesisHero } from './components/ThesisHero';
import { ReturnControls } from './components/ReturnControls';
import { ChartsPanel } from './components/ChartsPanel';
import { YearLedger } from './components/YearLedger';
import { DisclaimerFooter } from './components/DisclaimerFooter';
import { getLockedRetirementAge } from './engine/sgRules';
import {
  buildReturnSensitivityCurve,
  findNominalCrossoverReturnPct,
  getAccumulationYears,
  getDrawdownYears,
  runSrsSimulation,
} from './engine/srsEngine';
import { formatSGD } from './utils/format';
import type { ModelAssumptions, UserProfile } from './types';

const CURRENT_YEAR = 2026;
const STORAGE_KEY = 'srs101:state:v1';

export type PresetId = 'moonshot' | 'young' | 'peak';

const DEFAULT_PROFILE: UserProfile = {
  citizenship: 'sg-pr',
  currentAge: 0,
  currentYear: CURRENT_YEAR,
  firstContributionCohort: 'not-started', // locked age 64
  hasExistingSrs: false,
  existingSrsBalance: 0,
  pastSrsContributions: 0,
  pastTaxSavings: 0,
  pastTaxMode: 'simple',
  pastTaxHistory: [],
  annualSalary: 0,
  existingReliefs: 0,
  annualContribution: 0,
  profileMode: 'simple',
  yearlyPlan: {},
  otherRetirementIncome: 0,
};

const DEFAULT_ASSUMPTIONS: ModelAssumptions = {
  accumulationReturnPct: 8,
  drawdownReturnPct: 8,
  returnOverrides: {},
  srsFeeDragPct: 0,
  taxSavingsMode: 'spent',
  taxSavingsReturnPct: 7,
  drawdownStrategy: 'even',
  customWithdrawals: {},
};

const PRESETS: Record<PresetId, { profile: UserProfile; assumptions?: Partial<ModelAssumptions> }> = {
  moonshot: {
    profile: {
      ...DEFAULT_PROFILE,
      currentAge: 54,
      annualSalary: 200_000,
      annualContribution: 15_300,
      existingReliefs: 0,
      hasExistingSrs: false,
      existingSrsBalance: 0,
      pastSrsContributions: 0,
      pastTaxSavings: 0,
      pastTaxMode: 'simple',
      pastTaxHistory: [],
      firstContributionCohort: 'post-2026-07',
      profileMode: 'simple',
      yearlyPlan: {},
      otherRetirementIncome: 0,
    },
    assumptions: {
      accumulationReturnPct: 50,
      drawdownReturnPct: 0,
      taxSavingsMode: 'same-as-srs',
      srsFeeDragPct: 0,
      returnOverrides: {},
    },
  },
  young: {
    profile: {
      ...DEFAULT_PROFILE,
      currentAge: 32,
      annualSalary: 110_000,
      annualContribution: 15_300,
      existingReliefs: 5_000,
      hasExistingSrs: true,
      existingSrsBalance: 15_000,
      pastSrsContributions: 15_300,
      pastTaxSavings: 1_071,
      pastTaxMode: 'simple',
      pastTaxHistory: [],
      firstContributionCohort: 'post-2026-07',
      profileMode: 'simple',
      yearlyPlan: {},
      otherRetirementIncome: 0,
    },
    assumptions: {
      accumulationReturnPct: 8,
      drawdownReturnPct: 4,
      taxSavingsMode: 'same-as-srs',
      srsFeeDragPct: 0.3,
      returnOverrides: {},
    },
  },
  peak: {
    profile: {
      ...DEFAULT_PROFILE,
      currentAge: 45,
      annualSalary: 320_000,
      annualContribution: 15_300,
      existingReliefs: 12_000,
      hasExistingSrs: true,
      existingSrsBalance: 80_000,
      pastSrsContributions: 61_200,
      pastTaxSavings: 12_240,
      pastTaxMode: 'simple',
      pastTaxHistory: [],
      firstContributionCohort: '2022-07-to-2026-06',
      profileMode: 'simple',
      yearlyPlan: {},
      otherRetirementIncome: 30_000,
    },
    assumptions: {
      accumulationReturnPct: 12,
      drawdownReturnPct: 5,
      taxSavingsMode: 'same-as-srs',
      srsFeeDragPct: 0.25,
      returnOverrides: {},
    },
  },
};

function loadSavedState(): { profile: UserProfile; assumptions: ModelAssumptions } {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { profile: DEFAULT_PROFILE, assumptions: DEFAULT_ASSUMPTIONS };
    const parsed = JSON.parse(raw) as Partial<{
      profile: Partial<UserProfile>;
      assumptions: Partial<ModelAssumptions>;
    }>;
    return {
      profile: { ...DEFAULT_PROFILE, ...parsed.profile },
      assumptions: { ...DEFAULT_ASSUMPTIONS, ...parsed.assumptions },
    };
  } catch {
    return { profile: DEFAULT_PROFILE, assumptions: DEFAULT_ASSUMPTIONS };
  }
}

export function App() {
  const [step, setStep] = useState<'profile' | 'dashboard'>('profile');
  const [initialState] = useState(loadSavedState);
  const [profile, setProfile] = useState<UserProfile>(initialState.profile);
  const [assumptions, setAssumptions] = useState<ModelAssumptions>(initialState.assumptions);
  const [activePreset, setActivePreset] = useState<PresetId | null>(null);
  const dashboardHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ profile, assumptions }));
    } catch {
      // Ignore storage quota or private-browsing errors
    }
  }, [profile, assumptions]);

  const lockedRetirementAge = getLockedRetirementAge(profile.firstContributionCohort);
  const accumYears = useMemo(() => getAccumulationYears(profile), [profile]);
  const drawdownYears = useMemo(() => getDrawdownYears(profile), [profile]);

  const simulation = useMemo(
    () => runSrsSimulation(profile, assumptions),
    [profile, assumptions],
  );

  const nominalCrossoverReturnPct = useMemo(
    () => findNominalCrossoverReturnPct(profile, assumptions),
    [profile, assumptions],
  );

  const sensitivityData = useMemo(
    () => buildReturnSensitivityCurve(profile, assumptions),
    [profile, assumptions],
  );

  const handleApplyPreset = (presetId: PresetId) => {
    const preset = PRESETS[presetId];
    setProfile(preset.profile);
    setActivePreset(presetId);
    if (preset.assumptions) {
      setAssumptions((prev) => ({ ...prev, ...preset.assumptions }));
    }
  };

  const handleProfileChange = (next: UserProfile) => {
    setProfile(next);
    setActivePreset(null);
  };

  const handleReset = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setProfile(DEFAULT_PROFILE);
    setAssumptions(DEFAULT_ASSUMPTIONS);
    setActivePreset(null);
  };

  const handleOpenDashboard = () => {
    setStep('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    requestAnimationFrame(() => {
      dashboardHeadingRef.current?.focus();
    });
  };

  const handleBackToProfile = () => {
    setStep('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {step === 'profile' ? (
        <ProfileScreen
          profile={profile}
          activePreset={activePreset}
          onChange={handleProfileChange}
          onSubmit={handleOpenDashboard}
          onApplyPreset={handleApplyPreset}
          onReset={handleReset}
        />
      ) : (
        <>
          {/* Sticky Top Editorial Bar */}
          <header className="sticky top-0 z-30 border-b-2 border-brass bg-ink text-canvas">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-3.5">
                <button
                  type="button"
                  onClick={handleBackToProfile}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[2px] border border-canvas/30 bg-white/10 px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-canvas transition hover:border-brass hover:bg-white/20"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit Profile
                </button>
                <div>
                  <h1
                    ref={dashboardHeadingRef}
                    tabIndex={-1}
                    className="flex items-center gap-2 font-serif text-base font-medium tracking-tight text-white outline-none sm:text-lg"
                  >
                    <Calculator className="h-4 w-4 text-brass-light" aria-hidden="true" />
                    SRS 101 · Scenario Ledger
                  </h1>
                  <p className="font-mono text-[10px] tracking-wide text-canvas/75 sm:text-[11px]">
                    Singaporean / PR · Age {profile.currentAge} → {lockedRetirementAge} ({accumYears.length} yrs) ·{' '}
                    {profile.profileMode === 'detailed'
                      ? 'Custom Year-by-Year Salary'
                      : `${formatSGD(profile.annualSalary)}/yr`}{' '}
                    · Other Ret. Inc: {formatSGD(profile.otherRetirementIncome)}/yr
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-[2px] border border-brass/50 bg-brass/15 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-brass-light">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                50% Concession · 10-Yr Drawdown
              </div>
            </div>
          </header>

          {/* Main Dashboard */}
          <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
            <ThesisHero
              summary={simulation.summary}
              assumptions={assumptions}
              nominalCrossoverReturnPct={nominalCrossoverReturnPct}
            />

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[340px_minmax(0,1fr)] xl:items-start">
              <div className="xl:sticky xl:top-20">
                <ReturnControls
                  assumptions={assumptions}
                  onChange={setAssumptions}
                  accumYears={accumYears}
                  drawdownYears={drawdownYears}
                  currentAge={profile.currentAge}
                  lockedRetirementAge={lockedRetirementAge}
                />
              </div>

              <div className="min-w-0 space-y-6">
                <ChartsPanel
                  result={simulation}
                  sensitivityData={sensitivityData}
                  nominalCrossoverReturnPct={nominalCrossoverReturnPct}
                />

                <YearLedger result={simulation} />
              </div>
            </div>

            <DisclaimerFooter showMethodology />
          </main>
        </>
      )}
      <Analytics />
    </div>
  );
}
export default App;
