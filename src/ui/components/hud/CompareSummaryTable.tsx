import type { CompareSummary } from '../../../controller/compareMetrics';
import {
  describeBetter,
  formatNumber,
  resultBetter,
  verdictText,
} from '../../comparePanel';
import { splitRows } from '../../compareRows';
import { CompareBarChart } from './CompareBarChart';

interface CompareSummaryTableProps {
  summary: CompareSummary | null;
  /** Menentukan metrik inti per level; tanpa ini hanya tick dan waktu tunggu. */
  levelId?: string;
}

type Row = CompareSummary['rows'][number];

function TableHead() {
  return (
    <thead>
      <tr className="border-b border-navy-500 text-ink-300">
        <th scope="col" className="py-1 pr-2">
          Metrik
        </th>
        <th scope="col" className="py-1 pr-2">
          A
        </th>
        <th scope="col" className="py-1 pr-2">
          B
        </th>
        <th scope="col" className="py-1">
          Lebih baik
        </th>
      </tr>
    </thead>
  );
}

function MetricRow({ row, summary }: { row: Row; summary: CompareSummary }) {
  return (
    <tr className="border-b border-navy-700">
      <th scope="row" className="py-1 pr-2 font-normal">
        {row.label}
      </th>
      <td className="py-1 pr-2">{formatNumber(row.a)}</td>
      <td className="py-1 pr-2">{formatNumber(row.b)}</td>
      <td
        data-better={row.better}
        className={`py-1 ${
          row.better === 'sama' || row.better === 'tidak-dinilai'
            ? 'text-ink-300'
            : 'font-bold text-sun-400'
        }`}
      >
        {describeBetter(row.better, summary.okA, summary.okB)}
      </td>
    </tr>
  );
}

/**
 * Tabel dan grafik batang perbandingan A dan B. Metrik inti dan yang berbeda
 * tampil di atas; sisanya dilipat di "Metrik lainnya". Pemenang ditulis dengan
 * teks, bukan hanya warna.
 */
export function CompareSummaryTable({
  summary,
  levelId,
}: CompareSummaryTableProps) {
  if (summary === null) {
    return (
      <section
        aria-label="Perbandingan metrik"
        className="rounded-lg border border-navy-500 bg-navy-800 p-3 text-sm text-ink-300"
      >
        Level belum dimuat.
      </section>
    );
  }

  const { main, other } = splitRows(summary.rows, levelId, summary.complete);

  return (
    <section
      aria-label="Perbandingan metrik"
      className="space-y-2 rounded-lg border border-navy-500 bg-navy-800 p-3"
    >
      <table className="w-full text-left text-sm">
        <TableHead />
        <tbody>
          <tr className="border-b border-navy-700">
            <th scope="row" className="py-1 pr-2 font-normal">
              Hasil
            </th>
            <td className="py-1 pr-2">{verdictText(summary.okA)}</td>
            <td className="py-1 pr-2">{verdictText(summary.okB)}</td>
            <td className="py-1 text-ink-300">
              {resultBetter(summary.okA, summary.okB)}
            </td>
          </tr>
          {main.map((row) => (
            <MetricRow key={row.key} row={row} summary={summary} />
          ))}
        </tbody>
      </table>

      {other.length > 0 && (
        <details className="rounded-lg border border-navy-700 p-2">
          <summary className="cursor-pointer text-sm font-semibold text-ink-100">
            Metrik lainnya ({other.length})
          </summary>
          <p className="mt-1 text-xs text-ink-300">
            {summary.complete
              ? 'Nilai A dan B sama pada metrik ini.'
              : 'Angka masih sementara sampai kedua sisi selesai.'}
          </p>
          <table className="mt-1 w-full text-left text-sm">
            <TableHead />
            <tbody>
              {other.map((row) => (
                <MetricRow key={row.key} row={row} summary={summary} />
              ))}
            </tbody>
          </table>
        </details>
      )}

      <CompareBarChart summary={{ ...summary, rows: main }} />
    </section>
  );
}
