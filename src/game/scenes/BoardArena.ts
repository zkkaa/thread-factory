import { Scenes, type GameObjects, type Scene } from 'phaser';
import type { Snapshot } from '../../engine/types';
import type { LevelDefinition } from '../../levels/types';
import { BOARD_ART, robotFrameFor } from '../assetManifest';
import type { BoardLayout, Point, Rect } from '../layouts/types';
import { patienceView, type PatienceLevel } from '../patience';
import { REDUCE_MOTION_KEY } from '../registryKeys';
import { BULLETIN, DEPTH, HALL, TEXT_STYLE } from '../theme';
import { HallRobotView } from '../views/HallRobotView';

const BOARD_TEXT_STYLE = {
  ...TEXT_STYLE,
  fontFamily: '"Chakra Petch", "Segoe UI", sans-serif',
};

const BOARD_MONO_STYLE = {
  ...TEXT_STYLE,
  fontFamily: '"JetBrains Mono", "Consolas", monospace',
};

const POLICY_LABEL = {
  reader: 'Utamakan Pembaca',
  writer: 'Utamakan Penulis',
  fair: 'Adil (FIFO)',
} as const;

const POLICY_COLOR = {
  reader: BULLETIN.policyReaderFill,
  writer: BULLETIN.policyWriterFill,
  fair: BULLETIN.policyFairFill,
} as const;

const PATIENCE_COLOR: Record<PatienceLevel, number> = {
  ok: BULLETIN.patienceOk,
  warn: BULLETIN.patienceWarn,
  bad: BULLETIN.patienceBad,
};

interface MetricCard {
  bg: GameObjects.Rectangle;
  value: GameObjects.Text;
  label: GameObjects.Text;
}

/**
 * Arena papan pengumuman (Level 2-2 & 2-4), dipakai LevelScene bila layout
 * berjenis 'board'. Menampilkan kartu metrik, status kunci, slot aktif/antre,
 * bar batas tunggu penulis, serta animasi koneksi pembaca/penulis ke papan.
 */
export class BoardArena {
  private readonly scene: Scene;
  private readonly objects: GameObjects.GameObject[] = [];
  private readonly robots: {
    id: string;
    index: number;
    spot: Point;
    role: 'reader' | 'writer';
    view: HallRobotView;
  }[] = [];
  private readonly panel: GameObjects.Rectangle;
  private readonly panelImage: GameObjects.Image | null = null;
  private readonly hasPanelArt: boolean;
  private readonly banner: GameObjects.Text;
  private readonly beamGraphics: GameObjects.Graphics;
  private readonly compact: boolean;

  // Compact mode text (Level 2-4)
  private readonly compactBody: GameObjects.Text | null = null;

  // Full mode structured UI (Level 2-2)
  private readonly versionBg: GameObjects.Rectangle | null = null;
  private readonly versionText: GameObjects.Text | null = null;
  private readonly policyBg: GameObjects.Rectangle | null = null;
  private readonly policyText: GameObjects.Text | null = null;
  private readonly metricReads: MetricCard | null = null;
  private readonly metricTorn: MetricCard | null = null;
  private readonly metricConflicts: MetricCard | null = null;
  private readonly writeTrack: GameObjects.Rectangle | null = null;
  private readonly writeFill: GameObjects.Rectangle | null = null;
  private readonly writeLabel: GameObjects.Text | null = null;
  private readonly activeReadersText: GameObjects.Text | null = null;
  private readonly activeWriterText: GameObjects.Text | null = null;
  private readonly queueText: GameObjects.Text | null = null;
  private readonly waitText: GameObjects.Text | null = null;

  private readonly patienceLabel: GameObjects.Text | null = null;
  private readonly patience: {
    fill: GameObjects.Rectangle;
    text: GameObjects.Text;
    track: GameObjects.Rectangle;
    width: number;
  }[] = [];

  private animPhase = 0;
  private activeReaderIds = new Set<string>();
  private activeWriterIds = new Set<string>();
  private queuedIds = new Set<string>();
  private activeWritersCount = 0;
  private lastVersion = -1;
  private lastProblems = { torn: 0, conflict: 0, starving: false };
  private readonly shakeOffset = { x: 0 };
  private readonly shakeItems: {
    obj: { x: number; setX(x: number): unknown };
    baseX: number;
  }[] = [];

