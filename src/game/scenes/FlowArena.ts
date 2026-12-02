// src/game/scenes/FlowArena.ts
import { GameObjects, type Scene } from 'phaser';
import { batteryLevel } from '../../engine/metrics';
import type { PlacedTool } from '../../engine/tools';
import type {
  SimEvent,
  Snapshot,
  ThreadDef,
  ThreadSnapshot,
} from '../../engine/types';
import type { LevelDefinition } from '../../levels/types';
import { armFrame } from '../armFrames';
import {
  CRITICAL_ART,
  DESK_ART,
  FLOW_ROBOT_ART,
  HALL_ART,
  ROAD_STRAIGHT,
  ROAD_CURVE,
  gateLampOffsets,
  robotFrameFor,
} from '../assetManifest';
import { planFlowMove } from '../flowRoute';
import {
  assignFlowSpots,
  flowRobots,
  type FlowSeats,
  type FlowZone,
} from '../flowSpots';
import type { FlowArt, FlowLayout, Point, Rect } from '../layouts/types';
import { REDUCE_MOTION_KEY } from '../registryKeys';
import { BatteryMeter } from '../views/BatteryMeter';
import { HallRobotView } from '../views/HallRobotView';
import {
  COLORS,
  DEPTH,
  DESK,
  HALL,
  HALL_LAMP,
  ROAD,
  TEXT_STYLE,
  CRITICAL_AREA,
  ZONE_CHIP,
} from '../theme';

/**
 * Robot yang selesai berjalan keluar lebih lambat dari satu tick supaya
 * gerakannya terlihat (pengali durasi tick).
 */
const EXIT_SLOWDOWN = 3;

interface RobotEntry {
  id: string;
  view: HallRobotView;
}

/** Semua tekstur yang dipakai mode bergambar sudah termuat. */
function artReady(scene: Scene, art: FlowArt | undefined): art is FlowArt {
  if (art === undefined) return false;
  return [
    HALL_ART.gate.key,
    HALL_ART.column.key,
    DESK_ART.assembler.key,
    DESK_ART.packer.key,
    DESK_ART.signalBox.key,
    DESK_ART.lampRed.key,
    DESK_ART.lampGreen.key,
    DESK_ART.storage.key,
  ].every((key) => scene.textures.exists(key));
}

/** Gambar statis mode bergambar; semuanya null di mode polos. */
interface ArtParts {
  gate: GameObjects.Image;
  lamps: GameObjects.Arc[];
  arms: GameObjects.Image[];
  packerArm: GameObjects.Image;
  lampImage: GameObjects.Image;
}

/**
 * Arena alur Level 1-5 (A kerja, B aula, C papan stok, D pengepak, E selesai),
 * dipakai LevelScene bila layout berjenis 'flow'. Posisi robot dipilih fungsi
 * murni di flowSpots.ts; kelas ini hanya menggambar. Tidak ada aturan
 * permainan di sini: bentrok, stok, dan baterai datang dari engine.
 *
 * Mode bergambar (layout.art ada dan tekstur termuat): gerbang kartu 1-3,
 * lengan perakit di tiap mesin, kotak sinyal, lengan pengepak, dan rak.
 * Mode polos tetap menjadi cadangan.
 *
 * Robot yang menunggu berdiri di jalan (titik antre dari layout). Robot yang
 * selesai dan masuk zona E langsung disembunyikan; jumlahnya ditulis di judul
 * zona E.
 */
export class FlowArena {
  private readonly objects: GameObjects.GameObject[] = [];
  private readonly robots: RobotEntry[] = [];
  private readonly packerView: HallRobotView;
  private readonly battery: BatteryMeter;
  private readonly capacity: number;
  private readonly variable: string;
  private readonly target: number;
  private readonly art: ArtParts | null;
  private seats: FlowSeats = { hall: new Map(), stock: new Map() };
  /** Zona tiap perakit pada pembaruan sebelumnya (untuk memudar saat kembali ke A). */
  private zones = new Map<string, FlowZone>();
  /** Titik tiap perakit pada pembaruan sebelumnya (asal rute jalan). */
  private points = new Map<string, Point>();
  private signaled = false;
  /** Judul teks yang dibuat zone() terakhir (untuk menyimpan judul zona E). */
  private lastTitle: GameObjects.Text | null = null;
  private doneTitle: GameObjects.Text | null = null;
  /** Chip judul zona E (null di mode polos); lebarnya mengikuti teks hitungan. */
  private doneChip: GameObjects.Rectangle | null = null;

