import { describe, expect, it } from 'vitest';
import type { CompareSummary } from '../../controller/compareMetrics';
import { coreKeys, splitRows } from '../compareRows';

type Row = CompareSummary['rows'][number];

const row = (key: string, a: number, b: number): Row =>
  ({ key, label: key, a, b, better: 'sama' }) as Row;

const rows: Row[] = [
  row('ticks', 40, 60),
  row('throughput', 1, 1),
  row('wait', 0, 23),
  row('longestWait', 0, 4),
  row('violations', 0, 0),
  row('busyWait', 0, 0),
  row('lostUpdates', 0, 0),
  row('fairness', 1, 1),
];

const keys = (list: Row[]): string[] => list.map((r) => r.key);

describe('coreKeys', () => {
  it('level 1-1 dan 1-2: pembaruan hilang inti', () => {
    expect(coreKeys('1-1')).toEqual(['ticks', 'wait', 'lostUpdates']);
    expect(coreKeys('1-2')).toEqual(['ticks', 'wait', 'lostUpdates']);
  });

  it('level lain: pelanggaran inti', () => {
    expect(coreKeys('2-1')).toEqual(['ticks', 'wait', 'violations']);
  });

  it('tanpa levelId hanya tick dan waktu tunggu', () => {
    expect(coreKeys(undefined)).toEqual(['ticks', 'wait']);
  });
});

describe('splitRows', () => {
  it('selesai: inti selalu tampil (walau 0 lawan 0) dan yang berbeda ikut naik', () => {
    const { main, other } = splitRows(rows, '1-1', true);
    expect(keys(main)).toEqual(['ticks', 'wait', 'longestWait', 'lostUpdates']);
    expect(keys(other)).toEqual([
      'throughput',
      'violations',
      'busyWait',
      'fairness',
    ]);
  });

  it('belum selesai: hanya metrik inti di tabel utama', () => {
    const { main, other } = splitRows(rows, '1-1', false);
    expect(keys(main)).toEqual(['ticks', 'wait', 'lostUpdates']);
    expect(other).toHaveLength(5);
  });

  it('semua baris terbagi tepat satu kali dan urutan asli terjaga', () => {
    const { main, other } = splitRows(rows, '2-1', true);
    expect(main.length + other.length).toBe(rows.length);
    const merged = [...main, ...other].map((r) => r.key).sort();
    expect(merged).toEqual(rows.map((r) => r.key).sort());
    const order = keys(main).map((k) => rows.findIndex((r) => r.key === k));
    expect(order).toEqual([...order].sort((x, y) => x - y));
  });

  it('level lain: pelanggaran tampil walau sama, pembaruan hilang dilipat', () => {
    const { main, other } = splitRows(rows, '2-1', true);
    expect(keys(main)).toContain('violations');
    expect(keys(other)).toContain('lostUpdates');
  });

  it('daftar kosong menghasilkan dua daftar kosong', () => {
    expect(splitRows([], '1-1', true)).toEqual({ main: [], other: [] });
  });
});
