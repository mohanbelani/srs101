import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatPct, formatSGD } from '../utils/format';
import type { SensitivityPoint, SimulationResult } from '../types';

interface ChartsPanelProps {
  result: SimulationResult;
  sensitivityData: SensitivityPoint[];
  nominalCrossoverReturnPct: number | null;
}

type ChartTab = 'wealth' | 'taxes' | 'sensitivity';

export function ChartsPanel({
  result,
  sensitivityData,
  nominalCrossoverReturnPct,
}: ChartsPanelProps) {
  const [activeTab, setActiveTab] = useState<ChartTab>('wealth');

  const wealthChartData = useMemo(() => {
    return result.ledger.map((row) => {
      if (row.phase === 'accumulation') {
        return {
          label: `${row.year}`,
          age: row.age,
          phase: 'Accumulation',
          srsPath: Math.round(row.srsEndBalance + row.taxSavingsEndBalance),
          srsGross: Math.round(row.srsEndBalance),
          directCash: Math.round(row.directCashEndBalance),
        };
      }
      return {
        label: `${row.year}`,
        age: row.age,
        phase: 'Drawdown',
        srsPath: Math.round(row.srsEndBalance + row.taxSavingsPoolEndBalance),
        srsGross: Math.round(row.srsEndBalance),
        directCash: Math.round(row.directCashEndBalance),
      };
    });
  }, [result.ledger]);

  const taxChartData = useMemo(() => {
    return result.ledger.map((row) => {
      if (row.phase === 'accumulation') {
        return {
          label: `${row.year}`,
          taxSaved: Math.round(row.taxSaved),
          taxPaid: 0,
        };
      }
      return {
        label: `${row.year}`,
        taxSaved: 0,
        taxPaid: Math.round(row.totalSrsCost),
      };
    });
  }, [result.ledger]);

  const retirementYearLabel =
    result.drawdownRows[0]?.year != null ? String(result.drawdownRows[0].year) : undefined;

  const tabs: { id: ChartTab; label: string }[] = [
    { id: 'wealth', label: 'Wealth Trajectory' },
    { id: 'taxes', label: 'Tax Saved vs Paid' },
    { id: 'sensitivity', label: '0–60% Return Sensitivity' },
  ];

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveTab(tabs[(idx + 1) % tabs.length].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveTab(tabs[(idx - 1 + tabs.length) % tabs.length].id);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      {/* Accessible Tab Bar */}
      <div className="mb-5 flex flex-col gap-3 border-b border-slate-200 pb-0 sm:flex-row sm:items-end sm:justify-between">
        <div
          role="tablist"
          aria-label="Analysis charts"
          className="flex gap-1 overflow-x-auto"
        >
          {tabs.map((tab, idx) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`relative whitespace-nowrap px-3.5 pb-3 pt-1 text-sm font-semibold transition ${
                  selected ? 'text-accent-dark' : 'text-muted hover:text-ink'
                }`}
              >
                {tab.label}
                {selected && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 border-b-[3px] border-accent"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Chart 1: Wealth Trajectory */}
      <div role="tabpanel" aria-labelledby="tab-wealth" hidden={activeTab !== 'wealth'}>
        <p className="mb-3 text-xs text-muted">
          Compares total wealth of the <strong>SRS Path</strong> (SRS balance + reinvested tax
          savings + net withdrawals) against <strong>Direct Cash Investing</strong> (same gross
          cash outlay, zero withdrawal tax).
        </p>
        <div className="h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={wealthChartData} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
              <defs>
                <linearGradient id="gradSrs" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0F766E" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#0F766E" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} />
              <YAxis
                tickFormatter={(v: number) => formatSGD(v, true)}
                tick={{ fontSize: 11, fill: '#475569' }}
                width={74}
              />
              <Tooltip
                formatter={(value: number, name: string) => [formatSGD(value), name]}
                labelFormatter={(label: string) => {
                  const pt = wealthChartData.find((d) => d.label === label);
                  return `${label} (Age ${pt?.age ?? ''} · ${pt?.phase ?? ''})`;
                }}
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #CBD5E1',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              {retirementYearLabel && (
                <ReferenceLine
                  x={retirementYearLabel}
                  stroke="#B45309"
                  strokeDasharray="4 4"
                  label={{
                    value: `Age ${result.summary.lockedRetirementAge} Drawdown`,
                    position: 'insideTopLeft',
                    fill: '#92400E',
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
              )}
              <Area
                type="monotone"
                dataKey="srsPath"
                name="SRS Path (Total Wealth)"
                stroke="#0F766E"
                strokeWidth={2.5}
                fill="url(#gradSrs)"
              />
              <Line
                type="monotone"
                dataKey="directCash"
                name="Direct Cash Benchmark"
                stroke="#334155"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="srsGross"
                name="SRS Account Balance Only"
                stroke="#0EA5E9"
                strokeWidth={1.75}
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Chart 2: Tax Saved vs Paid */}
      <div role="tabpanel" aria-labelledby="tab-taxes" hidden={activeTab !== 'taxes'}>
        <p className="mb-3 text-xs text-muted">
          Nominal income tax saved each contribution year (green) compared against withdrawal tax
          and any early penalties during the 10-year drawdown window (amber/red).
        </p>
        <div className="h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={taxChartData} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} />
              <YAxis
                tickFormatter={(v: number) => formatSGD(v, true)}
                tick={{ fontSize: 11, fill: '#475569' }}
                width={74}
              />
              <Tooltip
                formatter={(value: number, name: string) => [formatSGD(value), name]}
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #CBD5E1',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar
                dataKey="taxSaved"
                name="Income Tax Saved"
                fill="#047857"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="taxPaid"
                name="Withdrawal Tax (+ Penalty)"
                fill="#D97706"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Chart 3: Return Sensitivity (0% to 60%) */}
      <div role="tabpanel" aria-labelledby="tab-sensitivity" hidden={activeTab !== 'sensitivity'}>
        <p className="mb-3 text-xs text-muted">
          Sweeps uniform accumulation return from <strong>0% to 60%/yr</strong> (holding your
          current drawdown return, fee drag, and tax-savings reinvestment choice constant) to show
          exactly where nominal exit tax overtakes nominal tax saved.
        </p>
        <div className="h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={sensitivityData} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis
                dataKey="returnPct"
                type="number"
                domain={[0, 60]}
                tickFormatter={(v: number) => `${v}%`}
                tick={{ fontSize: 12, fill: '#475569' }}
              />
              <YAxis
                tickFormatter={(v: number) => formatSGD(v, true)}
                tick={{ fontSize: 11, fill: '#475569' }}
                width={74}
              />
              <Tooltip
                formatter={(value: number, name: string) => [formatSGD(value), name]}
                labelFormatter={(label: number) => `Annual Return: ${formatPct(label, 0)}`}
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #CBD5E1',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <ReferenceLine y={0} stroke="#64748B" strokeWidth={1} />
              {nominalCrossoverReturnPct !== null && (
                <ReferenceLine
                  x={nominalCrossoverReturnPct}
                  stroke="#B45309"
                  strokeDasharray="4 4"
                  label={{
                    value: `Nominal Flip ~${formatPct(nominalCrossoverReturnPct, 1)}`,
                    position: 'insideTopRight',
                    fill: '#92400E',
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
              )}
              <Line
                type="monotone"
                dataKey="nominalTaxSaved"
                name="Nominal Tax Saved"
                stroke="#047857"
                strokeWidth={2.5}
                dot={{ r: 2.5 }}
              />
              <Line
                type="monotone"
                dataKey="nominalTaxPaid"
                name="Nominal Exit Tax Paid"
                stroke="#D97706"
                strokeWidth={2.5}
                dot={{ r: 2.5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
