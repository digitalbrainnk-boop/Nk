// Allège un modèle GLB texturé (une primitive POSITION/NORMAL/TEXCOORD_0) avec meshoptimizer :
// simplification qui respecte les coutures UV, sol à y = 0, centré, longueur réelle, avant vers -z.
// Usage : node decimer.mjs <entree.glb> <sortie.glb> <triangles> <longueur m> <inverser 0|1>
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(process.cwd() + '/');
const { MeshoptSimplifier } = require('meshoptimizer');

const [entree, sortie, viseTxt, longueurTxt, inverserTxt = '0'] = process.argv.slice(2);
const b = readFileSync(entree);
const lj = b.readUInt32LE(12);
const j = JSON.parse(b.subarray(20, 20 + lj).toString('utf8'));
const debutBin = 20 + lj + 8;
const bin = b.subarray(debutBin, debutBin + b.readUInt32LE(20 + lj));
function lire(i, T, nc) {
  const a = j.accessors[i];
  const v = j.bufferViews[a.bufferView];
  const off = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const n = a.count * nc;
  const copie = Buffer.from(bin.subarray(off, off + n * T.BYTES_PER_ELEMENT));
  return new T(copie.buffer, copie.byteOffset, n);
}
const p = j.meshes[0].primitives[0];
const pos = lire(p.attributes.POSITION, Float32Array, 3);
const nor = lire(p.attributes.NORMAL, Float32Array, 3);
const uv = lire(p.attributes.TEXCOORD_0, Float32Array, 2);
const ia = j.accessors[p.indices];
const idx = ia.componentType === 5125 ? lire(p.indices, Uint32Array, 1) : Uint32Array.from(lire(p.indices, Uint16Array, 1));
const nv = pos.length / 3;

await MeshoptSimplifier.ready;
MeshoptSimplifier.useExperimentalFeatures = true;
// soudure des sommets identiques (position + normale + uv) avant simplification
const cle = new Map();
const remap = new Uint32Array(nv);
let nu = 0;
for (let v = 0; v < nv; v++) {
  const k = `${pos[v * 3].toFixed(5)},${pos[v * 3 + 1].toFixed(5)},${pos[v * 3 + 2].toFixed(5)},${uv[v * 2].toFixed(4)},${uv[v * 2 + 1].toFixed(4)}`;
  let r = cle.get(k);
  if (r === undefined) {
    r = nu++;
    cle.set(k, r);
  }
  remap[v] = r;
}
const P = new Float32Array(nu * 3);
const N = new Float32Array(nu * 3);
const U = new Float32Array(nu * 2);
for (let v = 0; v < nv; v++) {
  const r = remap[v];
  P.set(pos.subarray(v * 3, v * 3 + 3), r * 3);
  N.set(nor.subarray(v * 3, v * 3 + 3), r * 3);
  U.set(uv.subarray(v * 2, v * 2 + 2), r * 2);
}
const I = new Uint32Array(idx.length);
for (let i = 0; i < idx.length; i++) I[i] = remap[idx[i]];

