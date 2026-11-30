import type { Instruction } from '../../engine/types';
import type { LevelDefinition } from '../../levels/types';
import { DESK_ART, scaledSignalBox } from '../assetManifest';
import { ARENA, DOCK_ZONE, HALL, HUD_SAFE, ROAD } from '../theme';
import type { Point, Rect, DeskLayout } from './types';

type SpinUntil = Extract<Instruction, { op: 'SPIN_UNTIL' }>;

const rectInArena = (rect: Rect): boolean =>
  rect.x >= 0 &&
  rect.y >= 0 &&
  rect.x + rect.width <= ARENA.width &&
  rect.y + rect.height <= ARENA.height;

const inRect = (p: Point, rect: Rect): boolean =>
  p.x >= rect.x &&
  p.x <= rect.x + rect.width &&
  p.y >= rect.y &&
  p.y <= rect.y + rect.height;

const rectInSafe = (rect: Rect): boolean =>
  rect.x >= HUD_SAFE.x &&
  rect.y >= HUD_SAFE.y &&
  rect.x + rect.width <= HUD_SAFE.x + HUD_SAFE.width &&
  rect.y + rect.height <= HUD_SAFE.y + HUD_SAFE.height;

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

/**
 * Kapasitas kotak sinyal: jumlah barang yang ditunggu pengepak (SPIN_UNTIL
 * pertama). Bila pengepak tidak punya SPIN_UNTIL, dipakai target level.
 */
function boxCapacity(layout: DeskLayout, level: LevelDefinition): number {
  const packer = level.threads.find((t) => t.id === layout.packerId);
  const spin = packer?.program.find(
    (ins): ins is SpinUntil => ins.op === 'SPIN_UNTIL',
  );
  return spin?.atLeast ?? level.goal.target.value;
}