  private readonly hallPanel: GameObjects.Rectangle;
  private readonly hallCounter: GameObjects.Text;
  private readonly hallBanner: GameObjects.Text;
  private readonly hallDoor: GameObjects.Rectangle;
  private readonly hallDoorLabel: GameObjects.Text;
  private readonly machines: GameObjects.Rectangle[] = [];
  private readonly stockCount: GameObjects.Text;
  private readonly stockInside: GameObjects.Text;
  private readonly stockDoor: GameObjects.Rectangle;
  private readonly stockDoorLabel: GameObjects.Text;
  private readonly lamp: GameObjects.Arc;
  private readonly lampLabel: GameObjects.Text;
  private readonly zzz: GameObjects.Text;
  private readonly packerStatus: GameObjects.Text;

  constructor(
    private readonly scene: Scene,
    private readonly layout: FlowLayout,
    level: LevelDefinition,
    snapshot: Readonly<Snapshot>,
    private readonly effective: readonly ThreadDef[],
    tools: readonly PlacedTool[],
  ) {
    this.capacity = level.areas?.[layout.area] ?? layout.machines.length;
    this.variable = level.goal.target.variable;
    this.target = level.goal.target.value;
    const art = artReady(scene, layout.art) ? layout.art : undefined;

    // Mode bergambar: zona hanya berupa chip judul. Mode polos: panel penuh.
    const compact = art !== undefined;
    this.zone(scene, layout.workZone, 'A · Kerja', compact);
    this.hallPanel = this.zone(scene, layout.hallZone, 'B · Aula Mesin', compact);
    this.zone(scene, layout.stockZone, 'C · Papan Stok', compact);
    this.zone(scene, layout.packZone, 'D · Pengepak', compact);
    const doneChip = this.zone(scene, layout.doneZone, 'E · Selesai', compact);
    this.doneChip = compact ? doneChip : null;
    this.doneTitle = this.lastTitle;

    // B: hitungan aula, spanduk bentrok, mesin, pintu kartu.
    const hallX = layout.hallZone.x + layout.hallZone.width / 2;
    this.hallCounter = this.text(
      scene,
      hallX,
      layout.hallZone.y + HALL.counterInset + ZONE_CHIP.counterDrop,
      HALL.counterFontSize,
      COLORS.text,
      art !== undefined,
    );
    this.hallBanner = this.text(
      scene,
      hallX,
      layout.hallZone.y + layout.hallZone.height + HALL.bannerGap,
      HALL.doorLabelFontSize,
      HALL.overloadText,
    ).setVisible(false);
    layout.machines.forEach((p, index) => {
      this.machines.push(
        this.track(
          scene.add
            .rectangle(
              p.x,
              p.y,
              HALL.machineSize,
              HALL.machineSize,
              HALL.machineIdle,
            )
            .setStrokeStyle(HALL.machineStrokeWidth, HALL.machineStroke)
            .setDepth(DEPTH.segment)
            .setVisible(art === undefined),
        ),
      );
      this.text(
        scene,
        p.x,
        p.y - HALL.machineSize / 2 - HALL.machineLabelGap,
        HALL.machineFontSize,
      )
        .setText(`Mesin ${index + 1}`)
        .setVisible(art === undefined);
    });
    this.hallDoor = this.bar(scene, layout.hallDoor).setVisible(
      art === undefined,
    );
    this.hallDoorLabel = this.text(
      scene,
      layout.hallDoor.x,
      layout.hallDoor.y - ZONE_CHIP.doorLabelLift,
      HALL.doorLabelFontSize,
      COLORS.text,
      art !== undefined,
    );

    // C: papan stok, gerbang mutex, jumlah robot di area kritis.
    const board = layout.stockBoard;
    this.track(
      scene.add
        .rectangle(
          board.x + board.width / 2,
          board.y + board.height / 2,
          board.width,
          board.height,
          DESK.tableFill,
        )
        .setStrokeStyle(DESK.tableStrokeWidth, DESK.tableStroke)
        .setDepth(DEPTH.segment),
    );
    this.stockCount = this.text(
      scene,
      board.x + board.width / 2,
      board.y + board.height / 2,
      DESK.lampLabelFontSize,
    );
    this.stockDoor = this.bar(scene, layout.stockDoor);
    this.stockDoorLabel = this.text(
      scene,
      layout.stockDoor.x - 70,
      layout.stockDoor.y - ZONE_CHIP.doorLabelLift,
      HALL.doorLabelFontSize,
      COLORS.text,
      art !== undefined,
    );
    // Sejajar dengan bingkai Area Kritis (di tengah dan tepat di bawahnya);
    // tanpa gambar, tetap di bawah zona C seperti semula.
    const crit = art?.criticalArea;
    this.stockInside =
      crit !== undefined
        ? this.text(
            scene,
            crit.x + crit.width / 2,
            crit.y + crit.height + ZONE_CHIP.criticalLabelGap,
            HALL.doorLabelFontSize,
            COLORS.text,
            true,
          )
        : this.text(
            scene,
            layout.stockZone.x + layout.stockZone.width / 2,
            layout.stockZone.y +
              layout.stockZone.height -
              HALL.zoneTitleInset -
              8,
            HALL.doorLabelFontSize,
          );

    // D: pengepak, lampu, zzz, baterai.
    const { packerSpot, lamp, battery } = layout;
    this.lamp = this.track(
      scene.add
        .circle(lamp.x, lamp.y, DESK.lampRadius, DESK.lampRed)
        .setStrokeStyle(DESK.lampStrokeWidth, DESK.lampStroke)
        .setDepth(DEPTH.gate)
        .setVisible(art === undefined),
    );
    this.lampLabel = this.text(
      scene,
      lamp.x,
      lamp.y - DESK.lampRadius - DESK.lampLabelGap,
      DESK.lampLabelFontSize,
      COLORS.text,
      art !== undefined,
    );
    this.zzz = this.text(
      scene,
      packerSpot.x + 26,
      packerSpot.y - 22,
      DESK.zzzFontSize,
      '#bfdbfe',
    )
      .setText('zzz')
      .setVisible(false);
    this.packerStatus = this.text(
      scene,
      battery.x,
      battery.y + DESK.modeGap,
      DESK.modeFontSize,
      COLORS.text,
      art !== undefined,
    );
    this.battery = new BatteryMeter(scene, battery.x, battery.y, 1);

    this.art = art === undefined ? null : this.buildArt(scene, layout, art);

    // Robot: perakit lalu pengepak, dibuat paling akhir agar di atas gambar.
    const placement = this.placement(snapshot);
    this.seats = placement.seats;
    this.zones = new Map(placement.robots.map((r) => [r.id, r.zone]));
    this.points = new Map(placement.spots);
    let assemblerIndex = 0;
    for (const thread of snapshot.threads) {
      if (thread.id === layout.packerId) continue;
      const rounds =
        level.threads.find((def) => def.id === thread.id)?.repeat ?? 1;
      const robotArt = FLOW_ROBOT_ART[thread.id];
      const view = new HallRobotView(scene, thread, {
        start:
          placement.spots.get(thread.id) ?? layout.workSpots[0] ?? packerSpot,
        spriteFrame: robotFrameFor(assemblerIndex),
        spriteKey: robotArt?.key,
        spriteSize:
          robotArt !== undefined ? { width: 32, height: 37 } : undefined,
        plateRobotSize: 30,
        totalRounds: rounds,
        compactLabel: true,
      });
      this.robots.push({ id: thread.id, view });
      assemblerIndex += 1;
    }
    const packer = snapshot.threads.find((t) => t.id === layout.packerId);
    if (packer === undefined) {
      throw new Error(`Pengepak "${layout.packerId}" tidak ada di snapshot.`);
    }
    this.packerView = new HallRobotView(scene, packer, {
      start: packerSpot,
      spriteFrame: robotFrameFor(indexOfThread(snapshot, layout.packerId)),
      totalRounds: 1,
    });
    // Lengan pengepak sudah menjadi wujud robotnya: kotak robot disembunyikan.
    if (art !== undefined) this.packerView.setBodyHidden(true);
    this.update(snapshot, tools, [], 0);
  }

