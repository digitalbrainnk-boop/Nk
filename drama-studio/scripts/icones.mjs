// Génère les icônes PNG de l'application à partir d'un SVG.
// Usage : node scripts/icones.mjs
import sharp from "sharp";
import { mkdirSync } from "node:fs";

const embleme = (echelle) => `
  <g transform="translate(256 256) scale(${echelle}) translate(-32 -34)">
    <defs>
      <linearGradient id="or" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f1d197"/><stop offset="1" stop-color="#c8954a"/>
      </linearGradient>
    </defs>
    <g transform="rotate(-12 20 14)">
      <rect x="17" y="8" width="30" height="7" rx="1.5" fill="url(#or)"/>
      <path d="M22 8l-3 7M29 8l-3 7M36 8l-3 7M43 8l-3 7" stroke="#09090b" stroke-width="2.2"/>
    </g>
    <rect x="19" y="17" width="26" height="40" rx="5" fill="none" stroke="url(#or)" stroke-width="3"/>
    <path d="M28.5 30.5v13l11-6.5z" fill="url(#or)"/>
  </g>`;

const fond = (arrondi) => `
  <defs>
    <radialGradient id="halo" cx="50%" cy="30%" r="75%">
      <stop offset="0" stop-color="#2a2116"/><stop offset="1" stop-color="#09090b"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" rx="${arrondi}" fill="url(#halo)"/>`;

const svg = (arrondi, echelle) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${fond(arrondi)}${embleme(echelle)}</svg>`);

mkdirSync("public/icons", { recursive: true });
const standard = svg(112, 6.2);
const masquable = svg(0, 4.6); // contenu dans la zone sûre (80 %)

await sharp(standard).resize(512).png().toFile("public/icons/icon-512.png");
await sharp(standard).resize(192).png().toFile("public/icons/icon-192.png");
await sharp(masquable).resize(512).png().toFile("public/icons/maskable-512.png");
await sharp(svg(0, 6.2)).resize(180).png().toFile("public/icons/apple-touch-icon.png");
console.log("Icônes générées.");
