import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  DESK_PICTURES,
  DESK_STRIPS,
  EXTRA_FILES,
  SHEETS,
  TINY_FACTORY,
  TINY_FRAMES,
} from '../assetManifest';
import { frameCount, scaledFrameSize } from '../spriteSheet';
import { TILE_SIZE } from '../theme';

const assetUrl = (path: string) =>
  new URL(`../../../public/assets/${path}`, import.meta.url);

/** Lebar dan tinggi PNG dari kepala IHDR (byte 16 dan 20), setelah cek tanda tangan. */
function pngSize(path: string): { width: number; height: number } {
  const bytes = readFileSync(assetUrl(path));
  expect(bytes.subarray(1, 4).toString('latin1'), path).toBe('PNG');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe('assetManifest', () => {
  it('semua spritesheet dan berkas pendukung ada di public/assets', () => {
    for (const sheet of SHEETS) {
      expect(existsSync(assetUrl(sheet.path)), sheet.path).toBe(true);
    }
    for (const path of EXTRA_FILES) {
      expect(existsSync(assetUrl(path)), path).toBe(true);
    }
  });

  it('berkas PNG valid dan ukurannya cocok dengan kolom x baris x ukuran frame', () => {
    for (const sheet of SHEETS) {
      const size = pngSize(sheet.path);
      expect(size.width, `${sheet.path} lebar`).toBe(
        sheet.columns * sheet.frameSize,
      );
      expect(size.height, `${sheet.path} tinggi`).toBe(
        sheet.rows * sheet.frameSize,
      );
    }
  });

  it('spritesheet lengan Level 1-4: lebar = frame x jumlah, tinggi = frame', () => {
    for (const strip of DESK_STRIPS) {
      const size = pngSize(strip.path);
      expect(size.width, `${strip.path} lebar`).toBe(
        strip.frameWidth * strip.frames,
      );
      expect(size.height, `${strip.path} tinggi`).toBe(strip.frameHeight);
    }
  });

  it('gambar tunggal Level 1-4 berukuran sesuai spesifikasi', () => {
    for (const picture of DESK_PICTURES) {
      const size = pngSize(picture.path);
      expect(size.width, `${picture.path} lebar`).toBe(picture.width);
      expect(size.height, `${picture.path} tinggi`).toBe(picture.height);
    }
  });

  it('ukuran frame terskala sama dengan TILE_SIZE di theme.ts', () => {
    expect(scaledFrameSize(TINY_FACTORY)).toBe(TILE_SIZE);
  });

  it('kunci tekstur unik dan skala berupa bilangan bulat positif', () => {
    const keys = [
      ...SHEETS.flatMap((sheet) => [sheet.key, sheet.sourceKey]),
      ...DESK_STRIPS.map((strip) => strip.key),
      ...DESK_PICTURES.map((picture) => picture.key),
    ];
    expect(new Set(keys).size).toBe(keys.length);
    for (const sheet of SHEETS) {
      expect(Number.isInteger(sheet.scale) && sheet.scale > 0).toBe(true);
    }
  });

  it('nomor frame yang dipakai berada dalam rentang spritesheet', () => {
    for (const frame of Object.values(TINY_FRAMES)) {
      expect(frame).toBeGreaterThanOrEqual(0);
      expect(frame).toBeLessThan(frameCount(TINY_FACTORY));
    }
  });
});