import type { CompareSummary } from '../controller/compareMetrics';

type Row = CompareSummary['rows'][number];

export interface RowGroups {
  /** Tampil di tabel dan grafik utama. */
  main: Row[];
  /** Masuk ke "Metrik lainnya" yang dilipat. */
  other: Row[];
}

/** Level yang konsep intinya pembaruan hilang (race condition di papan stok). */
const LOST_UPDATE_LEVELS: readonly string[] = ['1-1', '1-2'];

/**
 * Kunci metrik yang selalu tampil di tabel utama. Total tick dan waktu tunggu
 * selalu inti (harga pengaman). Pembaruan hilang inti di level 1-1 dan 1-2;
 * di level lain yang inti adalah pelanggaran (bentrok, overflow, dan sejenisnya).
 * Tanpa levelId hanya dua metrik pertama.
 */
export function coreKeys(levelId?: string): readonly string[] {
  const base = ['ticks', 'wait'];
  if (levelId === undefined) return base;
  return LOST_UPDATE_LEVELS.includes(levelId)
    ? [...base, 'lostUpdates']
    : [...base, 'violations'];
}

/**
 * Memilah baris metrik. Metrik inti selalu di tabel utama. Metrik lain masuk
 * ke tabel utama hanya bila A dan B berbeda, dan hanya setelah kedua sisi
 * selesai (angka sementara tidak boleh membuat baris berpindah-pindah).
 * Urutan asli dipertahankan.
 */
export function splitRows(
  rows: readonly Row[],
  levelId: string | undefined,
  complete: boolean,
): RowGroups {
  const core = coreKeys(levelId);
  const main: Row[] = [];
  const other: Row[] = [];
  for (const row of rows) {
    const isMain = core.includes(row.key) || (complete && row.a !== row.b);
    (isMain ? main : other).push(row);
  }
  return { main, other };
}