/** Memeriksa layout meja terhadap level. Mengembalikan daftar masalah (kosong = sah). */
export function validateDeskLayout(
  layout: DeskLayout,
  level: LevelDefinition,
): string[] {
  const errors: string[] = [];

  if (layout.id !== level.layoutId) {
    errors.push(`id layout "${layout.id}" != layoutId "${level.layoutId}"`);
  }

  const ids = new Set(level.threads.map((thread) => thread.id));
  if (!ids.has(layout.assemblerId)) {
    errors.push(`perakit "${layout.assemblerId}" tidak ada di level`);
  }
  if (!ids.has(layout.packerId)) {
    errors.push(`pengepak "${layout.packerId}" tidak ada di level`);
  }
  if (layout.assemblerId === layout.packerId) {
    errors.push('perakit dan pengepak tidak boleh thread yang sama');
  }
  if (
    !Object.prototype.hasOwnProperty.call(
      level.sharedVars,
      level.goal.target.variable,
    )
  ) {
    errors.push(`variabel target "${level.goal.target.variable}" tidak ada`);
  }

  const zones: [string, Rect][] = [
    ['perakit', layout.workZone],
    ['meja', layout.table],
    ['pengepak', layout.packZone],
  ];
  for (const [name, rect] of zones) {
    if (!rectInArena(rect)) errors.push(`zona ${name} di luar ARENA`);
    if (!rectInSafe(rect)) errors.push(`zona ${name} di luar area aman HUD`);
  }
  for (let i = 0; i < zones.length; i += 1) {
    for (let j = i + 1; j < zones.length; j += 1) {
      const a = zones[i];
      const b = zones[j];
      if (a === undefined || b === undefined) continue;
      if (overlaps(a[1], b[1])) {
        errors.push(`zona ${a[0]} dan zona ${b[0]} bertumpuk`);
      }
    }
  }

  if (!inRect(layout.assemblerSpot, layout.workZone)) {
    errors.push('titik perakit di luar zonanya');
  }
  if (!inRect(layout.packerSpot, layout.packZone)) {
    errors.push('titik pengepak di luar zonanya');
  }
  if (!inRect(layout.battery, layout.packZone)) {
    errors.push('meter baterai di luar zona pengepak');
  }
  if (!inRect(layout.lamp, HUD_SAFE)) {
    errors.push('lampu sinyal di luar area aman HUD');
  }

  const gap = Math.hypot(
    layout.assemblerSpot.x - layout.packerSpot.x,
    layout.assemblerSpot.y - layout.packerSpot.y,
  );
  if (gap < HALL.minSpotGap) {
    errors.push(`titik robot terlalu rapat (minimal ${HALL.minSpotGap} px)`);
  }

  const art = layout.art;
  if (art !== undefined) {
    const target = level.goal.target.value;
    const capacity = boxCapacity(layout, level);

    if (art.boxSlots.length !== capacity) {
      errors.push(`slot peti kotak ${art.boxSlots.length}, target ${capacity}`);
    }
    if (art.storageSlots.length !== target) {
      errors.push(
        `slot peti penyimpanan ${art.storageSlots.length}, target ${target}`,
      );
    }

    const boxSize = scaledSignalBox(art.signalBoxScale ?? 1);
    const signalRect: Rect = {
      x: art.signalBox.x,
      y: art.signalBox.y,
      width: boxSize.width,
      height: boxSize.height,
    };
    for (const slot of art.boxSlots) {
      if (!inRect(slot, signalRect)) {
        errors.push('slot peti kotak di luar kotak sinyal');
      }
    }
    for (let i = 1; i < art.boxSlots.length; i += 1) {
      const previous = art.boxSlots[i - 1];
      const slot = art.boxSlots[i];
      if (
        previous !== undefined &&
        slot !== undefined &&
        slot.y >= previous.y
      ) {
        errors.push('slot peti kotak harus berurut dari bawah ke atas');
      }
    }

    const storageRect: Rect = {
      x: art.storage.x,
      y: art.storage.y,
      width: DESK_ART.storage.width,
      height: DESK_ART.storage.height,
    };
    for (const slot of art.storageSlots) {
      if (!inRect(slot, storageRect)) {
        errors.push('slot peti penyimpanan di luar rak penyimpanan');
      }
    }
    for (let i = 1; i < art.storageSlots.length; i += 1) {
      const previous = art.storageSlots[i - 1];
      const slot = art.storageSlots[i];
      if (
        previous !== undefined &&
        slot !== undefined &&
        slot.x <= previous.x
      ) {
        errors.push('slot peti penyimpanan harus berurut dari kiri ke kanan');
      }
    }

    const pictures: [string, Rect][] = [
      [
        'perakit',
        {
          x: art.assembler.x,
          y: art.assembler.y,
          width: DESK_ART.assembler.frameWidth,
          height: DESK_ART.assembler.frameHeight,
        },
      ],
      [
        'pengepak',
        {
          x: art.packer.x,
          y: art.packer.y,
          width: DESK_ART.packer.frameWidth,
          height: DESK_ART.packer.frameHeight,
        },
      ],
      ['kotak sinyal', signalRect],
      ['penyimpanan', storageRect],
    ];
    for (const [name, rect] of pictures) {
      if (!rectInSafe(rect)) {
        errors.push(`gambar ${name} di luar area aman HUD`);
      }
    }

    if (overlaps(signalRect, DOCK_ZONE)) {
      errors.push('gambar kotak sinyal menyentuh dok toolbox');
    }

    const packerRect: Rect = {
      x: art.packer.x,
      y: art.packer.y,
      width: DESK_ART.packer.frameWidth,
      height: DESK_ART.packer.frameHeight,
    };
    if (overlaps(signalRect, packerRect)) {
      errors.push('gambar kotak sinyal dan gambar pengepak bertumpuk');
    }

    const assemblerX = art.assembler.x;
    const storageX = art.storage.x;
    const conveyorEnd = art.conveyor.x + art.conveyor.width;
    if (art.conveyor.x > assemblerX || conveyorEnd < storageX) {
      errors.push('sabuk harus membentang dari perakit sampai penyimpanan');
    }
        if (art.tunnel !== undefined) {
      const tunnelRect: Rect = {
        x: art.tunnel.x,
        y: art.tunnel.y,
        width: DESK_ART.tunnel.width,
        height: DESK_ART.tunnel.height,
      };
      if (!rectInArena(tunnelRect)) {
        errors.push('gambar terowongan di luar ARENA');
      }
      if (tunnelRect.x < art.conveyor.x) {
        errors.push('terowongan harus berada di ujung kiri sabuk');
      }
      if (tunnelRect.x !== 0) {
        errors.push('terowongan harus menempel di tepi kiri arena');
      }
    }
    if (
      art.conveyor.height !== ROAD.width ||
      art.conveyor.width % ROAD.unit !== 0
    ) {
      errors.push(
        `sabuk harus setinggi ${ROAD.width} px dan selebar kelipatan ${ROAD.unit} px`,
      );
    }

    const lampOnSignal =
      layout.lamp.x >= signalRect.x &&
      layout.lamp.x <= signalRect.x + signalRect.width &&
      layout.lamp.y < signalRect.y;
    if (!lampOnSignal) {
      errors.push('lampu sinyal harus berada di atas kotak sinyal');
    }
  }

  return errors;
}