// src/game/flowRoute.ts
import type { FlowZone } from './flowSpots';
import type { FlowRoute, Point } from './layouts/types';

/** Posisi robot pada satu saat: zona logisnya dan titik layarnya. */
export interface FlowPlace {
  zone: FlowZone;
  point: Point;
}

/**
 * Cara robot berpindah:
 * - none   : tidak berpindah;
 * - walk   : berjalan lewat titik-titik ini (titik terakhir = tujuan);
 * - respawn: tidak ada jalan menuju tujuan (kembali ke A dari papan stok),
 *            jadi robot memudar lalu muncul di tujuan.
 */
export type FlowMove =
  | { kind: 'none' }
  | { kind: 'walk'; points: Point[] }
  | { kind: 'respawn' };

const SAME_POINT = 1;

function nearestLane(route: FlowRoute, y: number) {
  let best = route.lanes[0];
  let bestGap = Infinity;
  for (const lane of route.lanes) {
    const gap = Math.abs(lane.y - y);
    if (gap < bestGap) {
      best = lane;
      bestGap = gap;
    }
  }
  return best;
}

/**
 * Proyeksi titik `p` ke garis patah: indeks segmen terdekat dan `t` (0..1) di
 * segmen itu. `t` = 1 pada segmen terakhir berarti `p` ada di ujung atau
 * melewati ujung garis.
 */
function project(
  points: readonly Point[],
  p: Point,
): { index: number; t: number } {
  let best = { index: 0, t: 0 };
  let bestDistance = Infinity;
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    if (a === undefined || b === undefined) continue;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSquared = dx * dx + dy * dy;
    const raw =
      lengthSquared === 0
        ? 0
        : ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared;
    const t = Math.min(1, Math.max(0, raw));
    const distance = Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y);
    if (distance < bestDistance) {
      best = { index: i, t };
      bestDistance = distance;
    }
  }
  return best;
}

/** Titik jalan dari awal sampai di dekat `p` (robot berhenti di `p`, tidak melewatinya). */
function approachUntil(approach: readonly Point[], p: Point): Point[] {
  if (approach.length < 2) return [...approach];
  const { index, t } = project(approach, p);
  return approach.slice(0, (t >= 1 ? index + 1 : index) + 1);
}

/** Titik jalan yang masih harus dilewati dari `p` sampai ujung jalan. */
function approachAfter(approach: readonly Point[], p: Point): Point[] {
  if (approach.length < 2) return [];
  const { index, t } = project(approach, p);
  return approach.slice(t >= 1 ? index + 2 : index + 1);
}

/**
 * Merencanakan perpindahan satu perakit menurut jalan di gambar: dari
 * pijakan di A ke sumbu tegak, ke pintu keluar A, lewat dua belokan, lalu
 * lurus di lajur. Titik antre boleh berada di belokan; robot berhenti tepat di
 * titik itu. Tanpa `route`, robot berjalan lurus ke tujuan.
 * `from` null = penempatan pertama (tanpa animasi). Fungsi murni.
 */
export function planFlowMove(
  route: FlowRoute | undefined,
  from: FlowPlace | null,
  to: FlowPlace,
): FlowMove {
  if (from === null) return { kind: 'none' };
  const gap = Math.hypot(from.point.x - to.point.x, from.point.y - to.point.y);
  if (gap < SAME_POINT) return { kind: 'none' };

  // Kembali ke A dari papan stok tidak punya jalan.
  if (from.zone === 'stock' && to.zone === 'work') return { kind: 'respawn' };

  const direct: FlowMove = { kind: 'walk', points: [to.point] };
  if (route === undefined) return direct;

  const intoHall = to.zone === 'hallQueue' || to.zone === 'hall';
  if (from.zone === 'work' && intoHall) {
    const lane = nearestLane(route, to.point.y);
    const entry = lane?.approach[0];
    if (lane === undefined || entry === undefined) return direct;
    return {
      kind: 'walk',
      points: [
        { x: route.spineX, y: from.point.y },
        { x: route.spineX, y: entry.y },
        ...approachUntil(lane.approach, to.point),
        to.point,
      ],
    };
  }

  // Dari antrean ke mesin: sisa belokan dulu (bila antre di belokan), lalu
  // pindah ke sumbu lajur mesin bila perlu.
  if (from.zone === 'hallQueue' && to.zone === 'hall') {
    const own = nearestLane(route, from.point.y);
    const lane = nearestLane(route, to.point.y);
    const rest = own === undefined ? [] : approachAfter(own.approach, from.point);
    const points: Point[] = [...rest];
    const last = rest[rest.length - 1] ?? from.point;
    if (lane !== undefined && Math.abs(last.y - lane.y) > SAME_POINT) {
      points.push({ x: last.x, y: lane.y });
    }
    points.push(to.point);
    return { kind: 'walk', points };
  }

  // Dari mesin ke papan stok: lanjut di lajur, belok, gabung, lewat gerbang.
  const toStock = to.zone === 'stockQueue' || to.zone === 'stock';
  if (from.zone === 'hall' && toStock) {
    const lane = nearestLane(route, from.point.y);
    const leave = lane?.leave;
    const { merge, gate } = route;
    if (lane === undefined || leave === undefined || merge === undefined) {
      return direct;
    }
    const through = to.zone === 'stock' && gate !== undefined ? [gate] : [];
    return {
      kind: 'walk',
      points: [
        { x: from.point.x, y: lane.y },
        ...leave,
        merge,
        ...through,
        to.point,
      ],
    };
  }

  // Dari antrean mutex ke area kritis: lewat gerbang.
  if (from.zone === 'stockQueue' && to.zone === 'stock' && route.gate) {
    return { kind: 'walk', points: [route.gate, to.point] };
  }

  // Dari papan stok ke zona selesai: turun ke jalan, lewat kotak sinyal, ke E.
  if (from.zone === 'stock' && to.zone === 'done' && route.exit !== undefined) {
    const roadY = route.exit[0]?.y ?? 350;
    return {
      kind: 'walk',
      points: [{ x: from.point.x, y: roadY }, ...route.exit],
    };
  }

  return direct;
}