import { describe, expect, it } from 'vitest';
import { ASSET_CREDITS, TEAM_MEMBERS } from '../credits';

describe('credits', () => {
  it('setiap kredit aset punya nama, sumber, dan lisensi', () => {
    for (const credit of ASSET_CREDITS) {
      expect(credit.name.length).toBeGreaterThan(0);
      expect(credit.source.length).toBeGreaterThan(0);
      expect(credit.license.length).toBeGreaterThan(0);
    }
  });

  it('nama kredit aset unik', () => {
    const names = ASSET_CREDITS.map((credit) => credit.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('setiap kredit punya kelompok teknologi atau aset, dan keduanya terisi', () => {
    for (const credit of ASSET_CREDITS) {
      expect(['teknologi', 'aset']).toContain(credit.kind);
    }
    const kinds = new Set(ASSET_CREDITS.map((credit) => credit.kind));
    expect(kinds).toContain('teknologi');
    expect(kinds).toContain('aset');
  });

  it('tim terdiri dari lima anggota dengan nama unik', () => {
    expect(TEAM_MEMBERS).toHaveLength(5);
    expect(new Set(TEAM_MEMBERS).size).toBe(5);
  });

});
