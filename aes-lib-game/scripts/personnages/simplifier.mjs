// Simplifie chaque partie d'un personnage GLB (meshoptimizer) sans créer de
// nouveaux sommets : les os et les poids restent valables.
// Usage : node simplifier.mjs <entree.glb> <sortie.glb> <triangles visés> [parties à retirer, séparées par des virgules] [libre]
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(process.cwd() + '/');
const { MeshoptSimplifier } = require('meshoptimizer');

const [entree, sortie, viseTxt, retirerTxt = '', modeTxt = ''] = process.argv.slice(2);
// « libre » : version lointaine, bords non verrouillés (petits écarts invisibles à distance)
const libre = modeTxt === 'libre';
const vise = Number(viseTxt);
const retirer = new Set(retirerTxt.split(',').filter(Boolean));
const PRESERVER = new Set(['Skin', 'Eyes', 'Eyebrows']);

const b = readFileSync(entree);
const lj = b.readUInt32LE(12);
const j = JSON.parse(b.subarray(20, 20 + lj).toString('utf8'));
const debutBin = 20 + lj + 8;
const lbin = b.readUInt32LE(20 + lj);
let bin = Buffer.from(b.subarray(debutBin, debutBin + lbin));

const TYPES = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array };
const NB = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function lire(i) {
  const a = j.accessors[i];
  const v = j.bufferViews[a.bufferView];
  const T = TYPES[a.componentType];
  const n = a.count * NB[a.type];
  const off = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const copie = Buffer.from(bin.subarray(off, off + n * T.BYTES_PER_ELEMENT));
  return new T(copie.buffer, copie.byteOffset, n);
}

await MeshoptSimplifier.ready;
const maillage = j.meshes[0];
maillage.primitives = maillage.primitives.filter((p) => !retirer.has(j.materials[p.material].name));
const total = maillage.primitives.reduce((s, p) => s + j.accessors[p.indices].count / 3, 0);
// les parties gardées entières sont prises sur le budget : le reste (vêtements…) est simplifié d'autant
const garde = libre ? 0 : maillage.primitives.reduce((s, p) => s + (PRESERVER.has(j.materials[p.material].name) ? j.accessors[p.indices].count / 3 : 0), 0);
const ratio = Math.min(1, Math.max(0.05, (vise - garde) / Math.max(1, total - garde)));
const morceaux = [];
let apres = 0;
for (const p of maillage.primitives) {
  const idx = Uint32Array.from(lire(p.indices));
  const pos = lire(p.attributes.POSITION);
  const n = idx.length / 3;
  // visage, yeux et sourcils gardés entiers de près (peu de triangles, mais c'est ce que l'on regarde)
  const garder = !libre && PRESERVER.has(j.materials[p.material].name);
  const cible = garder ? idx.length : Math.max(Math.min(n, 60), Math.round(n * ratio)) * 3;
  let res = idx;
  if (cible < idx.length) {
    // erreur tolérée : 1,5 % de la taille du personnage ; bords des vêtements verrouillés (pas de trous)
    [res] = libre ? MeshoptSimplifier.simplify(idx, pos, 3, cible, 0.04, []) : MeshoptSimplifier.simplify(idx, pos, 3, cible, 0.015, ['LockBorder']);
    if (res.length > cible * 1.6) [res] = MeshoptSimplifier.simplify(idx, pos, 3, cible, 0.03, []);
  }
  apres += res.length / 3;
  const octets = Buffer.from(res.buffer, res.byteOffset, res.byteLength);
  const pad = (4 - (bin.length % 4)) % 4;
  const off = bin.length + pad;
  morceaux.push(octets);
  bin = Buffer.concat([bin, Buffer.alloc(pad), octets]);
  j.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: octets.length, target: 34963 });
  j.accessors.push({ bufferView: j.bufferViews.length - 1, componentType: 5125, count: res.length, type: 'SCALAR' });
  p.indices = j.accessors.length - 1;
}
j.buffers[0].byteLength = bin.length;
const texte = Buffer.from(JSON.stringify(j));
const jpad = Buffer.concat([texte, Buffer.alloc((4 - (texte.length % 4)) % 4, 0x20)]);
const bpad = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]);
const tete = Buffer.alloc(12);
tete.writeUInt32LE(0x46546c67, 0);
tete.writeUInt32LE(2, 4);
tete.writeUInt32LE(12 + 8 + jpad.length + 8 + bpad.length, 8);
const ch = (l, t) => {
  const c = Buffer.alloc(8);
  c.writeUInt32LE(l, 0);
  c.writeUInt32LE(t, 4);
  return c;
};
writeFileSync(sortie, Buffer.concat([tete, ch(jpad.length, 0x4e4f534a), jpad, ch(bpad.length, 0x004e4942), bpad]));
console.log(`${entree.split('/').pop()} : ${total} -> ${apres} triangles`);
