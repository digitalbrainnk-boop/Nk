import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { VARIANTES } from '../src/combat/moteur/personnages';

const DOSSIER = join(__dirname, '..', 'public', 'personnages');

interface Gltf {
  meshes?: { primitives: { attributes: Record<string, number>; indices: number }[]; extras?: { cellules?: number[][]; hanches?: number } }[];
  accessors: { count: number }[];
  skins?: { joints: number[] }[];
  animations?: { name: string; channels: unknown[] }[];
  nodes: { name?: string }[];
}

function lireGlb(nom: string): Gltf {
  const b = readFileSync(join(DOSSIER, nom));
  expect(b.readUInt32LE(0)).toBe(0x46546c67);
  const l = b.readUInt32LE(12);
  return JSON.parse(b.subarray(20, 20 + l).toString('utf8')) as Gltf;
}

describe('personnages réalistes', () => {
  for (const v of VARIANTES) {
    it(`${v} : un seul maillage animable, budget téléphone tenu`, () => {
      const j = lireGlb(`${v}.glb`);
      expect(existsSync(join(DOSSIER, `${v}.webp`))).toBe(true);
      const prims = j.meshes![0].primitives;
      expect(prims).toHaveLength(1);
      const p = prims[0];
      for (const a of ['POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0', '_CELLULE']) expect(p.attributes[a]).toBeTypeOf('number');
      expect(j.accessors[p.indices].count / 3).toBeLessThanOrEqual(10000);
      // version allégée pour les personnages lointains
      expect(j.meshes).toHaveLength(2);
      expect(j.accessors[j.meshes![1].primitives[0].indices].count / 3).toBeLessThanOrEqual(4200);
      const cellules = j.meshes![0].extras!.cellules!;
      expect(cellules.length).toBeGreaterThan(0);
      expect(cellules.length).toBeLessThanOrEqual(32);
      for (const c of cellules) for (const x of c) expect(x).toBeGreaterThanOrEqual(0);
      const os = j.skins![0].joints.map((k) => j.nodes[k].name);
      for (const n of ['Hips', 'Spine2', 'LeftArm', 'RightForeArm', 'WeaponR']) expect(os).toContain(n);
    });
  }

  it('animations : tous les gestes utilisés par le jeu sont présents', () => {
    const j = lireGlb('animations.glb');
    const noms = (j.animations ?? []).map((a) => a.name);
    const src = readFileSync(join(__dirname, '..', 'src', 'combat', 'moteur', 'personnages.ts'), 'utf8');
    const bloc = src.slice(src.indexOf('const CLIPS = {'), src.indexOf('} as const;'));
    const attendus = [...bloc.matchAll(/: '([^']+)'/g)].map((m) => m[1]);
    expect(attendus.length).toBeGreaterThan(20);
    for (const a of attendus) expect(noms).toContain(a);
  });

  it('armes : fusil et pistolet avec la bouche du canon', () => {
    const j = lireGlb('armes.glb');
    const noms = j.meshes!.map((m) => (m as { name?: string }).name);
    expect(noms).toEqual(['fusil', 'pistolet']);
    for (const m of j.meshes!) expect((m.extras as { bouche?: number[] }).bouche).toHaveLength(3);
  });
});
