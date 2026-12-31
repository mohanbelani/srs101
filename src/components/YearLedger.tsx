import { useState } from 'react';
import { formatPct, formatSGD } from '../utils/format';
import type { SimulationResult } from '../types';

interface YearLedgerProps {
  result: SimulationResult;
}

type PhaseFilter = 'all' | 'accumulation' | 'drawdown';

export function YearLedger({ result }: YearLedgerProps) {
  const [phaseFilter, setPhaseFilter] = useState<PhaseFilter>('all');

  const rows = result.ledger.filter((row) => {
    if (phaseFilter === 'all') return true;
    return row.phase === phaseFilter;
  });

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="ledger-caption" className="text-base font-bold text-ink">
            Year-by-Year Audit Ledger
          </h2>
          <p className="text-xs text-muted">
            Scroll horizontally or vertically to inspect every contribution, growth year, taxable
            50% slice, and final liquid wealth balance. <strong>Outside Cash Pool</strong> holds
            reinvested tax savings during accumulation, plus net after-tax withdrawals during
            drawdown.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
          {(
            [
              { id: 'all', label: `All (${result.ledger.length})` },
              { id: 'accumulation', label: `Accumulation (${result.accumulationRows.length})` },
              { id: 'drawdown', label: `Drawdown (${result.drawdownRows.length})` },
            ] as const
          ).map((f) => {
            const active = phaseFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setPhaseFilter(f.id)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-white text-accent-dark shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-labelledby="ledger-caption"
        className="table-wrapper"
      >
        <table className="srs-table">
          <thead>
            <tr>
              <th scope="col">Year / Age</th>
              <th scope="col">Phase</th>
              <th scope="col">Salary / Other Inc.</th>
              <th scope="col">Return (Net)</th>
              <th scope="col">Contribution</th>
              <th scope="col">Tax Saved</th>
              <th scope="col">Withdrawal</th>
              <th scope="col">Exit Tax + Pen.</th>
              <th scope="col">SRS End Bal.</th>
              <th scope="col">Outside Cash Pool</th>
              <th scope="col">SRS Path Total</th>
              <th scope="col">Direct Cash</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              if (row.phase === 'accumulation') {
                return (
                  <tr key={`acc-${row.year}`}>
                    <th scope="row">
                      {row.year}{' '}
                      <span className="ml-1 text-xs font-normal text-muted">(Age {row.age})</span>
                    </th>
                    <td>
                      <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                        Accum
                      </span>
                    </td>
                    <td>{formatSGD(row.salary)}</td>
                    <td className="font-mono text-xs">{formatPct(row.srsNetReturnPct, 1)}</td>
                    <td>{formatSGD(row.intendedContribution)}</td>
                    <td className="font-semibold text-signal-win">{formatSGD(row.taxSaved)}</td>
                    <td className="text-slate-400">—</td>
                    <td className="text-slate-400">—</td>
                    <td className="font-semibold">{formatSGD(row.srsEndBalance)}</td>
                    <td className="text-muted">{formatSGD(row.taxSavingsEndBalance)}</td>
                    <td className="font-semibold text-accent-dark">
                      {formatSGD(row.srsEndBalance + row.taxSavingsEndBalance)}
                    </td>
                    <td className="text-muted">{formatSGD(row.directCashEndBalance)}</td>
                  </tr>
                );
              }

              return (
                <tr key={`wd-${row.year}`} className="phase-drawdown">
                  <th scope="row">
                    {row.year}{' '}
                    <span className="ml-1 text-xs font-normal text-muted">(Age {row.age})</span>
                  </th>
                  <td>
                    <span className="inline-block rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-teal-900">
                      Yr {row.drawdownIndex} WD
                    </span>
                  </td>
                  <td>{formatSGD(row.otherTaxableIncome)}</td>
                  <td className="font-mono text-xs">{formatPct(row.srsNetReturnPct, 1)}</td>
                  <td className="text-slate-400">—</td>
                  <td className="text-slate-400">—</td>
                  <td className="font-semibold">{formatSGD(row.withdrawal)}</td>
                  <td className="font-semibold text-signal-warn">
                    {formatSGD(row.totalSrsCost)}
                  </td>
                  <td>{formatSGD(row.srsEndBalance)}</td>
                  <td className="text-muted">{formatSGD(row.taxSavingsPoolEndBalance)}</td>
                  <td className="font-semibold text-accent-dark">
                    {formatSGD(row.srsEndBalance + row.taxSavingsPoolEndBalance)}
                  </td>
                  <td className="text-muted">{formatSGD(row.directCashEndBalance)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
