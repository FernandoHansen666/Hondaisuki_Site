// Painel de mentira: faz o papel do ESP32 para testar a plataforma sem o carro.
//
//   node scripts/painel-falso.mjs CODIGO [endereco]
//
// CODIGO é o código de vínculo gerado no site (garagem > carro > "Vincular painel").
// Na primeira vez troca o código por um token e guarda em .painel-falso.json;
// nas próximas pode rodar sem código. Cada execução envia 2 viagens e 1 arrancada.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const [codigo, base = "http://127.0.0.1:8787"] = process.argv.slice(2);
const ARQ = ".painel-falso.json";
const estado = existsSync(ARQ) ? JSON.parse(readFileSync(ARQ, "utf8")) : {};
estado.aparelho ??= randomBytes(6).toString("hex");

const id = () => randomBytes(6).toString("hex");
const hora = (d = new Date()) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
const identidade = { fw: "0.4", perfil: "civic98_p2e", nome: "Civic 98 do Fe" };

async function chamar(metodo, rota, corpo) {
  const r = await fetch(`${base}/api/v1${rota}`, {
    method: metodo,
    redirect: "manual",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "Hondaisuki/0.4",
      ...(estado.token ? { Authorization: `Bearer ${estado.token}` } : {}),
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  console.log(metodo, rota, "->", r.status, JSON.stringify(j));
  if (r.status === 401) {
    delete estado.token;
    writeFileSync(ARQ, JSON.stringify(estado));
    console.log("desvinculado: gere um código novo no site");
    process.exit(1);
  }
  if (!r.ok) process.exit(1);
  return j;
}

// Curva sintética de 0 a 100 a 5 Hz, com 2 s parado antes e 2 s depois.
function trecho(z100) {
  const hz = 5, pre = 10, vel = [], rpm = [], tps = [];
  const trocas = [0, 48, 85, 130]; // km/h em que cada marcha entra
  const n = pre + Math.round(z100 * hz) + 10;
  for (let i = 0; i < n; i++) {
    const t = (i - pre) / hz;
    const v = t <= 0 ? 0 : Math.round(100 * Math.pow(t / z100, 0.8));
    const marcha = trocas.findLastIndex((x) => v >= x);
    vel.push(v);
    rpm.push(t <= 0 ? 900 + (i > 6 ? 2500 : 0) : Math.round(3200 + ((v - trocas[marcha]) / 50) * 3600));
    tps.push(i > 6 ? 100 : 0);
  }
  return { hz, pre, vel, rpm, tps };
}

if (!estado.token) {
  if (!codigo) {
    console.log("uso: node scripts/painel-falso.mjs CODIGO [endereco]");
    process.exit(1);
  }
  const r = await chamar("POST", "/vinculo", {
    codigo, aparelho: estado.aparelho, ...identidade, agora: hora(),
  });
  estado.token = r.token;
  writeFileSync(ARQ, JSON.stringify(estado));
}

await chamar("PUT", "/aparelho", { ...identidade, agora: hora() });

const ontem = new Date(Date.now() - 26 * 3600 * 1000);
const z100 = Math.round((9.5 + Math.random() * 3) * 10) / 10;
const viagemComArrancada = id();
await chamar("POST", "/viagens", {
  agora: hora(),
  itens: [
    { id: id(), inicio: hora(ontem), dur_s: 1500, z100: null, vmax: 92, rpm_max: 5200,
      ect_max: 91, dist_km: 18.4, kml: 12.9 },
    { id: viagemComArrancada, inicio: hora(new Date(Date.now() - 3600 * 1000)), dur_s: 2710, z100,
      vmax: 128, rpm_max: 6900, ect_max: 94, dist_km: 31.6, kml: 11.2 },
  ],
});
await chamar("POST", "/arrancadas", {
  agora: hora(),
  itens: [{ id: id(), viagem: viagemComArrancada, quando: hora(new Date(Date.now() - 1800 * 1000)),
            z100, trecho: trecho(z100) }],
});
console.log("enviado ♥");
