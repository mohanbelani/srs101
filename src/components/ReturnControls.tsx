import { useState } from 'react';
import { ChevronDown, ChevronUp, Pencil, RotateCcw } from 'lucide-react';
import { formatPct, formatSGD, parseSafeNumber } from '../utils/format';
import type {
  DrawdownStrategy,
  ModelAssumptions,
  TaxSavingsMode,
} from '../types';

interface ReturnControlsProps {
  assumptions: ModelAssumptions;
  onChange: (next: ModelAssumptions) => void;
  accumYears: number[];
  drawdownYears: number[];
  currentAge: number;
  lockedRetirementAge: number;
}

const RETURN_PRESETS = [
  { label: '0% Idle', value: 0 },
  { label: '3% Inflation', value: 3 },
  { label: '5% Balanced', value: 5 },
  { label: '8% Equity', value: 8 },
  { label: '15% Growth', value: 15 },
  { label: '30% High', value: 30 },
];

export function ReturnControls({
  assumptions,
  onChange,
  accumYears,
  drawdownYears,
  currentAge,
  lockedRetirementAge,
}: ReturnControlsProps) {
  const [showYearlyOverrides, setShowYearlyOverrides] = useState(false);
  const [matchAccum, setMatchAccum] = useState(false);
  const [accumDraft, setAccumDraft] = useState<string | null>(null);
  const [drawdownDraft, setDrawdownDraft] = useState<string | null>(null);

  const overrideCount = Object.keys(assumptions.returnOverrides).length;

  const update = <K extends keyof ModelAssumptions>(
    key: K,
    value: ModelAssumptions[K],
  ) => {
    onChange({ ...assumptions, [key]: value });
  };

  const setAccumReturn = (val: number) => {
    if (matchAccum) {
      onChange({
        ...assumptions,
        accumulationReturnPct: val,
        drawdownReturnPct: val,
      });
    } else {
      update('accumulationReturnPct', val);
    }
  };

  const toggleMatchAccum = (checked: boolean) => {
    setMatchAccum(checked);
    if (checked) {
      update('drawdownReturnPct', assumptions.accumulationReturnPct);
    }
  };

  const setYearReturn = (year: number, raw: string) => {
    const trimmed = raw.trim();
    const next = { ...assumptions.returnOverrides };
    if (trimmed === '') {
      delete next[year];
    } else {
      next[year] = Math.max(-90, Math.min(200, parseSafeNumber(trimmed, 0)));
    }
    update('returnOverrides', next);
  };

  const setCustomWithdrawal = (idx: number, raw: string) => {
    const val = Math.max(0, Math.round(parseSafeNumber(raw, 0)));
    update('customWithdrawals', {
      ...assumptions.customWithdrawals,
      [idx]: val,
    });
  };

  return (
    <aside
      aria-label="Return and strategy fine-tuning controls"
      className="space-y-5 rounded-[2px] border border-rule-strong border-t-[3px] border-t-ink bg-surface p-5"
    >
      <div className="border-b border-rule pb-3.5">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-brass-dark">
          Model Parameters
        </p>
        <h2 className="mt-0.5 font-serif text-lg font-medium text-ink">
          Fine-Tune Returns
        </h2>
        <p className="mt-0.5 text-xs text-muted">
          Adjust headline returns or override individual calendar years below.
        </p>
      </div>

      {/* Headline Accumulation Return */}
      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <label htmlFor="slider-accum-return" className="text-xs font-semibold uppercase tracking-[0.06em] text-ink">
            Accumulation Return / Yr
          </label>
          <div className="inline-flex items-center gap-1 rounded-[2px] border border-rule-strong bg-white px-2 py-0.5 transition hover:border-accent focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
            <Pencil className="h-3 w-3 shrink-0 text-muted" aria-hidden="true" />
            <input
              type="text"
              inputMode="decimal"
              aria-label="Accumulation return percentage per year"
              title="Click to enter a custom return percentage"
              value={
                accumDraft !== null
                  ? accumDraft
                  : assumptions.accumulationReturnPct % 1 === 0
                    ? String(assumptions.accumulationReturnPct)
                    : assumptions.accumulationReturnPct.toFixed(1)
              }
              onFocus={() => setAccumDraft(String(assumptions.accumulationReturnPct))}
              onChange={(e) => {
                const raw = e.target.value;
                setAccumDraft(raw);
                if (raw.trim() === '') return;
                const parsed = Number.parseFloat(raw);
                if (Number.isFinite(parsed)) {
                  setAccumReturn(Math.max(0, Math.min(100, parsed)));
                }
              }}
              onBlur={() => {
                if (accumDraft !== null && accumDraft.trim() !== '') {
                  const parsed = Number.parseFloat(accumDraft);
                  if (Number.isFinite(parsed)) {
                    setAccumReturn(Math.max(0, Math.min(100, parsed)));
                  }
                }
                setAccumDraft(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  (e.target as HTMLInputElement).blur();
                }
              }}
              className="w-12 bg-transparent text-right font-mono text-base font-semibold tabular-nums text-accent-dark focus:outline-none"
            />
            <span className="font-mono text-base font-semibold text-accent-dark" aria-hidden="true">
              %
            </span>
          </div>
        </div>
        <input
          id="slider-accum-return"
          type="range"
          min={0}
          max={100}
          step={0.5}
          value={assumptions.accumulationReturnPct}
          onChange={(e) => setAccumReturn(Number(e.target.value))}
          className="srs-slider"
        />
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {RETURN_PRESETS.map((preset) => {
            const active = Math.abs(assumptions.accumulationReturnPct - preset.value) < 0.01;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => setAccumReturn(preset.value)}
                className={`rounded-[2px] border px-2 py-1 font-mono text-[10px] font-semibold transition ${
                  active
                    ? 'border-ink bg-ink text-canvas'
                    : 'border-rule bg-surface-muted text-ink-soft hover:border-ink hover:text-ink'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <hr className="border-0 border-t border-rule" />

      {/* Drawdown Phase Return */}
      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <label htmlFor="slider-drawdown-return" className="text-xs font-semibold uppercase tracking-[0.06em] text-ink">
            10-Yr Drawdown / Yr
          </label>
          <div
            className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-0.5 transition ${
              matchAccum
                ? 'cursor-not-allowed border-rule bg-surface-muted opacity-70'
                : 'border-rule-strong bg-white hover:border-accent focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20'
            }`}
          >
            <Pencil className="h-3 w-3 shrink-0 text-muted" aria-hidden="true" />
            <input
              type="text"
              inputMode="decimal"
              disabled={matchAccum}
              aria-label="10-year drawdown return percentage per year"
              title={
                matchAccum
                  ? 'Locked to Accumulation Return'
                  : 'Click to enter a custom drawdown return percentage'
              }
              value={
                drawdownDraft !== null
                  ? drawdownDraft
                  : assumptions.drawdownReturnPct % 1 === 0
                    ? String(assumptions.drawdownReturnPct)
                    : assumptions.drawdownReturnPct.toFixed(1)
              }
              onFocus={() => setDrawdownDraft(String(assumptions.drawdownReturnPct))}
              onChange={(e) => {
                const raw = e.target.value;
                setDrawdownDraft(raw);
                if (raw.trim() === '') return;
                const parsed = Number.parseFloat(raw);
                if (Number.isFinite(parsed)) {
                  update('drawdownReturnPct', Math.max(0, Math.min(100, parsed)));
                }
              }}
              onBlur={() => {
                if (drawdownDraft !== null && drawdownDraft.trim() !== '') {
                  const parsed = Number.parseFloat(drawdownDraft);
                  if (Number.isFinite(parsed)) {
                    update('drawdownReturnPct', Math.max(0, Math.min(100, parsed)));
                  }
                }
                setDrawdownDraft(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  (e.target as HTMLInputElement).blur();
                }
              }}
              className="w-12 bg-transparent text-right font-mono text-base font-semibold tabular-nums text-accent-dark focus:outline-none disabled:cursor-not-allowed"
            />
            <span className="font-mono text-base font-semibold text-accent-dark" aria-hidden="true">
              %
            </span>
          </div>
        </div>
        <input
          id="slider-drawdown-return"
          type="range"
          min={0}
          max={100}
          step={0.5}
          value={assumptions.drawdownReturnPct}
          disabled={matchAccum}
          onChange={(e) => update('drawdownReturnPct', Number(e.target.value))}
          className={`srs-slider ${matchAccum ? 'cursor-not-allowed opacity-50' : ''}`}
        />
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {RETURN_PRESETS.map((preset) => {
            const active = Math.abs(assumptions.drawdownReturnPct - preset.value) < 0.01;
            return (
              <button
                key={preset.label}
                type="button"
                disabled={matchAccum}
                onClick={() => update('drawdownReturnPct', preset.value)}
                className={`rounded-[2px] border px-2 py-1 font-mono text-[10px] font-semibold transition ${
                  matchAccum ? 'cursor-not-allowed opacity-50' : ''
                } ${
                  active
                    ? 'border-ink bg-ink text-canvas'
                    : 'border-rule bg-surface-muted text-ink-soft hover:border-ink hover:text-ink'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <label
          htmlFor="toggle-match-accum"
          className="mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-[2px] border border-rule bg-surface-muted px-3 py-2"
        >
          <span className="text-xs font-semibold text-ink">
            Lock to Accum %
            <span className="block text-[10px] font-normal text-muted">
              {matchAccum
                ? 'Synced — moves with Accumulation Return.'
                : 'Independent — stays fixed when Accum % changes.'}
            </span>
          </span>
          <span className="relative inline-flex h-6 w-11 shrink-0 items-center">
            <input
              id="toggle-match-accum"
              type="checkbox"
              checked={matchAccum}
              onChange={(e) => toggleMatchAccum(e.target.checked)}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className="h-6 w-11 rounded-[2px] bg-rule-strong transition peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-0.5 h-5 w-5 rounded-[1px] bg-white shadow-sm transition-transform peer-checked:translate-x-5"
            />
          </span>
        </label>
        <p className="mt-2 text-[11px] text-muted">
          Remaining SRS keeps compounding during drawdown.
        </p>
      </div>

      {/* Collapsible Per-Year Return Overrides */}
      <div>
        <button
          type="button"
          onClick={() => setShowYearlyOverrides((prev) => !prev)}
          aria-expanded={showYearlyOverrides}
          className="flex w-full items-center justify-between rounded-[2px] border border-rule-strong bg-surface-muted px-3.5 py-2.5 text-left font-mono text-[11px] font-semibold uppercase tracking-wide text-ink transition hover:border-ink"
        >
          <span>
            Override Return % Year-by-Year
            {overrideCount > 0 && (
              <span className="ml-2 rounded-[2px] bg-accent px-1.5 py-0.5 text-[10px] text-white">
                {overrideCount}
              </span>
            )}
          </span>
          {showYearlyOverrides ? (
            <ChevronUp className="h-4 w-4 text-muted" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted" aria-hidden="true" />
          )}
        </button>

        {showYearlyOverrides && (
          <div className="mt-3 space-y-3">
            {overrideCount > 0 && (
              <button
                type="button"
                onClick={() => update('returnOverrides', {})}
                className="inline-flex items-center gap-1 text-xs font-semibold text-signal-loss hover:underline"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Clear all {overrideCount} custom overrides
              </button>
            )}

            <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
              {accumYears.length > 0 && (
                <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                  Accumulation Phase
                </div>
              )}
              {accumYears.map((year, idx) => {
                const hasOverride = Object.prototype.hasOwnProperty.call(
                  assumptions.returnOverrides,
                  year,
                );
                return (
                  <div
                    key={year}
                    className="flex items-center justify-between gap-2 rounded-[2px] border border-rule bg-surface-muted/60 px-2.5 py-1.5"
                  >
                    <label htmlFor={`ret-${year}`} className="font-mono text-xs font-medium text-ink">
                      {year} <span className="font-sans text-muted">(Age {currentAge + idx})</span>
                    </label>
                    <div className="flex items-center gap-1">
                      <input
                        id={`ret-${year}`}
                        type="number"
                        step="1"
                        placeholder={String(assumptions.accumulationReturnPct)}
                        value={hasOverride ? assumptions.returnOverrides[year] : ''}
                        onChange={(e) => setYearReturn(year, e.target.value)}
                        className={`w-20 rounded-[2px] border px-2 py-0.5 text-right font-mono text-xs font-semibold tabular-nums ${
                          hasOverride
                            ? 'border-accent bg-accent-soft text-accent-dark'
                            : 'border-rule bg-white text-ink'
                        }`}
                      />
                      <span className="font-mono text-xs text-muted">%</span>
                    </div>
                  </div>
                );
              })}

              <div className="pt-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-accent-dark">
                10-Year Drawdown Phase
              </div>
              {drawdownYears.map((year, idx) => {
                const hasOverride = Object.prototype.hasOwnProperty.call(
                  assumptions.returnOverrides,
                  year,
                );
                return (
                  <div
                    key={year}
                    className="flex items-center justify-between gap-2 rounded-[2px] border border-accent/25 bg-accent-soft/60 px-2.5 py-1.5"
                  >
                    <label htmlFor={`ret-${year}`} className="font-mono text-xs font-medium text-ink">
                      {year}{' '}
                      <span className="font-sans text-muted">
                        (Age {lockedRetirementAge + idx})
                      </span>
                    </label>
                    <div className="flex items-center gap-1">
                      <input
                        id={`ret-${year}`}
                        type="number"
                        step="1"
                        placeholder={String(assumptions.drawdownReturnPct)}
                        value={hasOverride ? assumptions.returnOverrides[year] : ''}
                        onChange={(e) => setYearReturn(year, e.target.value)}
                        className={`w-20 rounded-[2px] border px-2 py-0.5 text-right font-mono text-xs font-semibold tabular-nums ${
                          hasOverride
                            ? 'border-accent bg-white text-accent-dark'
                            : 'border-rule bg-white text-ink'
                        }`}
                      />
                      <span className="font-mono text-xs text-muted">%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="double-rule" aria-hidden="true" />

      {/* Tax Savings Reinvestment Assumption */}
      <div>
        <p className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-brass-dark">
          Separate Cash Outside SRS
        </p>
        <fieldset>
          <legend className="mb-2.5 text-xs font-semibold uppercase tracking-[0.06em] text-ink">
            What happens to your income tax savings?
          </legend>
          <div className="space-y-2">
            {(
              [
                {
                  id: 'same-as-srs',
                  label: 'Reinvested in the same fund',
                  desc: 'Pure apples-to-apples comparison (tax savings earn SRS return)',
                },
                {
                  id: 'custom-rate',
                  label: 'Reinvested at a separate rate',
                  desc: 'e.g. put tax savings in a 7% global ETF while SRS holds a moonshot',
                },
                {
                  id: 'spent',
                  label: 'Spent / Kept as 0% cash',
                  desc: 'Counted at face value in final wealth, with 0% investment growth',
                },
              ] as const
            ).map((opt) => {
              const selected = assumptions.taxSavingsMode === opt.id;
              return (
                <label
                  key={opt.id}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-[2px] border p-2.5 transition ${
                    selected
                      ? 'border-ink bg-accent-soft/70'
                      : 'border-rule bg-white hover:border-rule-strong'
                  }`}
                >
                  <input
                    type="radio"
                    name="taxSavingsMode"
                    value={opt.id}
                    checked={selected}
                    onChange={() => update('taxSavingsMode', opt.id as TaxSavingsMode)}
                    className="mt-0.5 h-4 w-4 accent-[#196a5e]"
                  />
                  <span className="leading-snug">
                    <span className="block text-xs font-semibold text-ink">{opt.label}</span>
                    <span className="block text-[11px] text-muted">{opt.desc}</span>
                  </span>
                </label>
              );
            })}
          </div>

          {assumptions.taxSavingsMode === 'custom-rate' && (
            <div className="mt-3 rounded-[2px] border border-rule bg-surface-muted p-3">
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="slider-savings-rate" className="text-xs font-semibold text-ink">
                  Tax Savings Reinvestment Return
                </label>
                <span className="font-mono text-xs font-semibold tabular-nums text-accent-dark">
                  {formatPct(assumptions.taxSavingsReturnPct, 1)}
                </span>
              </div>
              <input
                id="slider-savings-rate"
                type="range"
                min={0}
                max={50}
                step={0.5}
                value={assumptions.taxSavingsReturnPct}
                onChange={(e) => update('taxSavingsReturnPct', Number(e.target.value))}
                className="srs-slider"
              />
            </div>
          )}
        </fieldset>
      </div>

      <hr className="border-0 border-t border-rule" />

      {/* SRS Fee Drag */}
      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <label htmlFor="slider-fee-drag" className="text-xs font-semibold uppercase tracking-[0.06em] text-ink">
            SRS Extra Fee Drag / Yr
          </label>
          <span className="font-mono text-xs font-semibold tabular-nums text-ink">
            {formatPct(assumptions.srsFeeDragPct, 2)}
          </span>
        </div>
        <input
          id="slider-fee-drag"
          type="range"
          min={0}
          max={2.0}
          step={0.05}
          value={assumptions.srsFeeDragPct}
          onChange={(e) => update('srsFeeDragPct', Number(e.target.value))}
          className="srs-slider"
        />
        <p className="mt-1.5 text-[11px] text-muted">
          Models higher platform/unit-trust fees inside SRS vs low-cost DIY cash ETFs.
        </p>
      </div>

      <hr className="border-0 border-t border-rule" />

      {/* Withdrawal Strategy */}
      <fieldset>
        <legend className="mb-2 text-xs font-semibold uppercase tracking-[0.06em] text-ink">
          Withdrawal Strategy
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { id: 'even', label: '10-Yr Spread' },
              { id: 'lump', label: 'Lump Sum Yr 1' },
              { id: 'custom', label: 'Custom Yr 1–10' },
              { id: 'early', label: 'Early (5% Pen.)' },
            ] as const
          ).map((opt) => {
            const selected = assumptions.drawdownStrategy === opt.id;
            return (
              <label
                key={opt.id}
                className={`flex min-h-[38px] cursor-pointer items-center justify-center rounded-[2px] border px-2 py-1.5 text-center font-mono text-[11px] font-semibold transition ${
                  selected
                    ? 'border-ink bg-ink text-canvas'
                    : 'border-rule bg-white text-ink-soft hover:border-ink'
                }`}
              >
                <input
                  type="radio"
                  name="drawdownStrategy"
                  value={opt.id}
                  checked={selected}
                  onChange={() => update('drawdownStrategy', opt.id as DrawdownStrategy)}
                  className="sr-only"
                />
                {opt.label}
              </label>
            );
          })}
        </div>

        {assumptions.drawdownStrategy === 'custom' && (
          <div className="mt-3 space-y-2 rounded-[2px] border border-rule bg-surface-muted p-3">
            <p className="text-[11px] text-muted">
              Set withdrawals for Years 1–9. Year 10 automatically withdraws all remaining balance.
            </p>
            <div className="grid grid-cols-3 gap-2">
              {Array.from({ length: 9 }, (_, i) => i + 1).map((idx) => (
                <div key={idx}>
                  <label
                    htmlFor={`custom-wd-${idx}`}
                    className="mb-0.5 block font-mono text-[10px] font-semibold text-muted"
                  >
                    Yr {idx} ({formatSGD(assumptions.customWithdrawals[idx] ?? 0, true)})
                  </label>
                  <input
                    id={`custom-wd-${idx}`}
                    type="text"
                    inputMode="numeric"
                    value={assumptions.customWithdrawals[idx] ?? 0}
                    onChange={(e) => setCustomWithdrawal(idx, e.target.value)}
                    className="w-full rounded-[2px] border border-rule-strong bg-white px-2 py-1 text-right font-mono text-xs font-semibold tabular-nums text-ink"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </fieldset>
    </aside>
  );
}