  update(
    snapshot: Readonly<Snapshot>,
    tools: readonly PlacedTool[],
    events: readonly SimEvent[],
    durationMs: number,
  ): void {
    const { layout } = this;
    const reduceMotion = this.scene.registry.get(REDUCE_MOTION_KEY) === true;
    if (
      events.some((e) => e.type === 'INSTRUCTION' && e.op === 'COND_SIGNAL')
    ) {
      this.signaled = true;
    }

    // Robot perakit. Kembali dari papan stok ke A memudar, bukan berjalan jauh.
    // Robot yang selesai (zona E) berjalan keluar lalu disembunyikan.
    const placement = this.placement(snapshot);
    this.seats = placement.seats;
    const overflow = new Set<string>();
    const active = new Set<number>();
    for (const [id, seat] of placement.seats.hall) {
      if (seat >= layout.machines.length) overflow.add(id);
      else active.add(seat);
    }
    for (const { id, view } of this.robots) {
      const thread = snapshot.threads.find((t) => t.id === id);
      if (thread === undefined) continue;
      const spot = placement.spots.get(id);
      const zone = placement.robots.find((r) => r.id === id)?.zone;
      if (zone === 'done') {
        const fromZone = this.zones.get(id);
        const fromPoint = this.points.get(id);
        if (fromZone === 'stock' && spot !== undefined && fromPoint) {
          // Baru selesai: berjalan keluar lewat kotak sinyal, lalu hilang.
          const move = planFlowMove(
            this.art === null ? undefined : layout.art?.route,
            { zone: fromZone, point: fromPoint },
            { zone, point: spot },
          );
          if (move.kind === 'walk') {
            view.walk(move.points, durationMs * EXIT_SLOWDOWN, () =>
              view.setGone(true),
            );
          } else {
            view.setGone(true);
          }
        } else if (fromZone !== 'done') {
          view.setGone(true);
        }
        // fromZone sudah 'done': robot sedang atau sudah keluar, biarkan.
      } else {
        view.setGone(false);
        if (spot !== undefined && zone !== undefined) {
          const fromZone = this.zones.get(id);
          const fromPoint = this.points.get(id);
          const move = planFlowMove(
            this.art === null ? undefined : layout.art?.route,
            fromZone !== undefined && fromPoint !== undefined
              ? { zone: fromZone, point: fromPoint }
              : null,
            { zone, point: spot },
          );
          if (move.kind === 'respawn') view.respawn(spot, durationMs);
          else if (move.kind === 'walk') view.walk(move.points, durationMs);
        }
      }
      view.update(thread, overflow.has(id));
    }
    this.zones = new Map(placement.robots.map((r) => [r.id, r.zone]));
    this.points = new Map(placement.spots);

    // E: hitungan robot yang sudah selesai (robotnya sendiri disembunyikan).
    const finished = placement.robots.filter((r) => r.zone === 'done').length;
    this.doneTitle?.setText(
      `E · Selesai: ${finished} / ${placement.robots.length}`,
    );
    // Teks berubah panjang, jadi lebar chip ikut disesuaikan.
    if (this.doneChip !== null && this.doneTitle !== null) {
      this.doneChip.setSize(
        this.doneTitle.width + ZONE_CHIP.padX * 2,
        ZONE_CHIP.height,
      );
    }

    // B: aula dan pintu kartu.
    const occupancy = snapshot.areaOccupancy[layout.area] ?? 0;
    const crowded = occupancy > this.capacity;
    this.hallCounter
      .setText(`Aula: ${occupancy} / ${this.capacity}`)
      .setColor(crowded ? HALL.overloadText : COLORS.text);
    this.hallPanel
      .setStrokeStyle(
        crowded ? HALL.overloadStrokeWidth : HALL.zoneStrokeWidth,
        crowded ? HALL.overloadColor : HALL.zoneStroke,
      )
      .setFillStyle(
        crowded ? HALL.overloadColor : HALL.zoneFill,
        crowded ? HALL.overloadFillAlpha : HALL.zoneFillAlpha,
      );
    this.hallBanner
      .setText(`BENTROK! ${occupancy} robot, kapasitas ${this.capacity}`)
      .setVisible(crowded);
    this.machines.forEach((box, index) =>
      box.setFillStyle(
        active.has(index) ? HALL.machineActive : HALL.machineIdle,
      ),
    );
    // Lengan perakit bergerak hanya saat ada robot di mesinnya.
    this.art?.arms.forEach((arm, index) => {
      arm.setFrame(
        active.has(index)
          ? armFrame(
              'RUNNING',
              snapshot.tick,
              DESK_ART.assembler.frames,
              reduceMotion,
            )
          : 0,
      );
    });

    const cardGated = tools.some((tool) => tool.kind === 'semaphore');
    const cards = snapshot.semaphores.find(
      (s) => s.id === layout.tools.semaphoreId,
    )?.value;
    if (!cardGated) {
      this.hallDoor.setFillStyle(HALL.doorFree);
      this.hallDoorLabel.setText('PINTU BEBAS (tanpa kartu)');
    } else if ((cards ?? 0) > 0) {
      this.hallDoor.setFillStyle(HALL.doorOpen);
      this.hallDoorLabel.setText(`KARTU · sisa ${cards ?? 0}`);
    } else {
      this.hallDoor.setFillStyle(HALL.doorClosed);
      this.hallDoorLabel.setText('KARTU · HABIS');
    }
    if (this.art !== null) {
      // Gerbang pudar sebagai bayangan sampai Kartu Akses dipasang.
      this.art.gate.setAlpha(cardGated ? 1 : HALL_LAMP.ghostAlpha);
      const lit = Math.max(0, Math.min(cards ?? 0, this.art.lamps.length));
      this.art.lamps.forEach((lampCircle, index) => {
        lampCircle
          .setVisible(cardGated)
          .setFillStyle(index < lit ? HALL_LAMP.on : HALL_LAMP.off);
      });
    }

    // C: papan stok dan gerbang mutex.
    this.stockCount.setText(
      `${this.variable}: ${snapshot.sharedVars[this.variable] ?? 0} / ${this.target}`,
    );
    const mutexGated = tools.some((tool) => tool.kind === 'mutex');
    const mutex = snapshot.mutexes.find((m) => m.id === layout.tools.mutexId);
    if (!mutexGated) {
      this.stockDoor.setFillStyle(HALL.doorFree);
      this.stockDoorLabel.setText('BEBAS (tanpa mutex)');
    } else if (mutex?.owner != null) {
      const owner = snapshot.threads.find((t) => t.id === mutex.owner);
      this.stockDoor.setFillStyle(HALL.doorClosed);
      this.stockDoorLabel.setText(`TERKUNCI · ${owner?.label ?? mutex.owner}`);
    } else {
      this.stockDoor.setFillStyle(HALL.doorOpen);
      this.stockDoorLabel.setText('MUTEX · BEBAS');
    }
    const inside = placement.robots.filter((r) => r.zone === 'stock').length;
    this.stockInside.setText(`Di area kritis: ${inside} robot`);

    // D: pengepak, lampu, baterai.
    const packer = snapshot.threads.find((t) => t.id === layout.packerId);
    if (packer === undefined) return;
    this.packerView.update(packer, false);
    this.lamp.setFillStyle(this.signaled ? DESK.lampGreen : DESK.lampRed);
    this.art?.lampImage.setTexture(
      this.signaled ? DESK_ART.lampGreen.key : DESK_ART.lampRed.key,
    );
    this.art?.packerArm.setFrame(
      armFrame(
        packer.state,
        snapshot.tick,
        DESK_ART.packer.frames,
        reduceMotion,
      ),
    );
    this.lampLabel.setText(this.signaled ? 'LAMPU HIJAU' : 'LAMPU MERAH');
    const sleeping =
      packer.state === 'WAITING' &&
      packer.waitingOn?.startsWith('cond:') === true;
    this.zzz.setVisible(sleeping);
    this.packerStatus.setText(this.packerMode(packer, sleeping));
    this.battery.update(batteryLevel(packer.busyWaitTicks));
  }

