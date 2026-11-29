import { describe, expect, it } from 'vitest';
import type { PlacedConditionTool } from '../../engine/tools';
import {
  LEVEL_1_4_ASSEMBLER_PROGRAM,
  level1_4,
} from '../../levels/module1/level-1-4';
import { SimulationController } from '../SimulationController';

/** Lampu di slot paling akhir program perakit (sesudah barang ketiga). */
const LAMPU: PlacedConditionTool = {
  id: 'condition:lampu',
  kind: 'condition',
  cond: 'lampu',
  mutex: 'meja',
  waiter: { thread: 'P', index: 0 },
  signaler: { thread: 'A', slot: LEVEL_1_4_ASSEMBLER_PROGRAM.length },
  spans: [],
};

function makeController(): SimulationController {
  const controller = new SimulationController();
  controller.loadLevel(level1_4);
  return controller;
}

function runToEnd(controller: SimulationController): void {
  let guard = 0;
  while (controller.getState().runState !== 'finished') {
    if (controller.getState().error !== null) throw new Error('error engine');
    if (guard++ > 5000) throw new Error('simulasi tidak selesai');
    controller.step();
  }
}

describe('placeTool dengan alat condition (T-091)', () => {
  it('memasang alat: tercatat di state dan program berubah', () => {
    const controller = makeController();
    controller.placeTool(LAMPU);
    expect(controller.getState().tools).toHaveLength(1);
    expect(controller.getState().tools[0]?.id).toBe('condition:lampu');
  });

  it('melepas alat mengosongkan daftar alat', () => {
    const controller = makeController();
    controller.placeTool(LAMPU);
    controller.removeTool(LAMPU.id);
    expect(controller.getState().tools).toHaveLength(0);
  });

  it('menolak slot pemberi sinyal di luar program', () => {
    const controller = makeController();
    const outside = LEVEL_1_4_ASSEMBLER_PROGRAM.length + 1;
    expect(() =>
      controller.placeTool({
        ...LAMPU,
        signaler: { thread: 'A', slot: outside },
      }),
    ).toThrow();
    expect(controller.getState().tools).toHaveLength(0);
  });

  it('menolak penunggu yang bukan SPIN_UNTIL', () => {
    const controller = makeController();
    expect(() =>
      controller.placeTool({ ...LAMPU, waiter: { thread: 'P', index: 1 } }),
    ).toThrow(/SPIN_UNTIL/);
  });

  it('alat terkunci setelah simulasi dimulai', () => {
    const controller = makeController();
    controller.step();
    expect(() => controller.placeTool(LAMPU)).toThrow(/terkunci/);
  });

  it('simulasi penuh lewat controller: lulus dengan 3 bintang pada seed tutorial', () => {
    const controller = makeController();
    controller.placeTool(LAMPU);
    runToEnd(controller);
    const { result } = controller.getState();
    expect(result?.ok).toBe(true);
    expect(result?.stars).toBe(3);
  });

  it('tanpa alat: simulasi selesai tetapi gagal', () => {
    const controller = makeController();
    runToEnd(controller);
    const { result } = controller.getState();
    expect(result?.ok).toBe(false);
    expect(result?.stars).toBe(0);
  });
});