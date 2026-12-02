import { describe, expect, it } from 'vitest';
import { buildEngineConfig } from '../../../controller/buildEngineConfig';
import { evaluateLevel } from '../../../controller/evaluateLevel';
import { Engine } from '../../../engine/engine';
import type { PlacedConditionTool, PlacedTool } from '../../../engine/tools';
import {
  LEVEL_1_4_ASSEMBLER_PROGRAM,
  LEVEL_1_4_BATTERY_TICKS,
  LEVEL_1_4_BOX_CAPACITY,
  LEVEL_1_4_WAVES,
  level1_4,
} from '../level-1-4';

/** Lampu di slot paling akhir program perakit (sesudah barang ketiga). */
const LAST_SLOT = LEVEL_1_4_ASSEMBLER_PROGRAM.length;

const LAMPU: PlacedConditionTool = {
  id: 'condition:lampu',
  kind: 'condition',
  cond: 'lampu',
  mutex: 'meja',
  waiter: { thread: 'P', index: 0 },
  signaler: { thread: 'A', slot: LAST_SLOT },
  spans: [],
};

function run(tools: PlacedTool[], seed = level1_4.tutorialSeed ?? 1) {
  const engine = new Engine();
  engine.load(buildEngineConfig(level1_4, tools), seed);
  while (!engine.isFinished) engine.step();
  return engine.getSnapshot();
}

describe('Level 1-4: Lampu Sinyal (T-091)', () => {
  it('bentuk data: 3 barang per gelombang, 3 gelombang, target 9', () => {
    expect(LAST_SLOT).toBe(12);
    expect(LEVEL_1_4_BOX_CAPACITY * LEVEL_1_4_WAVES).toBe(9);
    expect(level1_4.goal.target).toEqual({ variable: 'terkirim', value: 9 });
    expect(level1_4.threads.map((t) => t.repeat)).toEqual([3, 3]);
    expect(level1_4.threads.find((thread) => thread.id === 'P')?.label).toBe(
      'Pengemas',
    );
  });

  it('T-093 menyediakan intro, petunjuk, konsep, dan kriteria bintang yang sesuai', () => {
    const intro = level1_4.intro.map((page) => page.text).join(' ');
    const hints = level1_4.hints.join(' ');
    const explanation = `${level1_4.explanation?.pass} ${level1_4.explanation?.fail}`;

    expect(level1_4.intro).toHaveLength(3);
    expect(intro).toContain('10 tick');
    expect(hints).toContain('busy waiting');
    expect(hints.toLowerCase()).toContain('lampu sinyal');
    expect(level1_4.concepts).toContain('Condition variable');
    expect(explanation).toContain('mutex');
    expect(explanation).toContain('busy waiting');
  });

    it('tanpa alat: baterai pengepak habis, simulasi berhenti, level gagal', () => {
    const snap = run([]);
    const result = evaluateLevel(level1_4, snap);
    expect(snap.batteryDepleted).toBe('P');
    expect(snap.busyWaitTicks).toBe(LEVEL_1_4_BATTERY_TICKS);
    expect(snap.threads.every((t) => t.state === 'TERMINATED')).toBe(false);
    expect(snap.sharedVars['terkirim']).toBeLessThan(9);
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/Baterai Pengemas habis/);
    expect(result.stars).toBe(0);
  });

  it('dengan Lampu Sinyal: hemat baterai, lulus pada seed tutorial', () => {
    const snap = run([LAMPU]);
    const result = evaluateLevel(level1_4, snap);
    const totalWait = Object.values(result.metrics.waitTicksByThread).reduce(
      (a, b) => a + b,
      0,
    );
    expect(snap.threads.every((t) => t.state === 'TERMINATED')).toBe(true);
    expect(snap.sharedVars['terkirim']).toBe(9);
    expect(snap.sharedVars['barang']).toBe(0);
    expect(snap.busyWaitTicks).toBe(0);
    expect(snap.tick).toBeLessThanOrEqual(level1_4.goal.stars.fast);
    expect(totalWait).toBeLessThanOrEqual(level1_4.goal.stars.lowWait);
    expect(result.ok).toBe(true);
    expect(result.stars).toBe(3);
  });

  it('dengan Lampu Sinyal: benar dan tanpa busy waiting pada banyak seed', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const snap = run([LAMPU], seed);
      expect(snap.sharedVars['terkirim']).toBe(9);
      expect(snap.sharedVars['barang']).toBe(0);
      expect(snap.busyWaitTicks).toBe(0);
      expect(snap.threads.every((t) => t.state === 'TERMINATED')).toBe(true);
    }
  });

  it('pengepak berstatus WAITING di condition saat tidur', () => {
    const engine = new Engine();
    engine.load(buildEngineConfig(level1_4, [LAMPU]), 10);
    for (let i = 0; i < 5; i++) engine.step();
    const packer = engine.getSnapshot().threads.find((t) => t.id === 'P');
    expect(packer?.state).toBe('WAITING');
    expect(packer?.waitingOn).toBe('cond:lampu');
  });

  it('pengepak tidur lagi di tiap gelombang (3 kali bangun)', () => {
    const engine = new Engine();
    engine.load(buildEngineConfig(level1_4, [LAMPU]), 10);
    let wakes = 0;
    let sleeping = false;
    while (!engine.isFinished) {
      engine.step();
      const packer = engine.getSnapshot().threads.find((t) => t.id === 'P');
      const nowSleeping = packer?.waitingOn === 'cond:lampu';
      if (sleeping && !nowSleeping) wakes += 1;
      sleeping = nowSleeping;
    }
    expect(wakes).toBe(LEVEL_1_4_WAVES);
  });
});