  destroy(): void {
    for (const { view } of this.robots) view.destroy();
    this.packerView.destroy();
    this.battery.destroy();
    for (const object of this.objects) object.destroy();
    this.objects.length = 0;
  }

  /** Gambar statis dan lengan; dipanggil sebelum robot dibuat agar di bawah robot. */
  private buildArt(scene: Scene, layout: FlowLayout, art: FlowArt): ArtParts {
    const { gate } = art;
    if (art.column !== undefined) {
      this.track(
        scene.add
          .image(art.column.x, art.column.y, HALL_ART.column.key)
          .setOrigin(0, 0)
          .setScale(art.column.scale)
          .setDepth(DEPTH.segment - 0.7),
      );
    }
    // Sabuk dahulu (paling bawah), lalu gerbang, lalu lengan perakit di depan.
    if (scene.textures.exists(ROAD_STRAIGHT.key)) {
      for (const belt of art.belts) {
        this.track(
          scene.add
            .tileSprite(
              belt.x,
              belt.y,
              belt.width,
              belt.height,
              ROAD_STRAIGHT.key,
            )
            .setOrigin(0, 0)
            .setTileScale(art.roadScale)
            .setDepth(DEPTH.segment - 0.6),
        );
      }
    }
    if (art.criticalArea !== undefined) {
      const c = art.criticalArea;
      if (scene.textures.exists(CRITICAL_ART.key)) {
        // Gambar sudah memuat tulisan "AREA KRITIS".
        this.track(
          scene.add
            .image(c.x, c.y, CRITICAL_ART.key)
            .setOrigin(0, 0)
            .setDisplaySize(c.width, c.height)
            .setDepth(DEPTH.segment - 0.7),
        );
      } else {
        this.track(
          scene.add
            .rectangle(
              c.x + c.width / 2,
              c.y + c.height / 2,
              c.width,
              c.height,
              HALL_LAMP.stroke,
              CRITICAL_AREA.fillAlpha,
            )
            .setStrokeStyle(CRITICAL_AREA.strokeWidth, HALL_LAMP.stroke)
            .setDepth(DEPTH.segment - 0.7),
        );
        this.text(
          scene,
          c.x + c.width / 2,
          c.y + CRITICAL_AREA.labelInset,
          CRITICAL_AREA.labelFontSize,
          CRITICAL_AREA.labelColor,
        ).setText(CRITICAL_AREA.label);
      }
    }
    if (scene.textures.exists(ROAD_CURVE.key)) {
      const size = Math.round(ROAD.corner * art.roadScale);
      for (const piece of art.corners) {
        this.track(
          scene.add
            .image(piece.x, piece.y, ROAD_CURVE.key)
            .setOrigin(0, 0)
            .setDisplaySize(size, size)
            .setFlip(piece.corner.endsWith('l'), piece.corner.startsWith('b'))
            .setDepth(DEPTH.segment - 0.6),
        );
      }
    }
    const gateImage = this.track(
      scene.add
        .image(gate.center.x, gate.center.y, HALL_ART.gate.key)
        .setScale(gate.scale)
        .setDepth(DEPTH.segment - 0.4),
    );
    const lampCount = Math.max(1, Math.min(3, this.capacity));
    const lamps = gateLampOffsets(lampCount).map((offset) =>
      this.track(
        scene.add
          .circle(
            gate.center.x + offset.dx * gate.scale,
            gate.center.y + offset.dy * gate.scale,
            Math.max(4, Math.round(22 * gate.scale)),
            HALL_LAMP.off,
          )
          .setStrokeStyle(HALL_LAMP.strokeWidth, HALL_LAMP.stroke)
          .setDepth(DEPTH.segment - 0.3)
          .setVisible(false),
      ),
    );

    const arms = layout.machines.map((p) =>
      this.track(
        scene.add
          .image(p.x, p.y, DESK_ART.assembler.key, 0)
          .setScale(art.machineArmScale)
          .setDepth(DEPTH.segment),
      ),
    );

    this.track(
      scene.add
        .image(
          art.signalBox.center.x,
          art.signalBox.center.y,
          DESK_ART.signalBox.key,
        )
        .setScale(art.signalBox.scale)
        .setDepth(DEPTH.segment),
    );
    const packerArm = this.track(
      scene.add
        .image(
          layout.packerSpot.x,
          layout.packerSpot.y,
          DESK_ART.packer.key,
          0,
        )
        .setScale(art.packerArmScale)
        .setDepth(DEPTH.segment),
    );
    const lampImage = this.track(
      scene.add
        .image(layout.lamp.x, layout.lamp.y, DESK_ART.lampRed.key)
        .setScale(0.7)
        .setDepth(DEPTH.lock),
    );
    this.track(
      scene.add
        .image(art.storage.center.x, art.storage.center.y, DESK_ART.storage.key)
        .setScale(art.storage.scale)
        .setDepth(DEPTH.segment),
    );
    return { gate: gateImage, lamps, arms, packerArm, lampImage };
  }

