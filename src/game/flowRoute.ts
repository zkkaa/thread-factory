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
 * Merencanakan perpindahan satu perakit menurut jalan di gambar: dari
 * pijakan di A ke sumbu tegak, ke pintu keluar A, lewat dua belokan, lalu
 * lurus di lajur. Tanpa `route`, robot berjalan lurus ke tujuan.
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
        ...lane.approach,
        to.point,
      ],
    };
  }

  // Dari antrean ke mesin: pindah ke sumbu lajur dulu bila berdiri di samping lajur.
  if (from.zone === 'hallQueue' && to.zone === 'hall') {
    const lane = nearestLane(route, to.point.y);
    if (lane !== undefined && Math.abs(from.point.y - lane.y) > SAME_POINT) {
      return {
        kind: 'walk',
        points: [{ x: from.point.x, y: lane.y }, to.point],
      };
    }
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

  return direct;
}