const vise = Number(viseTxt) * 3;
const attrs = new Float32Array(nu * 2);
attrs.set(U);
const [res, erreur] = MeshoptSimplifier.simplifyWithAttributes(I, P, 3, attrs, 2, [0.5, 0.5], null, vise, Number(process.env.ERREUR ?? 0.05), []);
let simple = res;
console.log(`  soudure ${nv} -> ${nu} sommets ; ${idx.length / 3} -> ${simple.length / 3} triangles (erreur ${erreur.toFixed(4)})`);
// sommets utilisés seulement
const nouveau = new Int32Array(nu).fill(-1);
let n2 = 0;
for (const i of simple) if (nouveau[i] < 0) nouveau[i] = n2++;
const P2 = new Float32Array(n2 * 3);
const N2 = new Float32Array(n2 * 3);
const U2 = new Float32Array(n2 * 2);
for (let v = 0; v < nu; v++) {
  const r = nouveau[v];
  if (r < 0) continue;
  P2.set(P.subarray(v * 3, v * 3 + 3), r * 3);
  N2.set(N.subarray(v * 3, v * 3 + 3), r * 3);
  U2.set(U.subarray(v * 2, v * 2 + 2), r * 2);
}
const I2 = n2 < 65536 ? new Uint16Array(simple.length) : new Uint32Array(simple.length);
for (let i = 0; i < simple.length; i++) I2[i] = nouveau[simple[i]];
// repère du jeu : longueur sur z, avant vers -z (inverser = 1 retourne le modèle), sol à 0, centré
const mn = [Infinity, Infinity, Infinity];
const mx = [-Infinity, -Infinity, -Infinity];
for (let v = 0; v < n2; v++) for (let a = 0; a < 3; a++) {
  mn[a] = Math.min(mn[a], P2[v * 3 + a]);
  mx[a] = Math.max(mx[a], P2[v * 3 + a]);
}
const k = Number(longueurTxt) / (mx[2] - mn[2]);
const s = inverserTxt === '1' ? -1 : 1;
for (let v = 0; v < n2; v++) {
  const x = (P2[v * 3] - (mn[0] + mx[0]) / 2) * k;
  const y = (P2[v * 3 + 1] - mn[1]) * k;
  const z = (P2[v * 3 + 2] - (mn[2] + mx[2]) / 2) * k;
  P2[v * 3] = x * s;
  P2[v * 3 + 1] = y;
  P2[v * 3 + 2] = z * s;
  N2[v * 3] *= s;
  N2[v * 3 + 2] *= s;
}
const mn2 = [Infinity, Infinity, Infinity];
const mx2 = [-Infinity, -Infinity, -Infinity];
for (let v = 0; v < n2; v++) for (let a = 0; a < 3; a++) {
  mn2[a] = Math.min(mn2[a], P2[v * 3 + a]);
  mx2[a] = Math.max(mx2[a], P2[v * 3 + a]);
}
// écriture GLB : géométrie seule (les images sont des fichiers webp à côté)
const morceaux = [];
let longueur = 0;
const vues = [];
const acc = [];
function ajouter(t, type, comp, cible, extra, pas) {
  while (longueur % 4) {
    morceaux.push(Buffer.alloc(1));
    longueur++;
  }
  const buf = Buffer.from(t.buffer, t.byteOffset, t.byteLength);
  vues.push({ buffer: 0, byteOffset: longueur, byteLength: buf.length, target: cible, ...(pas ? { byteStride: pas } : {}) });
  morceaux.push(buf);
  longueur += buf.length;
  const nc = { SCALAR: 1, VEC2: 2, VEC3: 3 }[type];
  acc.push({ bufferView: vues.length - 1, componentType: comp, count: pas ? buf.length / pas : t.length / nc, type, ...(extra ?? {}) });
  return acc.length - 1;
}
// quantification (KHR_mesh_quantization) : normales sur 8 bits, UV sur 16 bits
const Nq = new Int8Array(n2 * 4);
for (let v = 0; v < n2; v++) {
  const l = Math.hypot(N2[v * 3], N2[v * 3 + 1], N2[v * 3 + 2]) || 1;
  for (let a = 0; a < 3; a++) Nq[v * 4 + a] = Math.round((N2[v * 3 + a] / l) * 127);
}
let uvDansCarre = true;
for (const x of U2) if (x < 0 || x > 1) uvDansCarre = false;
const aP = ajouter(P2, 'VEC3', 5126, 34962, { min: mn2, max: mx2 });
const aN = ajouter(Nq, 'VEC3', 5120, 34962, { normalized: true }, 4);
const aU = uvDansCarre ? ajouter(Uint16Array.from(U2, (x) => Math.round(x * 65535)), 'VEC2', 5123, 34962, { normalized: true }) : ajouter(U2, 'VEC2', 5126, 34962);
const aI = ajouter(I2, 'SCALAR', I2 instanceof Uint16Array ? 5123 : 5125, 34963);
while (longueur % 4) {
  morceaux.push(Buffer.alloc(1));
  longueur++;
}
const out = {
  asset: { version: '2.0', generator: 'AES LIB GAME (meshoptimizer)' },
  extensionsUsed: ['KHR_mesh_quantization'],
  extensionsRequired: ['KHR_mesh_quantization'],
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ mesh: 0, name: 'vehicule' }],
  meshes: [{ name: 'vehicule', primitives: [{ attributes: { POSITION: aP, NORMAL: aN, TEXCOORD_0: aU }, indices: aI }] }],
  buffers: [{ byteLength: longueur }],
  bufferViews: vues,
  accessors: acc,
};
let js = Buffer.from(JSON.stringify(out));
const padJ = (4 - (js.length % 4)) % 4;
js = Buffer.concat([js, Buffer.alloc(padJ, 0x20)]);
const corps = Buffer.concat(morceaux);
const tete = Buffer.alloc(12);
tete.writeUInt32LE(0x46546c67, 0);
tete.writeUInt32LE(2, 4);
tete.writeUInt32LE(12 + 8 + js.length + 8 + corps.length, 8);
const hj = Buffer.alloc(8);
hj.writeUInt32LE(js.length, 0);
hj.writeUInt32LE(0x4e4f534a, 4);
const hb = Buffer.alloc(8);
hb.writeUInt32LE(corps.length, 0);
hb.writeUInt32LE(0x004e4942, 4);
writeFileSync(sortie, Buffer.concat([tete, hj, js, hb, corps]));
console.log(`  ${n2} sommets, taille ${mx2.map((v, a) => (v - mn2[a]).toFixed(2)).join(' x ')} m, ${(12 + 16 + js.length + corps.length) >> 10} Ko`);
