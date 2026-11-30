/**
 * Logika murni toolbox Lampu Sinyal: program yang berulang (mis. 3 gelombang
 * x 4 instruksi) cukup ditampilkan satu siklus. Slot yang dipilih pemain
 * berlaku di semua pengulangan dan dipetakan ke slot nyata di siklus terakhir.
 */

/** Panjang pola terkecil yang membentuk seluruh program; seluruh panjang bila tidak berulang. */
export function cyclePeriod(ops: readonly string[]): number {
  const n = ops.length;
  for (let p = 1; p <= n; p += 1) {
    if (n % p !== 0) continue;
    if (ops.every((op, i) => op === ops[i % p])) return p;
  }
  return n;
}

export interface VisibleSlots {
  /** Panjang satu siklus. */
  period: number;
  /** Jumlah instruksi sebelum siklus terakhir (sama dengan pergeseran slot). */
  offset: number;
  /** Instruksi satu siklus yang ditampilkan. */
  ops: string[];
}

export function visibleSlots(ops: readonly string[]): VisibleSlots {
  const period = cyclePeriod(ops);
  return { period, offset: ops.length - period, ops: ops.slice(0, period) };
}

/** Slot tampilan (0..period) menjadi slot nyata di program penuh. */
export function toRealSlot(visible: number, offset: number): number {
  return visible + offset;
}

/** Slot nyata menjadi slot tampilan; slot di siklus lebih awal ditampilkan sebagai 0. */
export function toVisibleSlot(
  real: number,
  offset: number,
  period: number,
): number {
  return Math.min(period, Math.max(0, real - offset));
}