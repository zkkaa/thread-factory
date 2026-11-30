import { describe, expect, it } from 'vitest';
import type { Verdict } from '../../controller/compareMetrics';
import { verdictLines } from '../compareVerdict';

const base: Verdict = {
  kind: 'pending',
  winner: null,
  loser: null,
  reason: null,
  tickDelta: null,
  waitDelta: null,
  loserLostUpdates: 0,
  loserFinished: true,
  faster: null,
  tickGap: 0,
  waitGap: 0,
};

const make = (over: Partial<Verdict>): Verdict => ({ ...base, ...over });

describe('verdictLines', () => {
  it('pending: pesan tetap supaya tata letak tidak melompat', () => {
    const lines = verdictLines(base);
    expect(lines.badge).toBe('MENUNGGU');
    expect(lines.headline).toBe('Jalankan sampai kedua sisi selesai.');
    expect(lines.detail).toBeNull();
  });

  it('null (level belum dimuat) diperlakukan sebagai menunggu', () => {
    expect(verdictLines(null)).toEqual(verdictLines(base));
  });

  it('satu benar satu salah: menyebut kehilangan dan harga pengaman', () => {
    const lines = verdictLines(
      make({
        kind: 'winner',
        winner: 'B',
        loser: 'A',
        reason: 'benar',
        tickDelta: 20,
        waitDelta: 23,
        loserLostUpdates: 2,
      }),
    );
    expect(lines.headline).toBe('B benar, A salah.');
    expect(lines.detail).toBe(
      'A kehilangan 2 pembaruan stok. Harga pengaman B: 20 tick lebih lambat dan robot menunggu 23 tick lebih lama.',
    );
    expect(lines.badge).toBe('BENAR');
  });

  it('harga hanya disebut bila positif', () => {
    const lines = verdictLines(
      make({
        kind: 'winner',
        winner: 'B',
        loser: 'A',
        reason: 'benar',
        tickDelta: 0,
        waitDelta: 5,
        loserLostUpdates: 1,
      }),
    );
    expect(lines.detail).toBe(
      'A kehilangan 1 pembaruan stok. Harga pengaman B: robot menunggu 5 tick lebih lama.',
    );
  });

  it('pemenang tidak lebih lambat bila tidak ada harga positif', () => {
    const lines = verdictLines(
      make({
        kind: 'winner',
        winner: 'A',
        loser: 'B',
        reason: 'benar',
        tickDelta: -3,
        waitDelta: 0,
        loserLostUpdates: 2,
      }),
    );
    expect(lines.detail).toBe(
      'B kehilangan 2 pembaruan stok. A tidak lebih lambat.',
    );
  });

  it('yang kalah tidak selesai: tanpa perbandingan tick', () => {
    const lines = verdictLines(
      make({
        kind: 'winner',
        winner: 'B',
        loser: 'A',
        reason: 'benar',
        loserFinished: false,
      }),
    );
    expect(lines.detail).toBe('A tidak selesai.');
  });

  it('keduanya benar, satu efisien', () => {
    const lines = verdictLines(
      make({
        kind: 'winner',
        winner: 'A',
        loser: 'B',
        reason: 'efisien',
        tickDelta: -9,
        waitDelta: -14,
      }),
    );
    expect(lines.badge).toBe('EFISIEN');
    expect(lines.headline).toBe('Keduanya benar, A lebih efisien.');
    expect(lines.detail).toBe(
      'A lebih cepat 9 tick dan robot menunggu 14 tick lebih sedikit.',
    );
  });

  it('timbal balik: tanpa pemenang paksa', () => {
    const lines = verdictLines(
      make({ kind: 'tradeoff', faster: 'A', tickGap: 9, waitGap: 14 }),
    );
    expect(lines.badge).toBe('TIMBAL BALIK');
    expect(lines.headline).toBe('Keduanya benar, tetapi ada timbal balik.');
    expect(lines.detail).toBe(
      'A lebih cepat 9 tick, tetapi robot di A menunggu 14 tick lebih lama.',
    );
  });

  it('sama dan keduanya salah', () => {
    expect(verdictLines(make({ kind: 'tie' })).badge).toBe('SAMA');
    const both = verdictLines(make({ kind: 'bothFail' }));
    expect(both.badge).toBe('KEDUANYA SALAH');
    expect(both.tone).toBe('bad');
  });

  it('badge selalu punya ikon (warna bukan satu-satunya penanda)', () => {
    const kinds = ['pending', 'tie', 'bothFail', 'tradeoff'] as const;
    for (const kind of kinds) {
      expect(verdictLines(make({ kind })).icon).not.toBe('');
    }
  });
});
