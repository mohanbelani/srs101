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
    <section className="rounded-[2px] border border-rule-strong bg-surface p-6">
      {/* Editorial Tab Bar */}
      <div className="mb-5 flex flex-col gap-3 border-b border-rule sm:flex-row sm:items-end sm:justify-between">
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
                className={`relative whitespace-nowrap px-4 pb-3 pt-1 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] transition ${
                  selected ? 'text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                {tab.label}
                {selected && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 border-b-[3px] border-brass"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Chart 1: Wealth Trajectory */}
      <div role="tabpanel" aria-labelledby="tab-wealth" hidden={activeTab !== 'wealth'}>
        <p className="mb-4 text-xs text-muted">
          Compares total wealth of the <strong className="text-ink">SRS Path</strong> (SRS balance +
          reinvested tax savings + net withdrawals) against{' '}
          <strong className="text-ink">Direct Cash Investing</strong> (same gross cash outlay,
          zero withdrawal tax).
        </p>
        <div className="h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={wealthChartData} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
              <defs>
                <linearGradient id="gradSrs" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#196A5E" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#196A5E" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="2 4" stroke="#D5CEC0" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#576765', fontFamily: 'IBM Plex Mono' }}
                stroke="#B8B09E"
              />
              <YAxis
                tickFormatter={(v: number) => formatSGD(v, true)}
                tick={{ fontSize: 11, fill: '#576765', fontFamily: 'IBM Plex Mono' }}
                stroke="#B8B09E"
                width={76}
              />
              <Tooltip
                formatter={(value: number, name: string) => [formatSGD(value), name]}
                labelFormatter={(label: string) => {
                  const pt = wealthChartData.find((d) => d.label === label);
                  return `${label} (Age ${pt?.age ?? ''} · ${pt?.phase ?? ''})`;
                }}
                contentStyle={{
                  borderRadius: '2px',
                  border: '1px solid #B8B09E',
                  backgroundColor: '#FDFBF7',
                  fontFamily: 'IBM Plex Mono',
                  fontSize: '12px',
                  color: '#10201F',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'DM Sans' }} />
              {retirementYearLabel && (
                <ReferenceLine
                  x={retirementYearLabel}
                  stroke="#A6781E"
                  strokeDasharray="4 4"
                  label={{
                    value: `Age ${result.summary.lockedRetirementAge} Drawdown`,
                    position: 'insideTopLeft',
                    fill: '#7C5710',
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
              )}
              <Area
                type="monotone"
                dataKey="srsPath"
                name="SRS Path (Total Wealth)"
                stroke="#196A5E"
                strokeWidth={2.5}
                fill="url(#gradSrs)"
              />
              <Line
                type="monotone"
                dataKey="directCash"
                name="Direct Cash Benchmark"
                stroke="#10201F"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="srsGross"
                name="SRS Account Balance Only"
                stroke="#A6781E"
                strokeWidth={1.75}
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Chart 2: Tax Saved vs Paid */}
      <div role="tabpanel" aria-labelledby="tab-taxes" hidden={activeTab !== 'taxes'}>
        <p className="mb-4 text-xs text-muted">
          Nominal income tax saved each contribution year (verdigris) compared against withdrawal
          tax and any early penalties during the 10-year drawdown window (brass).
        </p>
        <div className="h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={taxChartData} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="2 4" stroke="#D5CEC0" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#576765', fontFamily: 'IBM Plex Mono' }}
                stroke="#B8B09E"
              />
              <YAxis
                tickFormatter={(v: number) => formatSGD(v, true)}
                tick={{ fontSize: 11, fill: '#576765', fontFamily: 'IBM Plex Mono' }}
                stroke="#B8B09E"
                width={76}
              />
              <Tooltip
                formatter={(value: number, name: string) => [formatSGD(value), name]}
                contentStyle={{
                  borderRadius: '2px',
                  border: '1px solid #B8B09E',
                  backgroundColor: '#FDFBF7',
                  fontFamily: 'IBM Plex Mono',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'DM Sans' }} />
              <Bar
                dataKey="taxSaved"
                name="Income Tax Saved"
                fill="#196A5E"
                radius={[1, 1, 0, 0]}
              />
              <Bar
                dataKey="taxPaid"
                name="Withdrawal Tax (+ Penalty)"
                fill="#A6781E"
                radius={[1, 1, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Chart 3: Return Sensitivity (0% to 60%) */}
      <div role="tabpanel" aria-labelledby="tab-sensitivity" hidden={activeTab !== 'sensitivity'}>
        <p className="mb-4 text-xs text-muted">
          Sweeps uniform accumulation return from <strong className="text-ink">0% to 60%/yr</strong>{' '}
          (holding your current drawdown return, fee drag, and tax-savings reinvestment choice
          constant) to show exactly where nominal exit tax overtakes nominal tax saved.
        </p>
        <div className="h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={sensitivityData} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="2 4" stroke="#D5CEC0" />
              <XAxis
                dataKey="returnPct"
                type="number"
                domain={[0, 60]}
                tickFormatter={(v: number) => `${v}%`}
                tick={{ fontSize: 11, fill: '#576765', fontFamily: 'IBM Plex Mono' }}
                stroke="#B8B09E"
              />
              <YAxis
                tickFormatter={(v: number) => formatSGD(v, true)}
                tick={{ fontSize: 11, fill: '#576765', fontFamily: 'IBM Plex Mono' }}
                stroke="#B8B09E"
                width={76}
              />
              <Tooltip
                formatter={(value: number, name: string) => [formatSGD(value), name]}
                labelFormatter={(label: number) => `Annual Return: ${formatPct(label, 0)}`}
                contentStyle={{
                  borderRadius: '2px',
                  border: '1px solid #B8B09E',
                  backgroundColor: '#FDFBF7',
                  fontFamily: 'IBM Plex Mono',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'DM Sans' }} />
              <ReferenceLine y={0} stroke="#576765" strokeWidth={1} />
              {nominalCrossoverReturnPct !== null && (
                <ReferenceLine
                  x={nominalCrossoverReturnPct}
                  stroke="#9E2A2B"
                  strokeDasharray="4 4"
                  label={{
                    value: `Nominal Flip ~${formatPct(nominalCrossoverReturnPct, 1)}`,
                    position: 'insideTopRight',
                    fill: '#9E2A2B',
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
              )}
              <Line
                type="monotone"
                dataKey="nominalTaxSaved"
                name="Nominal Tax Saved"
                stroke="#196A5E"
                strokeWidth={2.5}
                dot={{ r: 2.5 }}
              />
              <Line
                type="monotone"
                dataKey="nominalTaxPaid"
                name="Nominal Exit Tax Paid"
                stroke="#A6781E"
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
