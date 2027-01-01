import { useState } from 'react';
import { Linkedin, ShieldAlert, User } from 'lucide-react';

const CREATOR_INFO = {
  tagline: 'Built to help Singaporeans stress-test SRS with real math instead of guesswork.',
  linkedinUrl: 'https://www.linkedin.com/in/mohanbelani/',
  avatarPath:
    'https://media.licdn.com/dms/image/v2/D5603AQFqkGHCzMn_oQ/profile-displayphoto-scale_400_400/B56ZzYhy0RIoAg-/0/1773159264331?e=1800489600&v=beta&t=KRXVfvTgJiE7qvHCy5wRAzmumB8HH7qbNRPF-Xzm46o',
};

interface DisclaimerFooterProps {
  showMethodology?: boolean;
}

export function DisclaimerFooter({ showMethodology = false }: DisclaimerFooterProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  return (
    <footer
      aria-label="Creator info, methodology, and legal disclaimer"
      className="mt-8 space-y-4"
    >
      {/* Creator Attribution / Visibility Card */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-medium text-ink">{CREATOR_INFO.tagline}</p>

        <a
          href={CREATOR_INFO.linkedinUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2.5 rounded-full bg-[#0A66C2] py-1.5 pl-1.5 pr-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#004182]"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/20 ring-1 ring-white/40">
            {!avatarFailed ? (
              <img
                src={CREATOR_INFO.avatarPath}
                alt="Mohan Belani"
                onError={() => setAvatarFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <User className="h-4 w-4 text-white" aria-hidden="true" />
            )}
          </span>
          <Linkedin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Connect on LinkedIn</span>
        </a>
      </div>

      {/* Methodology & Legal Disclaimer */}
      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 text-xs leading-relaxed text-muted shadow-sm">
        {showMethodology && (
          <p className="mb-3 border-b border-slate-100 pb-3">
            <strong className="text-ink">Methodology:</strong> Modeled exclusively for Singapore
            Citizens and Permanent Residents using YA 2024+ IRAS progressive resident tax rates, the
            S$15,300 annual SRS contribution cap, and the S$80,000 overall personal income tax
            relief cap. Contributions occur at the start of each accumulation year; withdrawals
            occur at the end of each drawdown year (with remaining balance continuing to compound).
            All figures are in nominal SGD and exclude ad-hoc government personal income tax
            rebates.
          </p>
        )}

        <div className="flex items-start gap-2.5">
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
            aria-hidden="true"
          />
          <div className="space-y-2">
            <p>
              <strong className="text-ink">Privacy &amp; Local Browser Storage:</strong> This tool
              does not collect, transmit, or routinely save any of your inputs in any external
              database or server. All calculations run strictly in your browser. Any inputs you
              enter are stored only in your device&apos;s local browser storage (
              <code className="font-mono text-[11px]">localStorage</code>) so they remain intact
              when you refresh the page—you can clear them anytime using the{' '}
              <strong className="text-ink">Reset</strong> button or by clearing your browser data.
              Anonymous, cookieless page-view counts are measured via Vercel Web Analytics (no
              financial inputs are ever sent).
            </p>
            <p>
              <strong className="text-ink">
                Disclaimer — Educational Purposes Only, Not Financial Advice:
              </strong>{' '}
              This tool is created and provided solely for general educational, illustrative, and
              informational purposes. Nothing generated or displayed by this tool constitutes
              financial, investment, tax, or legal advice, nor should it be relied upon as a basis
              for making any financial, investment, or tax decision.
            </p>
            <p>
              <strong className="text-ink">No Regulated Financial Advisory (MAS / FAA):</strong> The
              creator of this tool is not a licensed or exempt financial adviser regulated by the
              Monetary Authority of Singapore (MAS) under the Financial Advisers Act 2001 (FAA). No
              output, projection, or comparison constitutes a recommendation, offer, or solicitation
              to contribute to SRS or to buy, sell, or hold any investment or capital markets
              product. This tool relies on simplified assumptions and user-supplied inputs and does
              not take into account your individual investment objectives, financial situation, risk
              tolerance, or particular needs. Always consult a qualified, MAS-licensed financial
              adviser or certified tax professional before acting on any information here.
            </p>
            <p>
              <strong className="text-ink">
                No Warranty, Limitation of Liability &amp; Indemnity:
              </strong>{' '}
              This tool is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without
              warranties of any kind, express or implied, regarding its accuracy, completeness,
              reliability, timeliness, or suitability for any purpose. Actual investment returns are
              not guaranteed, and Singapore tax laws, contribution caps, reliefs, and statutory
              retirement ages may change over time. To the fullest extent permitted by Singapore
              law, the creator disclaims all liability for any direct, indirect, incidental,
              special, consequential, or financial loss, tax liability, or damage arising out of or
              in connection with your access to, use of, or reliance on this tool or any errors or
              omissions therein. By using this tool, you agree to indemnify and hold harmless the
              creator from and against any claims, losses, liabilities, damages, costs, or expenses
              arising from your use of the tool or any decisions made based on its output.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
