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
        {/* Card 1: Simple Dollar-for-Dollar Tax Check */}
        <article
          className={`flex flex-col justify-between rounded-[2px] border bg-surface p-6 ${
            didNominalTaxExceedSavings
              ? 'border-brass/60 border-t-[3px] border-t-brass'
              : 'border-accent/50 border-t-[3px] border-t-accent'
          }`}
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                01 · Simple Dollar-for-Dollar Tax Check
              </p>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-[2px] border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                  didNominalTaxExceedSavings
                    ? 'border-brass/40 bg-signal-warn-bg text-signal-warn'
                    : 'border-accent/35 bg-signal-win-bg text-signal-win'
                }`}
              >
                {didNominalTaxExceedSavings ? (
                  <>
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                    YES — Paid more tax
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    NO — Saved more tax
                  </>
                )}
              </span>
            </div>
            <h2 className="font-serif text-[1.18rem] font-medium leading-snug tracking-tight text-ink sm:whitespace-nowrap">
              Did you pay more exit tax than you saved upfront?
            </h2>
          </div>

          <div className="double-rule my-4" aria-hidden="true" />

          <div className="grid grid-cols-3 gap-4">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                {summary.totalPastTaxSaved > 0
                  ? 'Tax Saved (Past + Future)'
                  : 'Tax Saved (Working Yrs)'}
              </div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-signal-win">
                {formatSGD(totalNominalTaxSaved, true)}
              </div>
              <div className="mt-0.5 text-[11px] text-muted">
                Avg {formatPct(averageEntryMarginalRatePct)} bracket
              </div>
            </div>
            <div className="border-l border-rule pl-4">
              <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                {totalNominalEarlyPenalty > 0 ? 'Exit Tax + 5% Penalty' : 'Exit Tax Paid (10-Yr WD)'}
              </div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
                {formatSGD(totalNominalSrsTaxAndPenalty, true)}
              </div>
              <div className="mt-0.5 text-[11px] text-muted">
                Avg {formatPct(averageEffectiveExitRatePct)} eff. rate
              </div>
            </div>
            <div className="border-l border-rule pl-4">
              <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                Net Tax Outcome
              </div>
              <div
                className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
                  nominalTaxExcess > 0 ? 'text-signal-warn' : 'text-signal-win'
                }`}
              >
                {formatSGD(Math.abs(nominalTaxExcess), true)}
              </div>
              <div className="mt-0.5 text-[11px] text-muted">
                {nominalTaxExcess > 0
                  ? 'more tax paid than saved'
                  : 'saved more than paid'}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3 text-[11px] text-muted">
            <span>Ignores compounding of your tax savings.</span>
            <span className="shrink-0 font-mono font-medium text-ink">
              {nominalCrossoverReturnPct !== null
                ? `Exit tax exceeds savings at ${formatPct(nominalCrossoverReturnPct, 1)}/yr`
                : 'Exit tax stays lower up to 100%/yr'}
            </span>
          </div>
        </article>

        {/* Card 2: Final Wealth After Tax */}
        <article
          className={`flex flex-col justify-between rounded-[2px] border bg-surface p-6 ${
            doesSrsBeatCash
              ? 'border-accent/60 border-t-[3px] border-t-accent'
              : 'border-signal-loss/55 border-t-[3px] border-t-signal-loss'
          }`}
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                02 · Final Wealth After Tax (End of 10-Yr Drawdown)
              </p>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-[2px] border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                  doesSrsBeatCash
                    ? 'border-accent/35 bg-signal-win-bg text-signal-win'
                    : 'border-signal-loss/35 bg-signal-loss-bg text-signal-loss'
                }`}
              >
                {doesSrsBeatCash ? (
                  <>
                    <TrendingUp className="h-3 w-3" aria-hidden="true" />
                    SRS WINS
                  </>
                ) : (
                  <>
                    <TrendingDown className="h-3 w-3" aria-hidden="true" />
                    CASH WINS
                  </>
                )}
              </span>
            </div>
            <h2 className="font-serif text-[1.18rem] font-medium leading-snug tracking-tight text-ink sm:whitespace-nowrap">
              Which leaves you with more cash in hand: SRS or Cash?
            </h2>
          </div>

          <div className="double-rule my-4" aria-hidden="true" />

          <div className="grid grid-cols-3 gap-4">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                With SRS (After Tax)
              </div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
                {formatSGD(srsPathFinalWealth, true)}
              </div>
              <div className="mt-0.5 text-[11px] text-muted">
                {assumptions.taxSavingsMode === 'spent'
                  ? `Incl. ${formatSGD(reinvestedTaxSavingsAtEnd, true)} tax savings (0% growth)`
                  : `Incl. ${formatSGD(reinvestedTaxSavingsAtEnd, true)} tax savings`}
              </div>
            </div>
            <div className="border-l border-rule pl-4">
              <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                Without SRS (Cash Only)
              </div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
                {formatSGD(directCashFinalWealth, true)}
              </div>
              <div className="mt-0.5 text-[11px] text-muted">Same contribution, S$0 exit tax</div>
            </div>
            <div className="border-l border-rule pl-4">
              <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                Difference
              </div>
              <div
                className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
                  doesSrsBeatCash ? 'text-signal-win' : 'text-signal-loss'
                }`}
              >
                {formatSGD(Math.abs(netWealthDelta), true)}
              </div>
              <div className="mt-0.5 text-[11px] text-muted">
                {doesSrsBeatCash
                  ? `more with SRS (+${formatPct(Math.abs(netWealthDeltaPct), 1)})`
                  : `more with Cash (+${formatPct(Math.abs(netWealthDeltaPct), 1)})`}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3 text-[11px] text-muted">
            {assumptions.taxSavingsMode === 'spent' ? (
              <span>
                Tax savings counted at face value (<strong className="font-mono text-ink">{formatSGD(totalNominalTaxSaved, true)}</strong>, 0% growth — no compounding).
              </span>
            ) : assumptions.taxSavingsMode === 'custom-rate' ? (
              <span>
                Tax savings reinvested outside SRS at{' '}
                <strong className="font-mono text-ink">{formatPct(assumptions.taxSavingsReturnPct, 1)}/yr</strong>{' '}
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

      {/* Editorial Insight Dispatch */}
      <div className="flex items-start gap-3.5 rounded-[2px] border border-rule-strong bg-ink px-5 py-4 text-canvas">
        <Scale className="mt-0.5 h-4 w-4 shrink-0 text-brass-light" aria-hidden="true" />
        <p className="text-sm leading-relaxed">
          <strong className="font-serif text-base font-medium text-white">{insightTitle}</strong>{' '}
          <span className="text-canvas/80">{insightBody}</span>
        </p>
      </div>
    </section>
  );
}
