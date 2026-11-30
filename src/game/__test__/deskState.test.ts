import { describe, expect, it } from 'vitest';
import { buildEngineConfig } from '../../controller/buildEngineConfig';
import { Engine } from '../../engine/engine';
import type { PlacedConditionTool, PlacedTool } from '../../engine/tools';
import {
  LEVEL_1_4_ASSEMBLER_PROGRAM,
  LEVEL_1_4_BOX_CAPACITY,
  level1_4,
} from '../../levels/module1/level-1-4';
import { deriveDeskState, sawSignal } from '../deskState';

const LAMPU: PlacedConditionTool = {
  id: 'condition:lampu',
  kind: 'condition',
  cond: 'lampu',
  mutex: 'meja',
  waiter: { thread: 'P', index: 0 },
  signaler: { thread: 'A', slot: LEVEL_1_4_ASSEMBLER_PROGRAM.length },
  spans: [],
};

/** Menjalankan level sebanyak `ticks` tick, atau sampai selesai bila 'end'. */
function runTo(tools: PlacedTool[], ticks: number | 'end') {
  const engine = new Engine();
  engine.load(buildEngineConfig(level1_4, tools), 10);
  if (ticks === 'end') {
    while (!engine.isFinished) engine.step();
  } else {
    for (let i = 0; i < ticks; i++) engine.step();
  }
  return engine.getSnapshot();
}

function derive(snapshot: ReturnType<typeof runTo>, signaled = false) {
  return deriveDeskState(
    snapshot,
    'P',
    'barang',
    LEVEL_1_4_BOX_CAPACITY,
    signaled,
  );
}

describe('deriveDeskState (T-092)', () => {
    it('barang yang minus di engine tampil minimal 0', () => {
    const snap = runTo([], 0);
    const negative = {
      ...snap,
      sharedVars: { ...snap.sharedVars, barang: -2 },
    };
    expect(derive(negative).items).toBe(0);
  });
  it('awal: meja kosong, lampu merah, pengepak bersiap', () => {
    const state = derive(runTo([], 0));
    expect(state.items).toBe(0);
    expect(state.target).toBe(LEVEL_1_4_BOX_CAPACITY);
    expect(state.lampGreen).toBe(false);
    expect(state.lampLabel).toMatch(/belum ada sinyal/);
    expect(state.packerMode).toBe('preparing');
    expect(state.battery).toBe(1);
  });

  it('tanpa alat sampai selesai: pengepak mati kehabisan baterai', () => {
    const state = deriveDeskState(
      runTo([], 'end'),
      'P',
      'barang',
      LEVEL_1_4_BOX_CAPACITY,
      false,
      undefined,
      level1_4.batteryTicks,
    );
    expect(state.packerMode).toBe('dead');
    expect(state.lampGreen).toBe(false);
    expect(state.lampLabel).toMatch(/belum ada sinyal/);
    expect(state.battery).toBe(0);
  });

  it('dengan Lampu Sinyal: pengepak tidur dan baterai tetap penuh', () => {
    const state = derive(runTo([LAMPU], 5));
    expect(state.packerMode).toBe('sleeping');
    expect(state.battery).toBe(1);
  });

    it('tanpa alat sampai selesai: pengepak mati kehabisan baterai', () => {
    const state = deriveDeskState(
      runTo([], 'end'),
      'P',
      'barang',
      LEVEL_1_4_BOX_CAPACITY,
      false,
      undefined,
      level1_4.batteryTicks,
    );
    expect(state.packerMode).toBe('dead');
    expect(state.lampGreen).toBe(false);
    expect(state.lampLabel).toMatch(/belum ada sinyal/);
    expect(state.battery).toBe(0);
  });

  it('dengan Lampu Sinyal sampai selesai: lampu hijau, baterai penuh', () => {
    const state = derive(runTo([LAMPU], 'end'), true);
    expect(state.packerMode).toBe('done');
    expect(state.items).toBe(0);
    expect(state.lampGreen).toBe(true);
    expect(state.lampLabel).toMatch(/HIJAU/);
    expect(state.battery).toBe(1);
  });

  it('melempar error bila pengepak tidak ada', () => {
    expect(() =>
      deriveDeskState(runTo([], 0), 'X', 'barang', 3, false),
    ).toThrow(/tidak ada/);
  });
});

describe('sawSignal', () => {
  it('true hanya bila ada COND_SIGNAL di event', () => {
    expect(sawSignal([])).toBe(false);
    expect(
      sawSignal([{ type: 'INSTRUCTION', tick: 1, thread: 'A', index: 0, op: 'WORK' }]),
    ).toBe(false);
    expect(
      sawSignal([
        { type: 'INSTRUCTION', tick: 1, thread: 'A', index: 5, op: 'COND_SIGNAL' },
      ]),
    ).toBe(true);
  });
});