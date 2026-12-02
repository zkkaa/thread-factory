import { describe, expect, it } from 'vitest';
import { planFlowMove } from '../flowRoute';
import type { FlowRoute } from '../layouts/types';

const route: FlowRoute = {
  spineX: 458,
  lanes: [
    { y: 311, approach: [{ x: 466, y: 233 }, { x: 544, y: 311 }] },
    { y: 389, approach: [{ x: 466, y: 467 }, { x: 544, y: 389 }] },
  ],
};

const stockRoute: FlowRoute = {
  ...route,
  lanes: [
    { ...route.lanes[0], leave: [{ x: 680, y: 311 }, { x: 735, y: 350 }] },
    { ...route.lanes[1], leave: [{ x: 680, y: 389 }, { x: 735, y: 350 }] },
  ],
  merge: { x: 760, y: 350 },
  gate: { x: 820, y: 350 },
};

describe('planFlowMove (Level 1-5)', () => {
    it('selesai: turun ke jalan, lewat kotak sinyal, lalu ke zona E', () => {
    const exitRoute: FlowRoute = {
      ...route,
      exit: [
        { x: 1015, y: 350 },
        { x: 1150, y: 350 },
      ],
    };
    const move = planFlowMove(
      exitRoute,
      { zone: 'stock', point: { x: 926, y: 245 } },
      { zone: 'done', point: { x: 1165, y: 245 } },
    );
    expect(move).toEqual({
      kind: 'walk',
      points: [
        { x: 926, y: 350 },
        { x: 1015, y: 350 },
        { x: 1150, y: 350 },
      ],
    });
  });
  it('penempatan pertama dan titik sama tidak berpindah', () => {
    const place = { zone: 'work' as const, point: { x: 380, y: 245 } };
    expect(planFlowMove(route, null, place).kind).toBe('none');
    expect(planFlowMove(route, place, place).kind).toBe('none');
  });

  it('dari A ke antrean lewat sumbu, belokan, lalu tujuan', () => {
    const move = planFlowMove(
      route,
      { zone: 'work', point: { x: 380, y: 245 } },
      { zone: 'hallQueue', point: { x: 605, y: 311 } },
    );
    expect(move.kind).toBe('walk');
    if (move.kind !== 'walk') return;
    expect(move.points[0]).toEqual({ x: 458, y: 245 });
    expect(move.points[1]).toEqual({ x: 458, y: 233 });
    expect(move.points[move.points.length - 1]).toEqual({ x: 605, y: 311 });
  });

  it('memilih lajur terdekat dengan tujuan', () => {
    const move = planFlowMove(
      route,
      { zone: 'work', point: { x: 380, y: 455 } },
      { zone: 'hallQueue', point: { x: 605, y: 389 } },
    );
    if (move.kind !== 'walk') throw new Error('harus walk');
    expect(move.points).toContainEqual({ x: 466, y: 467 });
  });

  it('dari mesin menuju papan stok melewati lajur, titik gabung, dan gerbang', () => {
    const move = planFlowMove(
      stockRoute,
      { zone: 'hall', point: { x: 605, y: 311 } },
      { zone: 'stock', point: { x: 900, y: 390 } },
    );
    expect(move).toEqual({
      kind: 'walk',
      points: [
        { x: 605, y: 311 },
        { x: 680, y: 311 },
        { x: 735, y: 350 },
        { x: 760, y: 350 },
        { x: 820, y: 350 },
        { x: 900, y: 390 },
      ],
    });
  });

  it('dari antrean mutex menuju area kritis melewati gerbang', () => {
    const move = planFlowMove(
      stockRoute,
      { zone: 'stockQueue', point: { x: 790, y: 390 } },
      { zone: 'stock', point: { x: 900, y: 390 } },
    );
    expect(move).toEqual({
      kind: 'walk',
      points: [{ x: 820, y: 350 }, { x: 900, y: 390 }],
    });
  });

  it('kembali ke A dari papan stok adalah respawn', () => {
    const move = planFlowMove(
      route,
      { zone: 'stock', point: { x: 920, y: 245 } },
      { zone: 'work', point: { x: 380, y: 245 } },
    );
    expect(move.kind).toBe('respawn');
  });

  it('tanpa rute robot berjalan lurus', () => {
    const move = planFlowMove(
      undefined,
      { zone: 'work', point: { x: 380, y: 245 } },
      { zone: 'hallQueue', point: { x: 605, y: 311 } },
    );
    expect(move).toEqual({ kind: 'walk', points: [{ x: 605, y: 311 }] });
  });
});