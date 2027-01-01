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
    <section className="rounded-[2px] border border-rule-strong bg-surface p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
            Full Audit Schedule
          </p>
          <h2 id="ledger-caption" className="mt-0.5 font-serif text-xl font-medium text-ink">
            Year-by-Year Ledger
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Scroll horizontally or vertically to inspect every contribution, growth year, taxable
            50% slice, and final balance. <strong className="text-ink">Outside Cash Pool</strong>{' '}
            holds reinvested tax savings during accumulation, plus net after-tax withdrawals during
            drawdown.
          </p>
        </div>

        <div className="inline-flex rounded-[2px] border border-rule-strong bg-surface-muted p-0.5">
          {(
            [
              { id: 'all', label: `All (${result.ledger.length})` },
              { id: 'accumulation', label: `Accum (${result.accumulationRows.length})` },
              { id: 'drawdown', label: `Drawdown (${result.drawdownRows.length})` },
            ] as const
          ).map((f) => {
            const active = phaseFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setPhaseFilter(f.id)}
                className={`rounded-[2px] px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wide transition ${
                  active
                    ? 'bg-ink text-canvas'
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
                      <span className="ml-1 font-sans text-xs font-normal text-muted">
                        (Age {row.age})
                      </span>
                    </th>
                    <td>
                      <span className="inline-block rounded-[2px] border border-rule bg-surface-muted px-1.5 py-0.5 font-sans text-[10px] font-semibold uppercase tracking-wider text-ink-soft">
                        Accum
                      </span>
                    </td>
                    <td>{formatSGD(row.salary)}</td>
                    <td className="text-xs">{formatPct(row.srsNetReturnPct, 1)}</td>
                    <td>{formatSGD(row.intendedContribution)}</td>
                    <td className="font-semibold text-signal-win">{formatSGD(row.taxSaved)}</td>
                    <td className="text-rule-strong">—</td>
                    <td className="text-rule-strong">—</td>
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
                    <span className="ml-1 font-sans text-xs font-normal text-muted">
                      (Age {row.age})
                    </span>
                  </th>
                  <td>
                    <span className="inline-block rounded-[2px] border border-accent/35 bg-accent-light px-1.5 py-0.5 font-sans text-[10px] font-semibold uppercase tracking-wider text-accent-dark">
                      Yr {row.drawdownIndex} WD
                    </span>
                  </td>
                  <td>{formatSGD(row.otherTaxableIncome)}</td>
                  <td className="text-xs">{formatPct(row.srsNetReturnPct, 1)}</td>
                  <td className="text-rule-strong">—</td>
                  <td className="text-rule-strong">—</td>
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