  constructor(
    scene: Scene,
    private readonly layout: BoardLayout,
    level: LevelDefinition,
    snapshot: Readonly<Snapshot>,
  ) {
    this.scene = scene;
    this.zone(scene, layout.readerZone, 'Pembaca');
    this.zone(scene, layout.writerZone, 'Penulis');

    const { board } = layout;
    this.compact = board.width < 300;
    const cx = board.x + board.width / 2;
    this.hasPanelArt = scene.textures.exists(BOARD_ART.panel.key);
    const totalH = this.hasPanelArt
      ? board.height + (this.compact ? 42 : 50)
      : board.height;

    this.beamGraphics = scene.add.graphics().setDepth(DEPTH.segment);
    this.objects.push(this.beamGraphics);

    this.banner = scene.add
      .text(cx, board.y - BULLETIN.bannerGap, '', {
        ...BOARD_TEXT_STYLE,
        fontSize: BULLETIN.bannerFontSize,
        fontStyle: 'bold',
        color: BULLETIN.warnText,
      })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.robotFx);
    this.objects.push(this.banner);

    const boardStart = this.objects.length;

    if (this.hasPanelArt) {
      // Bingkai papan-pengumuman.png (1376x768) memiliki area aktif 740x670 di tengah.
      this.panelImage = scene.add
        .image(cx, board.y + totalH / 2, BOARD_ART.panel.key)
        .setScale(board.width / 740, totalH / 670)
        .setDepth(DEPTH.track);
      this.objects.push(this.panelImage);
    }

    this.panel = scene.add
      .rectangle(
        cx,
        board.y + totalH / 2,
        board.width,
        totalH,
        BULLETIN.panelFill,
        this.hasPanelArt ? 0 : BULLETIN.panelFillAlpha,
      )
      .setStrokeStyle(
        this.hasPanelArt ? 0 : BULLETIN.panelStrokeWidth,
        BULLETIN.panelStroke,
      )
      .setDepth(DEPTH.track);
    this.objects.push(this.panel);

