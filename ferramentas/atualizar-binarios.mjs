// Atualiza o firmware que o site distribui (para o webflasher).
//
//   node ferramentas/atualizar-binarios.mjs
//
// O app vai para a Google Play: o site não distribui mais o APK.
//
// Firmware: compila a pasta do firmware com o arduino-cli (ESP32, Huge APP), junta
// bootloader + partições + boot_app0 + programa num único .bin com o esptool do core
// e escreve site/firmware/manifest.json no formato do ESP Web Tools.
// Não altera nada na pasta do firmware: a compilação acontece numa pasta temporária.
//
// Caminhos podem ser trocados por variáveis de ambiente:
//   HONDAISUKI_FIRMWARE  pasta do sketch (padrão: ../../Arduino/Civic_Image/Hondaisuki_Main)
//   ARDUINO_CLI          executável do arduino-cli (padrão: "arduino-cli" no PATH)
//   ARDUINO_LIBS         pasta das bibliotecas (padrão: Documentos/Arduino/libraries)
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = join(RAIZ, "site");
const DOCS = resolve(RAIZ, "..", "..");                       // .../Documentos
const FIRMWARE = process.env.HONDAISUKI_FIRMWARE ?? join(DOCS, "Arduino", "Civic_Image", "Hondaisuki_Main");
const CLI = process.env.ARDUINO_CLI ?? "arduino-cli";
const LIBS = process.env.ARDUINO_LIBS ?? join(DOCS, "Arduino", "libraries");
const CORE = join(process.env.LOCALAPPDATA ?? "", "Arduino15", "packages", "esp32");
const FQBN = "esp32:esp32:esp32:PartitionScheme=huge_app";

const versoesArq = join(SITE, "versoes.json");
const versoes = existsSync(versoesArq) ? JSON.parse(readFileSync(versoesArq, "utf8")) : {};
const hoje = new Date().toISOString().slice(0, 10);
const mb = (n) => `${(n / 1048576).toFixed(2).replace(".", ",")} MB`;

function rodar(exe, args) {
  console.log(">", exe, args.join(" "));
  execFileSync(exe, args, { stdio: "inherit" });
}

// Versão mais nova entre os nomes "algo-1.2.3.ext".
function maisNovo(arquivos) {
  const v = (s) => s.match(/(\d+)\.(\d+)\.(\d+)/)?.slice(1).map(Number) ?? [0, 0, 0];
  return arquivos.sort((a, b) => {
    const [x, y] = [v(a), v(b)];
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  }).at(-1);
}

// ---------- firmware ----------
const ino = readFileSync(join(FIRMWARE, "Hondaisuki_Main.ino"), "utf8");
const versao = ino.match(/#define\s+FW_VERSAO\s+"([^"]+)"/)?.[1];
if (!versao) throw new Error("FW_VERSAO não encontrado em Hondaisuki_Main.ino");

const tmp = mkdtempSync(join(tmpdir(), "hondaisuki-fw-"));
try {
  rodar(CLI, ["compile", "-b", FQBN, "--libraries", LIBS,
    "--build-path", join(tmp, "build"), "--output-dir", join(tmp, "out"), FIRMWARE]);

  const esptoolDir = join(CORE, "tools", "esptool_py");
  const esptool = join(esptoolDir, maisNovo(readdirSync(esptoolDir)), "esptool.exe");
  const coreDir = join(CORE, "hardware", "esp32");
  const bootApp0 = join(coreDir, maisNovo(readdirSync(coreDir)), "tools", "partitions", "boot_app0.bin");
  const saida = join(SITE, "firmware", "hondaisuki.bin");
  const o = (n) => join(tmp, "out", `Hondaisuki_Main.ino.${n}`);

  rodar(esptool, ["--chip", "esp32", "merge_bin", "-o", saida,
    "--flash_mode", "dio", "--flash_freq", "80m", "--flash_size", "4MB",
    "0x1000", o("bootloader.bin"), "0x8000", o("partitions.bin"),
    "0xe000", bootApp0, "0x10000", o("bin")]);

  writeFileSync(join(SITE, "firmware", "manifest.json"), JSON.stringify({
    name: "Hondaisuki",
    version: versao,
    new_install_prompt_erase: true,
    builds: [{ chipFamily: "ESP32", parts: [{ path: "hondaisuki.bin", offset: 0 }] }],
  }, null, 2) + "\n");
  versoes.fw = { versao, data: hoje, tamanho: mb(statSync(saida).size) };
  console.log(`firmware ${versao} pronto`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

delete versoes.app;
writeFileSync(versoesArq, JSON.stringify(versoes, null, 2) + "\n");
console.log("site/versoes.json atualizado ♥");
