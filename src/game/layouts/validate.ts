import type { LevelDefinition } from '../../levels/types';
import { roadRectErrors } from '../roadGeometry';
import { ARENA, ROAD } from '../theme';
import type { ArenaLayout, Point, TrackLayout, TripleLayout } from './types';
import { validateHallLayout } from './validateHall';
import { validateDeskLayout } from './validateDesk';
import { validateCombinedLayout } from './validateCombined';
import { validateBeltLayout } from './validateBelt';
import { validateTableLayout } from './validateTable';
import { validateBoardLayout } from './validateBoard';
import { validateLineLayout } from './validateLine';
import { validateFlowLayout } from './validateFlow';
import { validateLaneHallLayout } from './validateLaneHall';

const inArena = (p: Point): boolean =>
  p.x >= 0 && p.x <= ARENA.width && p.y >= 0 && p.y <= ARENA.height;

const strictlyAscending = (values: readonly number[]): boolean =>
  values.every((v, i) => i === 0 || v > (values[i - 1] ?? 0));

/** Memeriksa jalur, checkpoint, slot, dan papan terhadap level. */
function validateTrackLayout(
  layout: TrackLayout,
  level: LevelDefinition,
): string[] {
  const errors: string[] = [];
  const lengths = level.threads.map((t) => t.program.length);
  const n = lengths[0] ?? 0;

  if (layout.id !== level.layoutId) {
    errors.push(`id layout "${layout.id}" != layoutId "${level.layoutId}"`);
  }
  if (lengths.some((len) => len !== n)) {
    errors.push('robot di satu loop harus berprogram sama panjang');
  }
  if (layout.checkpoints.length !== n) {
    errors.push(`checkpoint ${layout.checkpoints.length}, program ${n}`);
  }
  if (layout.slots.length !== n + 1) {
    errors.push(`slot ${layout.slots.length}, seharusnya ${n + 1}`);
  }
  if (layout.laneOffsets.length !== level.threads.length) {
    errors.push('laneOffsets harus satu per robot');
  }
  if (!strictlyAscending(layout.checkpoints)) {
    errors.push('fraksi checkpoint harus menaik');
  }
  if (!strictlyAscending(layout.slots)) {
    errors.push('fraksi slot harus menaik');
  }
  const fractions = [...layout.checkpoints, ...layout.slots];
  if (fractions.some((f) => f < 0 || f > 1)) {
    errors.push('fraksi harus di antara 0 dan 1');
  }
  layout.slots.forEach((slot, k) => {
    const cp = layout.checkpoints[k];
    const prev = layout.checkpoints[k - 1];
    if (cp !== undefined && slot >= cp) {
      errors.push(`slot ${k} harus sebelum checkpoint ${k}`);
    }
    if (prev !== undefined && slot <= prev) {
      errors.push(`slot ${k} harus sesudah checkpoint ${k - 1}`);
    }
  });
  errors.push(...roadRectErrors(layout.road));
  const road = layout.road;
  if (
    !inArena({ x: road.left, y: road.top }) ||
    !inArena({ x: road.left + road.width, y: road.top + road.height })
  ) {
    errors.push('jalan di luar ARENA');
  }
  const { x, y, width, height } = layout.board;
  if (!inArena({ x, y }) || !inArena({ x: x + width, y: y + height })) {
    errors.push('papan di luar ARENA');
  }
  const hole = {
    left: road.left + ROAD.width,
    top: road.top + ROAD.width,
    right: road.left + road.width - ROAD.width,
    bottom: road.top + road.height - ROAD.width,
  };
  if (
    x < hole.left ||
    y < hole.top ||
    x + width > hole.right ||
    y + height > hole.bottom
  ) {
    errors.push('papan harus berada di lubang tengah jalan');
  }
  if (layout.boardLinks.some((l) => l.checkpoint >= n || l.checkpoint < 0)) {
    errors.push('boardLinks menunjuk checkpoint yang tidak ada');
  }
  return errors;
}

/** Memeriksa layout terhadap level. Mengembalikan daftar masalah (kosong = sah). */
export function validateLayout(
  layout: ArenaLayout,
  level: LevelDefinition,
): string[] {
  if (layout.kind === 'hall') return validateHallLayout(layout, level);
  if (layout.kind === 'desk') return validateDeskLayout(layout, level);
  if (layout.kind === 'belt') return validateBeltLayout(layout, level);
  if (layout.kind === 'flow') return validateFlowLayout(layout, level);
  if (layout.kind === 'table') return validateTableLayout(layout, level);
  if (layout.kind === 'board') return validateBoardLayout(layout, level);
  if (layout.kind === 'triple') return validateTripleLayout(layout, level);
  if (layout.kind === 'line') return validateLineLayout(layout, level);
  if (layout.kind === 'laneHall') return validateLaneHallLayout(layout, level);
  const errors = validateTrackLayout(layout, level);
  if (layout.kind === 'combined') {
    errors.push(...validateCombinedLayout(layout, level));
  }
  return errors;
}

function componentLevel(
  level: LevelDefinition,
  layoutId: string,
  threadIds: readonly string[],
): LevelDefinition {
  const ids = new Set(threadIds);
  return {
    ...level,
    layoutId,
    threads: level.threads.filter((thread) => ids.has(thread.id)),
  };
}

function validateTripleLayout(
  layout: TripleLayout,
  level: LevelDefinition,
): string[] {
  const errors: string[] = [];
  if (layout.id !== level.layoutId) {
    errors.push(`id layout "${layout.id}" != layoutId "${level.layoutId}"`);
  }

  const beltThreadIds = [
    ...layout.belt.producerIds,
    ...layout.belt.consumerIds,
  ];
  const boardThreadIds = [...layout.board.readerIds, ...layout.board.writerIds];
  const tableThreadIds = layout.table.seatIds;
  const allThreadIds = [...beltThreadIds, ...boardThreadIds, ...tableThreadIds];

  if (new Set(allThreadIds).size !== allThreadIds.length) {
    errors.push('id thread ganda di layout triple');
  }
  if (
    [...allThreadIds].sort().join('|') !==
    level.threads
      .map((thread) => thread.id)
      .sort()
      .join('|')
  ) {
    errors.push(
      'layout triple harus mencakup semua thread level tepat satu kali',
    );
  }

  const tripleLeftSafe = {
    x: 250,
    y: 80,
    width: 1010,
    height: 500,
  };
  const prefixed = (label: string, componentErrors: string[]): string[] =>
    componentErrors.map((error) => `${label}: ${error}`);
  return [
    ...errors,
    ...prefixed(
      'ban',
      validateBeltLayout(
        layout.belt,
        componentLevel(level, layout.belt.id, beltThreadIds),
        tripleLeftSafe,
      ),
    ),
    ...prefixed(
      'papan',
      validateBoardLayout(
        layout.board,
        componentLevel(level, layout.board.id, boardThreadIds),
      ),
    ),
    ...prefixed(
      'meja',
      validateTableLayout(
        layout.table,
        componentLevel(level, layout.table.id, tableThreadIds),
        tripleLeftSafe,
      ),
    ),
  ];
}
