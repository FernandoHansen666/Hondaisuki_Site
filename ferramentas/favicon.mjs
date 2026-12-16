// Gera os ícones do site a partir de um desenho de 16x16 em pixel art:
// placa rosa com os cantos cortados (como os botões do site) e um coração escuro.
//
//   node ferramentas/favicon.mjs
//
// Saída em site/: favicon.ico (16, 32, 48), favicon.svg, icone-192.png, icone-512.png
// e apple-touch-icon.png. O Google pede ícone com URL própria e tamanho múltiplo de 48 px.
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = resolve(dirname(fileURLToPath(import.meta.url)), "..", "site");

const CORACAO = [
  ".XX..XX.",
  "XXXXXXXX",
  "XXXXXXXX",
  ".XXXXXX.",
  "..XXXX..",
  "...XX...",
];
const CORTE = 3; // pixels cortados nos cantos superior esquerdo e inferior direito

// 0 = transparente, 1 = rosa, 2 = escuro
function cor(x, y) {
  if (x + y < CORTE || (15 - x) + (15 - y) < CORTE) return 0;
  const cx = x - 4, cy = y - 5;
  if (cy >= 0 && cy < CORACAO.length && CORACAO[cy][cx] === "X") return 2;
  return 1;
}
const RGBA = [[0, 0, 0, 0], [0xff, 0x7e, 0xb9, 255], [0x0b, 0x07, 0x10, 255]];

// ---------- PNG RGBA ----------
const crcTab = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => { let c = ~0; for (const b of buf) c = crcTab[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
function pedaco(tipo, dados) {
  const t = Buffer.concat([Buffer.from(tipo), dados]);
  const tam = Buffer.alloc(4); tam.writeUInt32BE(dados.length);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(t));
  return Buffer.concat([tam, t, c]);
}
function png(lado) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(lado, 0); ihdr.writeUInt32BE(lado, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8 bits, RGBA
  const linha = lado * 4 + 1;
  const cru = Buffer.alloc(linha * lado);
  for (let y = 0; y < lado; y++)
    for (let x = 0; x < lado; x++) {
      const px = RGBA[cor(Math.floor(x * 16 / lado), Math.floor(y * 16 / lado))];
      Buffer.from(px).copy(cru, y * linha + 1 + x * 4);
    }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pedaco("IHDR", ihdr),
    pedaco("IDAT", deflateSync(cru, { level: 9 })),
    pedaco("IEND", Buffer.alloc(0)),
  ]);
}

// ---------- ICO com PNGs dentro ----------
function ico(lados) {
  const imgs = lados.map(png);
  const cab = Buffer.alloc(6 + 16 * imgs.length);
  cab.writeUInt16LE(0, 0); cab.writeUInt16LE(1, 2); cab.writeUInt16LE(imgs.length, 4);
  let pos = cab.length;
  imgs.forEach((img, i) => {
    const e = 6 + 16 * i;
    cab[e] = lados[i] % 256; cab[e + 1] = lados[i] % 256;
    cab.writeUInt16LE(1, e + 4); cab.writeUInt16LE(32, e + 6);
    cab.writeUInt32LE(img.length, e + 8); cab.writeUInt32LE(pos, e + 12);
    pos += img.length;
  });
  return Buffer.concat([cab, ...imgs]);
}

// ---------- SVG (um retângulo por trecho de pixels iguais) ----------
function svg() {
  const caminhos = { 1: "", 2: "" };
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16;) {
      const c = cor(x, y); let fim = x;
      while (fim < 16 && cor(fim, y) === c) fim++;
      if (c) caminhos[c] += `M${x} ${y}h${fim - x}v1h-${fim - x}z`;
      x = fim;
    }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">` +
    `<path fill="#ff7eb9" d="${caminhos[1]}"/><path fill="#0b0710" d="${caminhos[2]}"/></svg>\n`;
}

writeFileSync(join(SITE, "favicon.ico"), ico([16, 32, 48]));
writeFileSync(join(SITE, "favicon.svg"), svg());
writeFileSync(join(SITE, "icone-192.png"), png(192));
writeFileSync(join(SITE, "icone-512.png"), png(512));
writeFileSync(join(SITE, "apple-touch-icon.png"), png(192));
console.log("ícones gerados em", SITE);