    if (this.compact) {
      this.objects.push(
        scene.add
          .text(
            cx,
            board.y + (this.hasPanelArt ? 14 : BULLETIN.titleInset),
            'Papan Pengumuman',
            {
              ...BOARD_TEXT_STYLE,
              fontSize: '13px',
              fontStyle: 'bold',
            },
          )
          .setOrigin(0.5, 0)
          .setDepth(DEPTH.slot),
      );
      this.compactBody = scene.add
        .text(board.x + 14, board.y + (this.hasPanelArt ? 42 : 36), '', {
          ...BOARD_TEXT_STYLE,
          fontSize: '11px',
          align: 'left',
          lineSpacing: 4,
          wordWrap: { width: board.width - 28 },
        })
        .setDepth(DEPTH.slot);
      this.objects.push(this.compactBody);
    } else {
      const slim = board.height < 320;
      const pad = this.hasPanelArt ? (slim ? 18 : 24) : 16;
      const innerW = board.width - pad * 2;

      // Header: Judul + Pill Versi
      this.objects.push(
        scene.add
          .text(
            board.x + pad,
            board.y + (this.hasPanelArt ? (slim ? 12 : 18) : 14),
            'Papan Pengumuman',
            {
              ...BOARD_TEXT_STYLE,
              fontSize: slim ? '13px' : BULLETIN.titleFontSize,
              fontStyle: 'bold',
            },
          )
          .setOrigin(0, 0)
          .setDepth(DEPTH.slot),
      );

      const verW = slim ? 70 : 86;
      const verH = this.hasPanelArt ? (slim ? 17 : 20) : 24;
      const verX = board.x + board.width - pad - verW / 2;
      const verY = board.y + (this.hasPanelArt ? (slim ? 19 : 26) : 23);
      this.versionBg = scene.add
        .rectangle(verX, verY, verW, verH, BULLETIN.cardFill, 1)
        .setStrokeStyle(1, BULLETIN.panelStroke)
        .setDepth(DEPTH.slot);
      this.versionText = scene.add
        .text(verX, verY, 'Versi 0', {
          ...BOARD_MONO_STYLE,
          fontSize: slim ? '10px' : '12px',
          color: '#fde68a',
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.slot);
      this.objects.push(this.versionBg, this.versionText);

      // Pill Kebijakan Kunci Papan
      const polY = board.y + (slim ? 42 : 54);
      this.policyBg = scene.add
        .rectangle(
          cx,
          polY,
          innerW,
          this.hasPanelArt ? (slim ? 17 : 20) : 24,
          BULLETIN.policyNoneFill,
          0.95,
        )
        .setStrokeStyle(1, 0x475569)
        .setDepth(DEPTH.slot);
      this.policyText = scene.add
        .text(cx, polY, 'Kunci: Belum dipasang', {
          ...BOARD_TEXT_STYLE,
          fontSize: slim ? '10px' : '12px',
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.slot);
      this.objects.push(this.policyBg, this.policyText);

      // 3 Kartu Metrik (Bacaan, Setengah Jadi, Tabrakan)
      const cardGap = slim ? 6 : 8;
      const cardW = (innerW - cardGap * 2) / 3;
      const cardH = this.hasPanelArt ? (slim ? 39 : 48) : 54;
      const cardY = board.y + (this.hasPanelArt ? (slim ? 82 : 105) : 104);
      this.metricReads = this.createCard(
        board.x + pad + cardW / 2,
        cardY,
        cardW,
        cardH,
        'Bacaan',
      );
      this.metricTorn = this.createCard(
        board.x + pad + cardW * 1.5 + cardGap,
        cardY,
        cardW,
        cardH,
        'Setengah Jadi',
      );
      this.metricConflicts = this.createCard(
        board.x + pad + cardW * 2.5 + cardGap * 2,
        cardY,
        cardW,
        cardH,
        'Tabrakan Tulis',
      );

      // Indikator status penulisan dua langkah
      const writeY = board.y + (slim ? 116 : 148);
      this.writeTrack = scene.add
        .rectangle(board.x + pad, writeY, innerW, 16, BULLETIN.cardFill, 1)
        .setOrigin(0, 0)
        .setStrokeStyle(1, BULLETIN.cardStroke)
        .setDepth(DEPTH.slot);
      this.writeFill = scene.add
        .rectangle(
          board.x + pad + 1,
          writeY + 1,
          innerW - 2,
          14,
          BULLETIN.writerBeam,
          0.35,
        )
        .setOrigin(0, 0)
        .setDepth(DEPTH.slot)
        .setVisible(false);
      this.writeLabel = scene.add
        .text(cx, writeY + 8, 'Papan utuh · Siap dibaca', {
          ...BOARD_TEXT_STYLE,
          fontSize: '10px',
          color: '#94a3b8',
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.slot);
      this.objects.push(this.writeTrack, this.writeFill, this.writeLabel);

      // Slot aktif & antrean
      const rowStart = board.y + (this.hasPanelArt ? (slim ? 140 : 178) : 182);
      const rowStep = this.hasPanelArt ? (slim ? 21 : 26) : 28;
      const mkRow = (offset: number, color: string): GameObjects.Text => {
        const txt = scene.add
          .text(board.x + pad, rowStart + offset * rowStep, '', {
            ...BOARD_TEXT_STYLE,
            fontSize: slim ? '11px' : '13px',
            color,
            wordWrap: { width: innerW },
          })
          .setDepth(DEPTH.slot);
        this.objects.push(txt);
        return txt;
      };
      this.activeReadersText = mkRow(0, '#bae6fd');
      this.activeWriterText = mkRow(1, '#fde68a');
      this.queueText = mkRow(2, '#cbd5e1');
      this.waitText = mkRow(3, '#e2e8f0');
    }

    // Bar Batas Tunggu Penulis (Starvation) di bagian bawah bingkai / bawah papan
    const bars = layout.writerIds.length;
    const barPad = this.hasPanelArt ? (this.compact ? 12 : 24) : 0;
    const barGap = this.compact ? 6 : BULLETIN.patienceBarGap;
    const barAreaW = board.width - barPad * 2;
    const barWidth =
      (barAreaW - barGap * (bars - 1)) / Math.max(1, bars);
    const barY = this.hasPanelArt
      ? board.y + board.height + (this.compact ? 6 : 10)
      : board.y + board.height + BULLETIN.patienceGap;
    if (!this.compact || this.hasPanelArt) {
      this.patienceLabel = scene.add
        .text(
          cx,
          this.hasPanelArt ? board.y + board.height - 9 : barY - 2,
          this.compact
            ? 'Batas Tunggu Penulis'
            : 'Batas Tunggu Penulis (Starvation)',
          {
            ...BOARD_TEXT_STYLE,
            fontSize: this.hasPanelArt ? (this.compact ? '9px' : '10px') : '11px',
            fontStyle: this.hasPanelArt ? 'bold' : 'normal',
            color: this.hasPanelArt ? '#fef08a' : '#94a3b8',
            stroke: this.hasPanelArt ? '#0f172a' : undefined,
            strokeThickness: this.hasPanelArt ? 3 : 0,
          },
        )
        .setOrigin(0.5, this.hasPanelArt ? 0.5 : 1)
        .setDepth(DEPTH.slot);
      this.objects.push(this.patienceLabel);
    }

    layout.writerIds.forEach((_, i) => {
      const x = board.x + barPad + i * (barWidth + barGap);
      const track = scene.add
        .rectangle(
          x,
          barY,
          barWidth,
          BULLETIN.patienceHeight,
          BULLETIN.patienceTrack,
        )
        .setOrigin(0, 0)
        .setStrokeStyle(1, BULLETIN.panelStroke)
        .setDepth(DEPTH.track);
      const fill = scene.add
        .rectangle(
          x,
          barY,
          barWidth,
          BULLETIN.patienceHeight,
          BULLETIN.patienceOk,
        )
        .setOrigin(0, 0)
        .setDepth(DEPTH.segment);
      const text = scene.add
        .text(x + barWidth / 2, barY + BULLETIN.patienceHeight / 2, '', {
          ...BOARD_MONO_STYLE,
          fontSize: this.compact ? '10px' : BULLETIN.patienceFontSize,
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.slot);
      this.patience.push({ fill, text, track, width: barWidth });
      this.objects.push(track, fill, text);
    });

    for (let i = boardStart; i < this.objects.length; i += 1) {
      const obj = this.objects[i] as unknown as {
        x?: number;
        setX?: (x: number) => unknown;
      };
      if (typeof obj.x === 'number' && typeof obj.setX === 'function') {
        this.shakeItems.push({
          obj: obj as { x: number; setX(x: number): unknown },
          baseX: obj.x,
        });
      }
    }

    const place = (
      ids: readonly string[],
      spots: readonly Point[],
      role: 'reader' | 'writer',
    ): void => {
      const art = role === 'reader' ? BOARD_ART.reader : BOARD_ART.writer;
      const spriteDim = this.compact ? 40 : 56;
      const plateDim = this.compact ? 38 : 52;
      ids.forEach((id, i) => {
        const index = snapshot.threads.findIndex((t) => t.id === id);
        const thread = snapshot.threads[index];
        const spot = spots[i];
        if (thread === undefined || spot === undefined) return;
        this.robots.push({
          id,
          index,
          spot,
          role,
          view: new HallRobotView(scene, thread, {
            start: spot,
            spriteFrame: robotFrameFor(index),
            spriteKey: art.key,
            spriteFrameCount: art.frames,
            spriteSize: { width: spriteDim, height: spriteDim },
            plateRobotSize: plateDim,
            frameDuration: 140,
            totalRounds: level.threads.find((d) => d.id === id)?.repeat ?? 1,
          }),
        });
      });
    };
    place(layout.readerIds, layout.readerSpots, 'reader');
    place(layout.writerIds, layout.writerSpots, 'writer');

    scene.events.on(Scenes.Events.UPDATE, this.onFrame, this);
    this.update(snapshot);
  }

  private createCard(
    x: number,
    y: number,
    width: number,
    height: number,
    title: string,
  ): MetricCard {
    const bg = this.scene.add
      .rectangle(x, y, width, height, BULLETIN.cardFill, 1)
      .setStrokeStyle(1, BULLETIN.cardStroke)
      .setDepth(DEPTH.slot);
    const value = this.scene.add
      .text(x, y - 8, '0', {
        ...BOARD_MONO_STYLE,
        fontSize: '18px',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.slot);
    const label = this.scene.add
      .text(x, y + 14, title, {
        ...BOARD_TEXT_STYLE,
        fontSize: '11px',
        color: '#94a3b8',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.slot);
    this.objects.push(bg, value, label);
    return { bg, value, label };
  }

  update(snapshot: Readonly<Snapshot>): void {
    const board = snapshot.boards.find((b) => b.id === this.layout.boardId);
    const lock = snapshot.rwLocks[0];
    const names = new Map(snapshot.threads.map((t) => [t.id, t.label]));
    const nameOf = (id: string): string => names.get(id) ?? id;

    const limit = snapshot.starvationTicks ?? null;
    const streaks = snapshot.waitStreaks ?? {};
    const writerStreak = Math.max(
      0,
      ...this.layout.writerIds.map((id) => streaks[id] ?? 0),
    );
    const starving = limit !== null && writerStreak >= limit;
    const inconsistentReads = board?.inconsistentReads ?? 0;
    const writeConflicts = board?.writeConflicts ?? 0;
    const torn = inconsistentReads > 0;
    const conflict = writeConflicts > 0;
    const version = board?.version ?? 0;
    this.activeWritersCount = board?.activeWriters ?? 0;

    // Tentukan siapa yang sedang aktif / antre untuk animasi beam & sprite
    if (lock !== undefined) {
      this.activeReaderIds = new Set(lock.readers);
      this.activeWriterIds = new Set(
        lock.writer !== null ? [lock.writer] : [],
      );
      this.queuedIds = new Set(lock.queue.map((w) => w.thread));
    } else {
      const threadById = new Map(snapshot.threads.map((t) => [t.id, t]));
      this.activeReaderIds = new Set(
        this.layout.readerIds.filter(
          (id) => threadById.get(id)?.state === 'RUNNING',
        ),
      );
      this.activeWriterIds = new Set(
        this.layout.writerIds.filter(
          (id) => threadById.get(id)?.state === 'RUNNING',
        ),
      );
      this.queuedIds = new Set(
        [...this.layout.readerIds, ...this.layout.writerIds].filter(
          (id) => threadById.get(id)?.state === 'WAITING',
        ),
      );
    }

    for (const { id, index, role, view } of this.robots) {
      const thread = snapshot.threads[index];
      if (thread !== undefined) {
        view.update(thread, false);
        const isActive =
          role === 'reader'
            ? this.activeReaderIds.has(id)
            : this.activeWriterIds.has(id);
        view.setAnimating(isActive || thread.state === 'RUNNING');
      }
    }

    if (this.compact && this.compactBody !== null) {
      const lines = [
        `Versi: ${version} | Penulis aktif: ${this.activeWritersCount}`,
        `Bacaan: ${board?.reads ?? 0} (1/2 jadi: ${inconsistentReads})`,
        `Tabrakan: ${writeConflicts}`,
        lock === undefined
          ? 'Kunci: belum dipasang'
          : `Kunci: ${POLICY_LABEL[lock.policy]}`,
      ];
      if (lock !== undefined) {
        lines.push(
          `Pembaca: ${lock.readers.length === 0 ? '-' : lock.readers.map(nameOf).join(', ')}`,
          `Penulis: ${lock.writer === null ? '-' : nameOf(lock.writer)}`,
        );
      }
      this.compactBody.setText(lines.join('\n'));
    } else {
      this.versionText?.setText(`Versi ${version}`);

      if (lock === undefined) {
        this.policyBg?.setFillStyle(BULLETIN.policyNoneFill, 0.95);
        this.policyBg?.setStrokeStyle(1, 0x475569);
        this.policyText?.setText('Kunci papan: belum dipasang');
      } else {
        this.policyBg?.setFillStyle(POLICY_COLOR[lock.policy], 0.95);
        this.policyBg?.setStrokeStyle(1, 0x93c5fd);
        this.policyText?.setText(`Kunci papan: ${POLICY_LABEL[lock.policy]}`);
      }

      if (this.metricReads !== null) {
        this.metricReads.value.setText(`${board?.reads ?? 0}`);
        this.metricReads.value.setColor('#f8fafc');
      }
      if (this.metricTorn !== null) {
        this.metricTorn.value.setText(`${inconsistentReads}`);
        this.metricTorn.bg.setFillStyle(
          torn ? BULLETIN.cardAlertFill : BULLETIN.cardFill,
        );
        this.metricTorn.bg.setStrokeStyle(
          1,
          torn ? BULLETIN.cardAlertStroke : BULLETIN.cardStroke,
        );
        this.metricTorn.value.setColor(torn ? BULLETIN.warnText : '#f8fafc');
      }
      if (this.metricConflicts !== null) {
        this.metricConflicts.value.setText(`${writeConflicts}`);
        this.metricConflicts.bg.setFillStyle(
          conflict ? BULLETIN.cardAlertFill : BULLETIN.cardFill,
        );
        this.metricConflicts.bg.setStrokeStyle(
          1,
          conflict ? BULLETIN.cardAlertStroke : BULLETIN.cardStroke,
        );
        this.metricConflicts.value.setColor(
          conflict ? BULLETIN.warnText : '#f8fafc',
        );
      }

      const writing = this.activeWritersCount > 0;
      this.writeFill?.setVisible(writing);
      if (writing) {
        this.writeLabel?.setText(
          `Sedang menulis (${this.activeWritersCount} penulis)...`,
        );
        this.writeLabel?.setColor('#fde68a');
        this.writeTrack?.setStrokeStyle(1, BULLETIN.writerBeam);
      } else {
        this.writeLabel?.setText('Papan utuh · Siap dibaca');
        this.writeLabel?.setColor('#86efac');
        this.writeTrack?.setStrokeStyle(1, BULLETIN.cardStroke);
      }

      const readersList =
        lock !== undefined
          ? lock.readers.map(nameOf)
          : [...this.activeReaderIds].map(nameOf);
      const writersList =
        lock !== undefined
          ? lock.writer !== null
            ? [nameOf(lock.writer)]
            : []
          : [...this.activeWriterIds].map(nameOf);
      const queueList =
        lock !== undefined
          ? lock.queue.map((w) => nameOf(w.thread))
          : [...this.queuedIds].map(nameOf);

      this.activeReadersText?.setText(
        `Pembaca aktif (${readersList.length}): ${readersList.length === 0 ? '-' : readersList.join(', ')}`,
      );
      this.activeWriterText?.setText(
        `Penulis aktif: ${writersList.length === 0 ? '-' : writersList.join(', ')}`,
      );
      this.queueText?.setText(
        `Antre (${queueList.length}): ${queueList.length === 0 ? '-' : queueList.join(', ')}`,
      );
      this.waitText?.setText(
        limit === null
          ? `Penulis menunggu: ${writerStreak} tick`
          : `Penulis terlama menunggu: ${writerStreak} / ${limit} tick`,
      );
      this.waitText?.setColor(starving ? BULLETIN.warnText : '#e2e8f0');
    }

    this.patienceLabel?.setVisible(limit !== null);
    this.layout.writerIds.forEach((id, i) => {
      const bar = this.patience[i];
      if (bar === undefined) return;
      const visible = limit !== null;
      bar.track.setVisible(visible);
      bar.fill.setVisible(visible);
      bar.text.setVisible(visible);
      if (limit === null) return;
      const view = patienceView(nameOf(id), streaks[id] ?? 0, limit);
      bar.fill.setSize(
        Math.max(1, bar.width * view.fraction),
        BULLETIN.patienceHeight,
      );
      bar.fill.setFillStyle(PATIENCE_COLOR[view.level]);
      bar.text.setText(view.label);
    });

    const problem = torn || conflict || starving;
    this.panel.setStrokeStyle(
      this.hasPanelArt && !problem ? 0 : BULLETIN.panelStrokeWidth,
      problem ? BULLETIN.panelProblemStroke : BULLETIN.panelStroke,
    );
    this.banner.setText(
      starving
        ? 'PENULIS KELAPARAN!'
        : torn
          ? 'DATA SETENGAH JADI TERBACA!'
          : conflict
            ? 'PENULIS BERTABRAKAN!'
            : '',
    );

    const reduceMotion = this.scene.registry.get(REDUCE_MOTION_KEY) === true;
    if (!reduceMotion) {
      if (this.lastVersion !== -1 && version > this.lastVersion) {
        this.playVersionPop();
      }
      const newProblem =
        inconsistentReads > this.lastProblems.torn ||
        writeConflicts > this.lastProblems.conflict ||
        (starving && !this.lastProblems.starving);
      if (newProblem) {
        this.playProblemShake();
      }
    }
    this.lastVersion = version;
    this.lastProblems = {
      torn: inconsistentReads,
      conflict: writeConflicts,
      starving,
    };

    this.drawBeams();
  }

  private playVersionPop(): void {
    if (this.versionBg === null || this.versionText === null) return;
    this.scene.tweens.killTweensOf([this.versionBg, this.versionText]);
    this.versionBg.setScale(1.16);
    this.versionText.setScale(1.16);
    this.scene.tweens.add({
      targets: [this.versionBg, this.versionText],
      scaleX: 1,
      scaleY: 1,
      duration: 220,
      ease: 'Back.easeOut',
    });
  }

  private playProblemShake(): void {
    this.scene.tweens.killTweensOf(this.shakeOffset);
    this.shakeOffset.x = 0;
    for (const item of this.shakeItems) item.obj.setX(item.baseX);
    this.scene.tweens.add({
      targets: this.shakeOffset,
      x: { from: -5, to: 5 },
      duration: 55,
      yoyo: true,
      repeat: 3,
      onUpdate: () => {
        for (const item of this.shakeItems) {
          item.obj.setX(item.baseX + this.shakeOffset.x);
        }
      },
      onComplete: () => {
        this.shakeOffset.x = 0;
        for (const item of this.shakeItems) item.obj.setX(item.baseX);
      },
    });
  }

  private onFrame(_time: number, delta: number): void {
    const reduceMotion = this.scene.registry.get(REDUCE_MOTION_KEY) === true;
    if (!reduceMotion) {
      this.animPhase = (this.animPhase + delta * 0.0018) % 1;
    }
    this.drawBeams();
    if (!this.compact && this.writeFill !== null && this.activeWritersCount > 0) {
      const innerW = this.layout.board.width - (this.hasPanelArt ? 50 : 34);
      const sweep = reduceMotion
        ? 1
        : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.animPhase * Math.PI * 2));
      this.writeFill.setSize(Math.max(8, innerW * sweep), 16);
    }
  }

  private drawBeams(): void {
    this.beamGraphics.clear();
    const { board } = this.layout;
    const reduceMotion = this.scene.registry.get(REDUCE_MOTION_KEY) === true;
    const pulse = reduceMotion
      ? 0.75
      : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(this.animPhase * Math.PI * 2));

    for (const robot of this.robots) {
      const isReader = robot.role === 'reader';
      const active = isReader
        ? this.activeReaderIds.has(robot.id)
        : this.activeWriterIds.has(robot.id);
      const queued = this.queuedIds.has(robot.id);

      if (active) {
        const color = isReader ? BULLETIN.readerBeam : BULLETIN.writerBeam;
        const startX = isReader ? robot.spot.x + 22 : robot.spot.x - 22;
        const startY = robot.spot.y;
        const endX = isReader ? board.x : board.x + board.width;
        const endY = Math.min(
          Math.max(robot.spot.y, board.y + 30),
          board.y + board.height - 30,
        );

        this.beamGraphics.lineStyle(isReader ? 6 : 8, color, 0.22 * pulse);
        this.beamGraphics.lineBetween(startX, startY, endX, endY);
        this.beamGraphics.lineStyle(isReader ? 2 : 3, color, 0.9);
        this.beamGraphics.lineBetween(startX, startY, endX, endY);

        if (!reduceMotion) {
          for (let d = 0; d < 2; d += 1) {
            const t = (this.animPhase + d * 0.5) % 1;
            const px = startX + (endX - startX) * t;
            const py = startY + (endY - startY) * t;
            this.beamGraphics.fillStyle(0xffffff, 0.95);
            this.beamGraphics.fillCircle(px, py, isReader ? 3 : 4);
          }
        }
      } else if (queued) {
        this.beamGraphics.lineStyle(2, BULLETIN.queuePulse, 0.55 * pulse);
        this.beamGraphics.strokeRoundedRect(
          robot.spot.x - 22,
          robot.spot.y - 22,
          44,
          44,
          6,
        );
      }
    }
  }

  destroy(): void {
    this.scene.events.off(Scenes.Events.UPDATE, this.onFrame, this);
    this.scene.tweens.killTweensOf(this.shakeOffset);
    if (this.versionBg !== null && this.versionText !== null) {
      this.scene.tweens.killTweensOf([this.versionBg, this.versionText]);
    }
    for (const { view } of this.robots) view.destroy();
    for (const object of this.objects) object.destroy();
    this.objects.length = 0;
  }

  private zone(scene: Scene, rect: Rect, title: string): void {
    this.objects.push(
      scene.add
        .rectangle(
          rect.x + rect.width / 2,
          rect.y + rect.height / 2,
          rect.width,
          rect.height,
          HALL.zoneFill,
          HALL.zoneFillAlpha,
        )
        .setStrokeStyle(HALL.zoneStrokeWidth, HALL.zoneStroke)
        .setDepth(DEPTH.track),
      scene.add
        .text(rect.x + rect.width / 2, rect.y + HALL.zoneTitleInset, title, {
          ...TEXT_STYLE,
          fontSize: HALL.titleFontSize,
        })
        .setOrigin(0.5, 0)
        .setDepth(DEPTH.slot),
    );
  }
}