  private packerMode(packer: ThreadSnapshot, sleeping: boolean): string {
    if (packer.state === 'TERMINATED') return 'Selesai';
    if (sleeping) return 'TIDUR (zzz)';
    const op = this.effective.find((d) => d.id === packer.id)?.program[
      packer.pc
    ]?.op;
    if (op === 'SPIN_UNTIL') return 'Busy waiting';
    if (packer.state === 'WAITING') return 'Tunggu kunci';
    return 'Mengepak';
  }

  private placement(snapshot: Readonly<Snapshot>) {
    const robots = flowRobots(
      this.effective,
      snapshot.threads,
      this.layout.area,
      this.layout.packerId,
    );
    const hallWaiting = snapshot.semaphores.flatMap((s) => s.queue);
    const stockWaiting = snapshot.mutexes.flatMap((m) => m.queue);
    const { spots, seats } = assignFlowSpots(
      this.layout,
      robots,
      hallWaiting,
      stockWaiting,
      this.seats,
    );
    return { robots, spots, seats };
  }

  /**
   * Zona: panel penuh (mode polos) atau, bila `compact`, chip kecil selebar
   * judulnya saja. Mengembalikan panelnya (dipakai sorotan bentrok di zona B).
   */
  private zone(
    scene: Scene,
    rect: Rect,
    title: string,
    compact = false,
  ): GameObjects.Rectangle {
    const centerX = rect.x + rect.width / 2;
    const titleY = rect.y + HALL.zoneTitleInset + 6;
    this.lastTitle = this.text(
      scene,
      centerX,
      titleY,
      HALL.titleFontSize,
    ).setText(title);

    const panel = compact
      ? scene.add.rectangle(
          centerX,
          titleY,
          this.lastTitle.width + ZONE_CHIP.padX * 2,
          ZONE_CHIP.height,
          HALL.zoneFill,
          ZONE_CHIP.fillAlpha,
        )
      : scene.add.rectangle(
          centerX,
          rect.y + rect.height / 2,
          rect.width,
          rect.height,
          HALL.zoneFill,
          HALL.zoneFillAlpha,
        );
    return this.track(
      panel
        .setStrokeStyle(HALL.zoneStrokeWidth, HALL.zoneStroke)
        .setDepth(DEPTH.track),
    );
  }

