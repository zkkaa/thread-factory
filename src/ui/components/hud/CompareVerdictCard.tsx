import type { VerdictLines, VerdictTone } from '../../compareVerdict';

interface CompareVerdictCardProps {
  lines: VerdictLines;
}

const TONE_CLASS: Record<VerdictTone, string> = {
  pending: 'border-navy-500 bg-navy-800 text-ink-300',
  good: 'border-emerald-400 bg-emerald-900/30 text-ink-100',
  mixed: 'border-sun-400 bg-navy-800 text-ink-100',
  bad: 'border-red-400 bg-red-900/30 text-ink-100',
};

/**
 * Kartu vonis di atas panel. Selalu ada (teks "Jalankan..." sebelum selesai)
 * agar tata letak tidak melompat saat hasil muncul.
 */
export function CompareVerdictCard({ lines }: CompareVerdictCardProps) {
  return (
    <section
      aria-label="Vonis perbandingan"
      role="status"
      aria-live="polite"
      className={`flex min-h-20 items-start gap-3 rounded-xl border p-3 ${TONE_CLASS[lines.tone]}`}
    >
      <span className="shrink-0 rounded border border-current px-2 py-0.5 text-sm font-bold">
        <span aria-hidden="true">{lines.icon}</span> {lines.badge}
      </span>
      <div className="space-y-1">
        <p className="text-base font-semibold">{lines.headline}</p>
        {lines.detail !== null && (
          <p className="text-sm text-ink-300">{lines.detail}</p>
        )}
      </div>
    </section>
  );
}
