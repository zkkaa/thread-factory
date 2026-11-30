import { describe, expect, it } from 'vitest';
import { Engine } from '../engine';
import type { EngineConfig } from '../types';

function config(batteryTicks?: number): EngineConfig {
  return {
    threads: [
      {
        id: 'P',
        label: 'Pengepak',
        program: [
          { op: 'SPIN_UNTIL', variable: 'x', atLeast: 1 },
          { op: 'WORK', ticks: 1 },
        ],
      },
    ],
    sharedVars: { x: 0 },
    mutexes: [],
    semaphores: {},
    conditions: [],
    scheduler: { kind: 'random', cores: 1 },
    maxTicks: 100,
    ...(batteryTicks === undefined ? {} : { batteryTicks }),
  };
}

function runToEnd(engine: Engine) {
  while (!engine.isFinished) engine.step();
  return engine.getSnapshot();
}

describe('baterai habis (batteryTicks)', () => {
  it('berhenti tepat saat busy waiting mencapai batas', () => {
    const engine = new Engine();
    engine.load(config(5), 1);
    const snap = runToEnd(engine);
    expect(snap.batteryDepleted).toBe('P');
    expect(snap.busyWaitTicks).toBe(5);
    expect(snap.tick).toBe(5);
    expect(snap.threads[0]?.state).not.toBe('TERMINATED');
  });

  it('tanpa batteryTicks: berjalan sampai maxTicks dan tidak ada yang habis', () => {
    const engine = new Engine();
    engine.load(config(), 1);
    const snap = runToEnd(engine);
    expect(snap.tick).toBe(100);
    expect(snap.batteryDepleted ?? null).toBeNull();
  });

  it('reset membersihkan status baterai habis', () => {
    const engine = new Engine();
    engine.load(config(5), 1);
    runToEnd(engine);
    engine.reset();
    expect(engine.isFinished).toBe(false);
    expect(engine.getSnapshot().batteryDepleted ?? null).toBeNull();
  });

  it('menolak batteryTicks yang bukan bilangan bulat positif', () => {
    const engine = new Engine();
    expect(() => engine.load(config(0), 1)).toThrow(/batteryTicks/);
  });
});