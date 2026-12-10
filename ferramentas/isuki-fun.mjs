// Copia a Isuki do Modo Fun (src/isuki_fun.h do firmware) para o site:
//   site/isuki-fun.js     quadros 128x64 em base64, por humor (o site anima)
//   site/img/*.png        os mesmos quadros como imagem (sem JavaScript e para compartilhar)
// Só lê o firmware; nada é escrito lá.
//
//   node ferramentas/isuki-fun.mjs
//
// Variável de ambiente: HONDAISUKI_FIRMWARE (pasta do sketch).
import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DOCS = resolve(RAIZ, "..", "..");
const FIRMWARE = process.env.HONDAISUKI_FIRMWARE ?? join(DOCS, "Arduino", "Civic_Image", "Hondaisuki_Main");
const SITE = join(RAIZ, "site");

const h = readFileSync(join(FIRMWARE, "src", "isuki_fun.h"), "utf8");

// const unsigned char nome[] PROGMEM = { 0x00, ... };
const bitmaps = {};
for (const m of h.matchAll(/const unsigned char (\w+)\[\] PROGMEM = \{([^}]*)\}/g)) {
  const bytes = Buffer.from(m[2].match(/0x[0-9a-f]{2}/gi).map((x) => parseInt(x, 16)));
  if (bytes.length !== 1024) throw new Error(`${m[1]}: ${bytes.length} bytes (esperado 1024 = 128x64)`);
  bitmaps[m[1]] = bytes;
}
// const unsigned char *const fun_q_tenso[] PROGMEM = { fun_tensao, fun_tensao2 };
const humores = {};
for (const m of h.matchAll(/fun_q_(\w+)\[\]\s*PROGMEM = \{([^}]*)\}/g))
  humores[m[1]] = m[2].split(",").map((s) => s.trim()).filter(Boolean);

const ORDEM = ["tedio", "normal", "tenso", "race", "kawaii", "choro"];   // mesma ordem do firmware
for (const n of ORDEM) if (!humores[n]) throw new Error(`humor ${n} não achado em isuki_fun.h`);

const js = ORDEM.map((n) => `  ${n}: [${humores[n].map((b) => `"${bitmaps[b].toString("base64")}"`).join(",\n    ")}]`);
writeFileSync(join(SITE, "isuki-fun.js"),
  "// Gerado por ferramentas/isuki-fun.mjs a partir de src/isuki_fun.h do firmware. Não edite à mão.\n" +
  "// Quadros 128x64, 1 bit por pixel, linha a linha (bit mais alto = pixel da esquerda).\n" +
  `const ISUKI_FUN = {\n${js.join(",\n")}\n};\n`);

// ---------- PNG de 1 bit com paleta (fundo, rosa) ----------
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
// aceso(x, y) -> bool
function png(larg, alt, aceso) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(larg, 0); ihdr.writeUInt32BE(alt, 4);
  ihdr[8] = 1; ihdr[9] = 3;                                   // 1 bit, paleta
  const porLinha = Math.ceil(larg / 8);
  const cru = Buffer.alloc((porLinha + 1) * alt);
  for (let y = 0; y < alt; y++) for (let x = 0; x < larg; x++)
    if (aceso(x, y)) cru[y * (porLinha + 1) + 1 + (x >> 3)] |= 0x80 >> (x & 7);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pedaco("IHDR", ihdr),
    pedaco("PLTE", Buffer.from([0x0b, 0x07, 0x10, 0xff, 0x7e, 0xb9])),
    pedaco("IDAT", deflateSync(cru, { level: 9 })),
    pedaco("IEND", Buffer.alloc(0)),
  ]);
}
const pixel = (bm, x, y) => (bm[y * 16 + (x >> 3)] >> (7 - (x & 7))) & 1;

const ARQUIVO = { tedio: "tedio", normal: "normal", tenso: "tensao", race: "race", kawaii: "kawaii", choro: "choro" };
for (const n of ORDEM) {
  const bm = bitmaps[humores[n][0]];
  writeFileSync(join(SITE, "img", `humor-${ARQUIVO[n]}.png`), png(128, 64, (x, y) => pixel(bm, x, y)));
}
const heroi = bitmaps[humores.tedio[0]];
writeFileSync(join(SITE, "img", "isuki-heroi.png"), png(128, 64, (x, y) => pixel(heroi, x, y)));

// imagem de compartilhar 1200x630: o quadro normal ampliado 8x, no meio
const comp = bitmaps[humores.normal[0]], ESC = 8, X0 = (1200 - 128 * ESC) / 2, Y0 = (630 - 64 * ESC) / 2;
writeFileSync(join(SITE, "img", "compartilhar.png"), png(1200, 630, (x, y) => {
  const px = Math.floor((x - X0) / ESC), py = Math.floor((y - Y0) / ESC);
  return px >= 0 && px < 128 && py >= 0 && py < 64 && pixel(comp, px, py);
}));

console.log(`ok: ${Object.keys(bitmaps).length} quadros, ${ORDEM.length} humores -> site/isuki-fun.js e site/img/`);
