import { describe, expect, it } from 'vitest';
import { REST_FRAME, armFrame, armLabel } from '../armFrames';

describe('armFrame', () => {
  it('diam di frame istirahat bila tidak RUNNING', () => {
    for (const state of ['NEW', 'READY', 'WAITING', 'TERMINATED'] as const) {
      expect(armFrame(state, 7, 5, false)).toBe(REST_FRAME);
    }
  });

  it('diam saat kurangi animasi walau RUNNING', () => {
    expect(armFrame('RUNNING', 3, 5, true)).toBe(REST_FRAME);
  });

  it('berganti frame 1 sampai 4 tiap tick saat RUNNING', () => {
    const frames = [0, 1, 2, 3, 4, 5].map((t) => armFrame('RUNNING', t, 5, false));
    expect(frames).toEqual([1, 2, 3, 4, 1, 2]);
  });

  it('tidak keluar rentang dan aman untuk satu frame saja', () => {
    expect(armFrame('RUNNING', 99, 1, false)).toBe(REST_FRAME);
    for (let t = 0; t < 50; t += 1) {
      const frame = armFrame('RUNNING', t, 5, false);
      expect(frame).toBeGreaterThanOrEqual(1);
      expect(frame).toBeLessThan(5);
    }
  });
});

describe('armLabel', () => {
  it('menyusun nama, status, dan putaran', () => {
    expect(armLabel('Perakit', 'RUNNING', 1, 3)).toBe(
      'Perakit\nRUNNING\nPutaran 1/3',
    );
  });
});