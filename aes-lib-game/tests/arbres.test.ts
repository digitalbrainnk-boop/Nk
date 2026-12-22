import { describe, expect, it } from 'vitest';
import { Box3, BufferAttribute, type BufferGeometry } from 'three';
import { genererArbre, type EspeceArbre } from '../src/combat/moteur/arbres';

const triangles = (g: BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3;

describe('arbres générés', () => {
  const budget: Record<EspeceArbre, number> = { neem: 3600, manguier: 3600, acacia: 3000, buisson: 1200 };
  for (const espece of Object.keys(budget) as EspeceArbre[]) {
    it(`${espece} : taille réaliste et budget de triangles tenu`, () => {
      const { branches, feuilles } = genererArbre(espece, 1000);
      const total = triangles(branches) + triangles(feuilles);
  
      expect(total).toBeLessThanOrEqual(budget[espece]);
      const pos = branches.getAttribute('position') as BufferAttribute;
      for (let i = 0; i < pos.array.length; i++) expect(Number.isFinite(pos.array[i])).toBe(true);
      const b = new Box3().setFromBufferAttribute(pos).union(new Box3().setFromBufferAttribute(feuilles.getAttribute('position') as BufferAttribute));
      expect(b.max.y).toBeGreaterThan(espece === 'buisson' ? 0.6 : 4);
      expect(b.max.y).toBeLessThan(12);
    });
  }
});
