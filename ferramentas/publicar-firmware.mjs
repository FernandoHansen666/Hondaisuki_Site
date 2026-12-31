// Publica no site a atualização do firmware que já foi empacotada na pasta do firmware.
//
//   node ferramentas/publicar-firmware.mjs
//
// Não compila nem empacota nada e não tem chave nenhuma: só COPIA o .hds (firmware
// criptografado e assinado no PC do dono) e a ficha dele. O .hds pode ser público.
//
//   <firmware>/dist/versao.json          ficha da última versão empacotada
//   <firmware>/dist/update_<versao>.hds  o arquivo que a placa confere e instala
//
// Antes de copiar, confere que o .hds existe e que tamanho e SHA-256 batem com a ficha;
// se não baterem, para com erro e não copia nada. Depois apaga de site/firmware/ o que
// sobrou de versões anteriores (.hds antigos, e qualquer .bin ou manifest.json: o site
// nunca distribui firmware aberto) e atualiza site/versoes.json e a versão no index.html.
//
// Versão de teste (com sufixo, ex.: "0.4-teste") não vai para o site. Para conferir o
// script sem mexer no site, mande para outra pasta: --destino <pasta>.
//
//   HONDAISUKI_FIRMWARE  pasta do firmware (padrão: ../../Arduino/Civic_Image/Hondaisuki_Main)
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = join(RAIZ, "site");
const DOCS = resolve(RAIZ, "..", "..");                       // .../Documentos
const FIRMWARE = process.env.HONDAISUKI_FIRMWARE ?? join(DOCS, "Arduino", "Civic_Image", "Hondaisuki_Main");
const DIST = join(FIRMWARE, "dist");

const i = process.argv.indexOf("--destino");
const TESTE = i > 0;
const DESTINO = TESTE ? resolve(process.argv[i + 1] ?? "") : join(SITE, "firmware");

const parar = (msg) => { console.error(`ERRO: ${msg}\nNada foi copiado.`); process.exit(1); };
const mb = (n) => `${(n / 1048576).toFixed(2).replace(".", ",")} MB`;

// ---------- confere a ficha e o arquivo ----------
const fichaArq = join(DIST, "versao.json");
if (!existsSync(fichaArq)) parar(`não achei ${fichaArq}`);
let ficha;
try { ficha = JSON.parse(readFileSync(fichaArq, "utf8")); } catch (e) { parar(`versao.json inválido: ${e.message}`); }

const { versao, arquivo, tam, sha256, placa } = ficha;
if (typeof versao !== "string" || !/^\d+\.\d+/.test(versao)) parar(`"versao" inválida: ${versao}`);
if (typeof arquivo !== "string" || !/^[\w.-]+\.hds$/.test(arquivo)) parar(`"arquivo" inválido: ${arquivo}`);
if (!Number.isInteger(tam) || tam <= 0) parar(`"tam" inválido: ${tam}`);
if (typeof sha256 !== "string" || !/^[0-9a-f]{64}$/.test(sha256)) parar(`"sha256" inválido`);
if (typeof placa !== "string" || !placa) parar(`falta o campo "placa" (ex.: "hondaisuki-v1")`);
if (!TESTE && !/^\d+\.\d+(\.\d+)?$/.test(versao)) parar(`a versão "${versao}" é de teste; não vai para o site (use --destino <pasta> para conferir)`);

const hdsArq = join(DIST, arquivo);
if (!existsSync(hdsArq)) parar(`não achei ${hdsArq}`);
const dados = readFileSync(hdsArq);
if (dados.length !== tam) parar(`tamanho não bate: ficha ${tam}, arquivo ${dados.length}`);
const sha = createHash("sha256").update(dados).digest("hex");
if (sha !== sha256) parar(`SHA-256 não bate:\n  ficha   ${sha256}\n  arquivo ${sha}`);

// ---------- copia e limpa o que sobrou ----------
mkdirSync(DESTINO, { recursive: true });
copyFileSync(hdsArq, join(DESTINO, arquivo));
writeFileSync(join(DESTINO, "versao.json"), JSON.stringify(ficha, null, 2) + "\n");
for (const nome of readdirSync(DESTINO)) {
  const velho = (nome.endsWith(".hds") && nome !== arquivo) || nome.endsWith(".bin") || nome === "manifest.json";
  if (velho) { rmSync(join(DESTINO, nome)); console.log(`apagado ${nome}`); }
}
console.log(`copiado ${arquivo} (${mb(statSync(join(DESTINO, arquivo)).size)}) e versao.json para ${DESTINO}`);
if (TESTE) process.exit(0);

// ---------- versão mostrada no site ----------
const versoesArq = join(SITE, "versoes.json");
const versoes = existsSync(versoesArq) ? JSON.parse(readFileSync(versoesArq, "utf8")) : {};
versoes.fw = { versao, data: ficha.data ?? new Date().toISOString().slice(0, 10), tamanho: mb(tam) };
writeFileSync(versoesArq, JSON.stringify(versoes, null, 2) + "\n");

const indexArq = join(SITE, "index.html");
const html = readFileSync(indexArq, "utf8")
  .replace(/("softwareVersion":\s*")[^"]*"/, `$1${versao}"`)
  .replaceAll(/(data-v="fw\.versao">)[^<]*</g, `$1${versao}<`);
writeFileSync(indexArq, html);
console.log(`site/versoes.json e index.html na versão ${versao} ♥`);