  private bar(scene: Scene, at: Point): GameObjects.Rectangle {
    return this.track(
      scene.add
        .rectangle(
          at.x,
          at.y,
          HALL.doorThickness,
          HALL.doorLength,
          HALL.doorFree,
        )
        .setDepth(DEPTH.gate),
    );
  }

  private text(
    scene: Scene,
    x: number,
    y: number,
    fontSize: string,
    color: string = COLORS.text,
    chip = false,
  ): GameObjects.Text {
    const style = chip
      ? {
          ...TEXT_STYLE,
          fontSize,
          color,
          backgroundColor: ZONE_CHIP.textFill,
          padding: { x: ZONE_CHIP.textPadX, y: ZONE_CHIP.textPadY },
        }
      : { ...TEXT_STYLE, fontSize, color };
    return this.track(
      scene.add.text(x, y, '', style).setOrigin(0.5).setDepth(DEPTH.slot),
    );
  }

  private track<T extends GameObjects.GameObject>(object: T): T {
    this.objects.push(object);
    return object;
  }
}

/** Indeks thread di snapshot, dipakai memilih frame sprite. */
function indexOfThread(snapshot: Readonly<Snapshot>, id: string): number {
  return Math.max(
    0,
    snapshot.threads.findIndex((t) => t.id === id),
  );
}