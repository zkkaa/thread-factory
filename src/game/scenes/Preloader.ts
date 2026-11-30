import { Scene } from 'phaser';
import type { SimulationController } from '../../controller/SimulationController';
import {
  ARENA_BACKGROUND,
  ASSET_BASE_PATH,
  BELT_ART,
  DESK_PICTURES,
  DESK_STRIPS,
  HALL_ART,
  IMAGES,
  SHEETS,
  type ImageSpec,
} from '../assetManifest';
import {
  frameCount,
  frameRect,
  scaledFrameSize,
  type SheetSpec,
} from '../spriteSheet';

/** Data dari Boot: controller diteruskan ke LevelScene. */
export interface PreloaderData {
  controller: SimulationController;
}

/**
 * Memuat aset, lalu membesarkan tiap spritesheet dan gambar tunggal dengan
 * nearest-neighbor ke tekstur kanvas (tanpa pixelArt global: lihat
 * ARCHITECTURE bagian 15). Aset Level 1-4 (lengan, kotak sinyal, lampu,
 * penyimpanan) dimuat apa adanya karena dipasang pada skala 1:1. Bila berkas
 * gagal dimuat, game tetap jalan; tiap view menggambar placeholder.
 */
export class Preloader extends Scene {
  private controller: SimulationController | null = null;

  constructor() {
    super('Preloader');
  }

  init(data: PreloaderData): void {
    this.controller = data.controller;
  }

  preload(): void {
    this.load.setPath(ASSET_BASE_PATH);
    for (const sheet of SHEETS) this.load.image(sheet.sourceKey, sheet.path);
    for (const image of IMAGES) this.load.image(image.sourceKey, image.path);
    this.load.image(ARENA_BACKGROUND.key, ARENA_BACKGROUND.path);
    for (const art of Object.values(HALL_ART)) {
      this.load.image(art.key, art.path);
    }
    this.load.image(BELT_ART.belt.key, BELT_ART.belt.path);
    for (const strip of DESK_STRIPS) {
      this.load.spritesheet(strip.key, strip.path, {
        frameWidth: strip.frameWidth,
        frameHeight: strip.frameHeight,
      });
    }
    for (const picture of DESK_PICTURES) {
      this.load.image(picture.key, picture.path);
    }
  }

  create(): void {
    for (const sheet of SHEETS) this.buildScaledSheet(sheet);
    for (const image of IMAGES) this.buildScaledImage(image);
    for (const { key, path } of [...DESK_STRIPS, ...DESK_PICTURES]) {
      if (!this.textures.exists(key)) {
        console.warn(`Aset "${path}" gagal dimuat; memakai placeholder.`);
      }
    }
    this.scene.start('LevelScene', { controller: this.controller });
  }

  private buildScaledSheet(sheet: SheetSpec): void {
    if (!this.textures.exists(sheet.sourceKey)) {
      console.warn(`Aset "${sheet.path}" gagal dimuat; memakai placeholder.`);
      return;
    }
    const source = this.textures.get(sheet.sourceKey).getSourceImage();
    if (!(source instanceof HTMLImageElement)) return;

    const size = scaledFrameSize(sheet);
    const texture = this.textures.createCanvas(
      sheet.key,
      sheet.columns * size,
      sheet.rows * size,
    );
    // null bila kunci sudah dipakai; teksturnya sudah ada, tidak perlu dibuat lagi.
    if (texture === null) return;

    const context = texture.getContext();
    context.imageSmoothingEnabled = false;
    context.drawImage(
      source,
      0,
      0,
      source.width,
      source.height,
      0,
      0,
      texture.width,
      texture.height,
    );
    for (let index = 0; index < frameCount(sheet); index++) {
      const rect = frameRect(sheet, index);
      texture.add(index, 0, rect.x, rect.y, rect.width, rect.height);
    }
    texture.refresh();
  }

  private buildScaledImage(image: ImageSpec): void {
    if (!this.textures.exists(image.sourceKey)) {
      console.warn(`Aset "${image.path}" gagal dimuat; memakai placeholder.`);
      return;
    }
    const source = this.textures.get(image.sourceKey).getSourceImage();
    if (!(source instanceof HTMLImageElement)) return;

    const texture = this.textures.createCanvas(
      image.key,
      source.width * image.scale,
      source.height * image.scale,
    );
    if (texture === null) return;

    const context = texture.getContext();
    context.imageSmoothingEnabled = false;
    context.drawImage(
      source,
      0,
      0,
      source.width,
      source.height,
      0,
      0,
      texture.width,
      texture.height,
    );
    texture.refresh();
  }
}