import {
  AlertTriangle,
  CheckCircle2,
  Scale,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { formatPct, formatSGD } from '../utils/format';
import type { ModelAssumptions, SimulationSummary } from '../types';

interface ThesisHeroProps {
  summary: SimulationSummary;
  assumptions: ModelAssumptions;
  nominalCrossoverReturnPct: number | null;
}

export function ThesisHero({
  summary,
  assumptions,
  nominalCrossoverReturnPct,
}: ThesisHeroProps) {
  const {
    didNominalTaxExceedSavings,
    doesSrsBeatCash,
    totalNominalTaxSaved,
    totalNominalSrsTaxAndPenalty,
    totalNominalEarlyPenalty,
    nominalTaxExcess,
    srsPathFinalWealth,
    directCashFinalWealth,
    netWealthDelta,
    netWealthDeltaPct,
    averageEntryMarginalRatePct,
    averageEffectiveExitRatePct,
    srsBalanceAtRetirement,
    reinvestedTaxSavingsAtEnd,
    totalContributed,
    existingSrsBalance,
    totalPastContributions,
  } = summary;

  // Use true total principal contributed (past + future). If user entered an existing balance
  // without specifying past contributions, fall back to counting the starting balance.
  const totalPrincipal =
    totalPastContributions > 0
      ? totalContributed
      : summary.totalFutureContributions + existingSrsBalance;
  const multiple = totalPrincipal > 0 ? srsBalanceAtRetirement / totalPrincipal : 0;

  let insightTitle = '';
  let insightBody = '';

  if (summary.thesisVerdict === 'nominal-exceeds-wealth-wins') {
    insightTitle = 'High nominal tax bill, yet SRS still beats direct cash investing.';
    insightBody =
      `Your withdrawal tax (${formatSGD(totalNominalSrsTaxAndPenalty, true)}) exceeds nominal tax saved (${formatSGD(totalNominalTaxSaved, true)}) because your balance grew ${multiple.toFixed(1)}×. ` +
      `However, because you reinvested your tax savings and Singapore only taxes 50% of retirement withdrawals at progressive brackets (avg effective exit rate ${formatPct(averageEffectiveExitRatePct)} vs ${formatPct(averageEntryMarginalRatePct)} saved on entry), your final liquid wealth is still higher with SRS.`;
  } else if (summary.thesisVerdict === 'nominal-exceeds-wealth-loses') {
    const reason =
      assumptions.drawdownStrategy === 'early'
        ? 'the 5% early withdrawal penalty and 100% taxable treatment'
        : assumptions.taxSavingsMode === 'spent'
          ? 'not investing your tax savings (0% compounding)'
          : assumptions.taxSavingsMode === 'custom-rate' &&
              assumptions.taxSavingsReturnPct < assumptions.accumulationReturnPct
            ? `reinvesting your tax savings at ${formatPct(assumptions.taxSavingsReturnPct, 1)} while your SRS fund earned much more`
            : assumptions.srsFeeDragPct > 0
              ? `the ${formatPct(assumptions.srsFeeDragPct, 2)}/yr SRS fee drag compounding over time`
              : 'your effective exit tax rate exceeding your entry marginal tax bracket';
    insightTitle = 'SRS loses here — both in nominal tax paid and final net wealth.';
    insightBody =
      `Not only does withdrawal tax exceed nominal tax saved by ${formatSGD(nominalTaxExcess, true)}, your after-tax final wealth trails direct cash investing by ${formatSGD(Math.abs(netWealthDelta), true)}. ` +
      `The primary driver is ${reason}.`;
  } else if (summary.thesisVerdict === 'nominal-lower-wealth-wins') {
    insightTitle = 'Clear win for SRS on both tax dollars and final wealth.';
    insightBody =
      `Your total exit tax (${formatSGD(totalNominalSrsTaxAndPenalty, true)}) stays below your nominal upfront tax savings (${formatSGD(totalNominalTaxSaved, true)}), AND your final liquid wealth beats direct cash investing by ${formatSGD(netWealthDelta, true)}.`;
  } else {
    insightTitle = 'Nominal tax stays lower, yet direct cash investing still ends ahead.';
    insightBody =
      `Even though you paid less tax on withdrawal than you saved on entry, direct cash investing ends ${formatSGD(Math.abs(netWealthDelta), true)} ahead—typically because of SRS fee drag or spending tax savings instead of compounding them.`;
  }

  return (
    <section aria-label="Thesis verdict summary" className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Card 1: Direct Nominal Tax Question */}
        <article
          className={`rounded-2xl border p-5 shadow-sm ${
            didNominalTaxExceedSavings
              ? 'border-amber-300 bg-signal-warn-bg/60'
              : 'border-emerald-200 bg-signal-win-bg/60'
          }`}
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">
                1. Simple Dollar-for-Dollar Tax Check
              </p>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                  didNominalTaxExceedSavings
                    ? 'bg-amber-200/80 text-amber-950'
                    : 'bg-emerald-200/80 text-emerald-950'
                }`}
              >
                {didNominalTaxExceedSavings ? (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    YES — Paid more tax
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    NO — Saved more tax
                  </>
                )}
              </span>
            </div>
            <h2 className="text-base font-bold text-ink sm:whitespace-nowrap">
              Did you pay more exit tax than you saved upfront?
            </h2>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3 border-t border-black/10 pt-4">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                {summary.totalPastTaxSaved > 0
                  ? 'Tax Saved (Past + Future)'
                  : 'Tax Saved (Working Yrs)'}
              </div>
              <div className="mt-0.5 text-lg font-extrabold tabular-nums text-signal-win">
                {formatSGD(totalNominalTaxSaved, true)}
              </div>
              <div className="text-[11px] text-muted">
                Avg {formatPct(averageEntryMarginalRatePct)} bracket
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                {totalNominalEarlyPenalty > 0 ? 'Exit Tax + 5% Penalty' : 'Exit Tax Paid (10-Yr WD)'}
              </div>
              <div className="mt-0.5 text-lg font-extrabold tabular-nums text-ink">
                {formatSGD(totalNominalSrsTaxAndPenalty, true)}
              </div>
              <div className="text-[11px] text-muted">
                Avg {formatPct(averageEffectiveExitRatePct)} eff. rate
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                Net Tax Outcome
              </div>
              <div
                className={`mt-0.5 text-lg font-extrabold tabular-nums ${
                  nominalTaxExcess > 0 ? 'text-signal-warn' : 'text-signal-win'
                }`}
              >
                {formatSGD(Math.abs(nominalTaxExcess), true)}
              </div>
              <div className="text-[11px] text-muted">
                {nominalTaxExcess > 0
                  ? 'more tax paid than saved'
                  : 'saved more than paid'}
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-black/10 pt-2.5 text-xs text-muted">
            <span>Ignores compounding of your tax savings.</span>
            <span className="shrink-0 font-semibold text-ink">
              {nominalCrossoverReturnPct !== null
                ? `Exit tax exceeds savings at ${formatPct(nominalCrossoverReturnPct, 1)}/yr`
                : 'Exit tax stays lower up to 100%/yr'}
            </span>
          </div>
        </article>

        {/* Card 2: True Time-Adjusted Wealth Comparison */}
        <article
          className={`rounded-2xl border p-5 shadow-sm ${
            doesSrsBeatCash
              ? 'border-emerald-300 bg-signal-win-bg/70'
              : 'border-rose-300 bg-signal-loss-bg/70'
          }`}
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">
                2. Final Wealth After Tax (End of 10-Yr Drawdown)
              </p>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                  doesSrsBeatCash
                    ? 'bg-emerald-200/80 text-emerald-950'
                    : 'bg-rose-200/80 text-rose-950'
                }`}
              >
                {doesSrsBeatCash ? (
                  <>
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                    SRS WINS
                  </>
                ) : (
                  <>
                    <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                    CASH WINS
                  </>
                )}
              </span>
            </div>
            <h2 className="text-base font-bold text-ink sm:whitespace-nowrap">
              Which leaves you with more cash in hand: SRS or Cash?
            </h2>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3 border-t border-black/10 pt-4">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                With SRS (After Tax)
              </div>
              <div className="mt-0.5 text-lg font-extrabold tabular-nums text-ink">
                {formatSGD(srsPathFinalWealth, true)}
              </div>
              <div className="text-[11px] text-muted">
                {assumptions.taxSavingsMode === 'spent'
                  ? `Incl. ${formatSGD(reinvestedTaxSavingsAtEnd, true)} tax savings (0% growth)`
                  : `Incl. ${formatSGD(reinvestedTaxSavingsAtEnd, true)} tax savings`}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                Without SRS (Cash Only)
              </div>
              <div className="mt-0.5 text-lg font-extrabold tabular-nums text-ink">
                {formatSGD(directCashFinalWealth, true)}
              </div>
              <div className="text-[11px] text-muted">Same contribution, S$0 exit tax</div>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                Difference
              </div>
              <div
                className={`mt-0.5 text-lg font-extrabold tabular-nums ${
                  doesSrsBeatCash ? 'text-signal-win' : 'text-signal-loss'
                }`}
              >
                {formatSGD(Math.abs(netWealthDelta), true)}
              </div>
              <div className="text-[11px] text-muted">
                {doesSrsBeatCash
                  ? `more with SRS (+${formatPct(Math.abs(netWealthDeltaPct), 1)})`
                  : `more with Cash (+${formatPct(Math.abs(netWealthDeltaPct), 1)})`}
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-black/10 pt-2.5 text-xs text-muted">
            {assumptions.taxSavingsMode === 'spent' ? (
              <span>
                Tax savings counted at face value (<strong className="text-ink">{formatSGD(totalNominalTaxSaved, true)}</strong>, 0% growth — no compounding).
              </span>
            ) : assumptions.taxSavingsMode === 'custom-rate' ? (
              <span>
                Tax savings reinvested outside SRS at{' '}
                <strong className="text-ink">{formatPct(assumptions.taxSavingsReturnPct, 1)}/yr</strong>{' '}
                during working years.
              </span>
            ) : (
              <span>
                Tax savings reinvested in the same fund outside SRS (apples-to-apples).
              </span>
            )}
          </div>
        </article>
      </div>

      {/* Plain-English Insight Bar */}
      <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <Scale className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
        <div className="text-sm leading-relaxed">
          <strong className="font-bold text-ink">{insightTitle}</strong>{' '}
          <span className="text-muted">{insightBody}</span>
        </div>
      </div>
    </section>
  );
}
