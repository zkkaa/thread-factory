import type { Verdict } from '../controller/compareMetrics';

export type VerdictTone = 'pending' | 'good' | 'mixed' | 'bad';

export interface VerdictLines {
  tone: VerdictTone;
  /** Ikon dan badge selalu ada; warna hanya pelengkap. */
  icon: string;
  badge: string;
  headline: string;
  detail: string | null;
}

const join = (parts: string[]): string | null =>
  parts.length === 0 ? null : parts.join(' ');

/** Satu lulus, satu gagal: yang benar menang, lalu sebutkan harga pengamannya. */
function correctnessLines(v: Verdict, w: string, l: string): VerdictLines {
  const sentences: string[] = [];
  if (!v.loserFinished) {
    sentences.push(`${l} tidak selesai.`);
  } else if (v.loserLostUpdates > 0) {
    sentences.push(`${l} kehilangan ${v.loserLostUpdates} pembaruan stok.`);
  }

  // Harga hanya dibahas bila yang kalah selesai (tick keduanya sebanding).
  if (v.loserFinished) {
    const price: string[] = [];
    if (v.tickDelta !== null && v.tickDelta > 0) {
      price.push(`${v.tickDelta} tick lebih lambat`);
    }
    if (v.waitDelta !== null && v.waitDelta > 0) {
      price.push(`robot menunggu ${v.waitDelta} tick lebih lama`);
    }
    sentences.push(
      price.length > 0
        ? `Harga pengaman ${w}: ${price.join(' dan ')}.`
        : `${w} tidak lebih lambat.`,
    );
  }

  return {
    tone: 'good',
    icon: '✓',
    badge: 'BENAR',
    headline: `${w} benar, ${l} salah.`,
    detail: join(sentences),
  };
}

/** Keduanya lulus dan searah: pemenang lebih efisien. */
function efficiencyLines(v: Verdict, w: string): VerdictLines {
  const tickPart =
    v.tickDelta !== null && v.tickDelta < 0
      ? `${w} lebih cepat ${-v.tickDelta} tick`
      : null;
  const waitPart =
    v.waitDelta !== null && v.waitDelta < 0
      ? `robot menunggu ${-v.waitDelta} tick lebih sedikit`
      : null;

  let detail: string | null = null;
  if (tickPart !== null && waitPart !== null) {
    detail = `${tickPart} dan ${waitPart}.`;
  } else if (tickPart !== null) {
    detail = `${tickPart}.`;
  } else if (waitPart !== null) {
    detail = `Pada ${w}, ${waitPart}.`;
  }

  return {
    tone: 'good',
    icon: '✓',
    badge: 'EFISIEN',
    headline: `Keduanya benar, ${w} lebih efisien.`,
    detail,
  };
}

/**
 * Mengubah vonis (hasil logika murni di compareMetrics) menjadi teks kartu.
 * Tidak menghitung apa pun sendiri: hanya merangkai kalimat.
 */
const PENDING_LINES: VerdictLines = {
  tone: 'pending',
  icon: '…',
  badge: 'MENUNGGU',
  headline: 'Jalankan sampai kedua sisi selesai.',
  detail: null,
};

export function verdictLines(v: Verdict | null): VerdictLines {
  // null: level belum dimuat, tampilkan kartu menunggu agar tata letak tetap.
  if (v === null) return PENDING_LINES;
  switch (v.kind) {
    case 'pending':
      return PENDING_LINES;
    case 'winner': {
      if (v.winner === null || v.loser === null) {
        return verdictLines({ ...v, kind: 'pending' });
      }
      return v.reason === 'benar'
        ? correctnessLines(v, v.winner, v.loser)
        : efficiencyLines(v, v.winner);
    }
    case 'tradeoff': {
      const f = v.faster;
      return {
        tone: 'mixed',
        icon: '⇄',
        badge: 'TIMBAL BALIK',
        headline: 'Keduanya benar, tetapi ada timbal balik.',
        detail:
          f === null
            ? null
            : `${f} lebih cepat ${v.tickGap} tick, tetapi robot di ${f} menunggu ${v.waitGap} tick lebih lama.`,
      };
    }
    case 'tie':
      return {
        tone: 'mixed',
        icon: '=',
        badge: 'SAMA',
        headline: 'Keduanya benar dan hasilnya sama.',
        detail: null,
      };
    case 'bothFail':
      return {
        tone: 'bad',
        icon: '✗',
        badge: 'KEDUANYA SALAH',
        headline: 'A dan B sama-sama salah.',
        detail:
          'Belum ada yang bisa dibandingkan. Coba pasang pengaman yang tepat.',
      };
  }
}
