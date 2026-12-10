// Teste de ponta a ponta contra o servidor local (npm run dev em outro terminal):
//   node scripts/teste.mjs [endereco]
// Cria uma conta e um carro pelo site, vincula um painel de mentira e confere o
// contrato da API (reenvio, rejeições, erros, desvínculo) e as páginas.
import { randomBytes } from "node:crypto";

const base = process.argv[2] ?? "http://127.0.0.1:8787";
const sufixo = randomBytes(3).toString("hex");
let cookie = "";
let falhas = 0;

function confere(nome, ok, extra = "") {
  console.log(ok ? "  ok   " : "  FALHA", nome, ok ? "" : extra);
  if (!ok) falhas++;
}

async function site(metodo, rota, campos, comoArquivo) {
  const headers = { Origin: base, Cookie: cookie };
  let body;
  if (comoArquivo) {
    body = new FormData();
    body.set("foto", new File([comoArquivo], "foto.jpg", { type: "image/jpeg" }));
  } else if (campos) {
    body = new URLSearchParams(campos);
  }
  const r = await fetch(base + rota, { method: metodo, headers, body, redirect: "manual" });
  const novo = r.headers.get("set-cookie");
  if (novo) cookie = novo.split(";")[0];
  return { status: r.status, local: r.headers.get("location"), texto: await r.text() };
}

async function painel(metodo, rota, corpo, token, cru) {
  const r = await fetch(`${base}/api/v1${rota}`, {
    method: metodo, redirect: "manual",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: cru ?? (corpo ? JSON.stringify(corpo) : undefined),
  });
  return { status: r.status, j: await r.json().catch(() => null), tamanho: Number(r.headers.get("content-length")) };
}

const agora = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 19); // Brasília
const ident = { fw: "0.4", perfil: "civic98_p2e", nome: "Civic 98 do Fe" };
const chip = randomBytes(6).toString("hex");
const viagem = (id, mais = {}) => ({
  id, inicio: agora(), dur_s: 1800, z100: 11.4, vmax: 118, rpm_max: 6900, ect_max: 94,
  dist_km: 31.6, kml: 12.3, ...mais,
});

console.log("site: conta e garagem");
let r = await site("POST", "/cadastrar", { apelido: `Teste ${sufixo}`, email: `t${sufixo}@exemplo.test`, senha: "senha-de-teste" });
confere("cadastro redireciona para a garagem", r.status === 302 && r.local === "/garagem", `${r.status} ${r.local}`);
r = await site("POST", "/garagem/novo", { nome: `Civic ${sufixo}`, modelo: "civic_ek", ano: "1998", descricao: "D16Y8" });
const carro = r.local?.match(/\/garagem\/(\d+)/)?.[1];
confere("carro criado", !!carro, `${r.status} ${r.local}`);
await site("POST", `/garagem/${carro}/codigo`);
r = await site("GET", `/garagem/${carro}`);
const codigo = r.texto.match(/class="codigo">([A-Z0-9]{6})</)?.[1];
confere("código de vínculo aparece na página", !!codigo);
r = await site("POST", "/garagem/novo", { nome: "x" }, null);
const semOrigem = await fetch(base + "/sair", { method: "POST", headers: { Origin: "https://outro.test", "Content-Type": "application/x-www-form-urlencoded" }, redirect: "manual" });
confere("formulário vindo de outro site é barrado (CSRF)", semOrigem.status === 403, String(semOrigem.status));

console.log("api: vínculo");
r = await painel("POST", "/vinculo", { codigo: "ZZZZZZ", aparelho: chip, ...ident, agora: agora() });
confere("código errado -> 404 codigo_invalido", r.status === 404 && r.j?.erro === "codigo_invalido");
r = await painel("POST", "/vinculo", { codigo: codigo.toLowerCase(), aparelho: chip, ...ident, agora: agora() });
confere("código certo (em minúsculas) -> token", r.status === 200 && /^hdk_/.test(r.j?.token ?? ""), JSON.stringify(r.j));
const tokenVelho = r.j.token;
r = await painel("POST", "/vinculo", { codigo, aparelho: chip, ...ident, agora: agora() });
confere("repetir o vínculo com o mesmo aparelho -> token novo", r.status === 200 && r.j.token !== tokenVelho);
const token = r.j.token;
r = await painel("PUT", "/aparelho", { ...ident, agora: agora() }, tokenVelho);
confere("token anterior deixa de valer -> 401", r.status === 401 && r.j?.erro === "token_invalido");
r = await painel("POST", "/vinculo", { codigo, aparelho: randomBytes(6).toString("hex"), ...ident, agora: agora() });
confere("código já usado por outro aparelho -> 404", r.status === 404);

console.log("api: envio");
r = await painel("PUT", "/aparelho", { ...ident, agora: agora() }, token);
confere("PUT /aparelho devolve carro e hora", r.status === 200 && r.j.carro.id === Number(carro) && /^\d{4}-\d\d-\d\dT/.test(r.j.hora), JSON.stringify(r.j));
confere("hora do servidor bate com Brasília", Math.abs(Date.parse(r.j.hora + "Z") - Date.parse(agora() + "Z")) < 5000, r.j.hora);
const a = randomBytes(6).toString("hex"), b = randomBytes(6).toString("hex"), ruim = randomBytes(6).toString("hex"), louco = randomBytes(6).toString("hex");
r = await painel("POST", "/viagens", { agora: agora(), itens: [viagem(a), viagem(b, { z100: null, vmax: 92 }), viagem(ruim, { vmax: 900 }), viagem(louco, { z100: 2.5, vmax: 140 })] }, token);
confere("lote: 3 aceitos, 1 rejeitado por valor", r.status === 200 && r.j.aceitos.length === 3 && r.j.rejeitados[0]?.id === ruim && r.j.rejeitados[0]?.erro === "valor_invalido", JSON.stringify(r.j));
confere("resposta pequena (< 1 KB)", JSON.stringify(r.j).length < 1024);
r = await painel("POST", "/viagens", { agora: agora(), itens: [viagem(a), viagem(b)] }, token);
confere("reenvio é aceito de novo", r.status === 200 && r.j.aceitos.length === 2);
// Relógio do painel 3 dias atrasado: a viagem deve cair em "agora" mesmo assim.
const atrasado = new Date(Date.now() - 3 * 3600 * 1000 - 3 * 86400 * 1000).toISOString().slice(0, 19);
r = await painel("POST", "/viagens", { agora: atrasado, itens: [viagem(randomBytes(6).toString("hex"), { inicio: atrasado, z100: null, vmax: 60, dist_km: 2 })] }, token);
confere("relógio atrasado é aceito", r.status === 200 && r.j.aceitos.length === 1);

const n = 80, vel = [], rpm = [], tps = [];
for (let i = 0; i < n; i++) { const t = Math.max(0, (i - 10) / 5); vel.push(Math.min(112, Math.round(t * 8.8))); rpm.push(900 + ((i * 310) % 5800)); tps.push(i > 8 ? 100 : 0); }
const arr = randomBytes(6).toString("hex"), arrRuim = randomBytes(6).toString("hex");
r = await painel("POST", "/arrancadas", { agora: agora(), itens: [
  { id: arr, viagem: a, quando: agora(), z100: 11.4, trecho: { hz: 5, pre: 10, vel, rpm, tps } },
  { id: arrRuim, viagem: a, quando: agora(), z100: 11.4, trecho: { hz: 5, pre: 10, vel, rpm: rpm.slice(1), tps } },
] }, token);
confere("arrancada com trecho aceita; trecho torto rejeitado", r.status === 200 && r.j.aceitos[0] === arr && r.j.rejeitados[0]?.erro === "trecho_invalido", JSON.stringify(r.j));

console.log("api: erros");
r = await painel("POST", "/viagens", null, token, "{isto nao e json");
confere("JSON quebrado -> 400", r.status === 400 && r.j?.erro === "json_invalido");
r = await painel("POST", "/viagens", { agora: agora(), itens: [] }, token);
confere("lote vazio -> 400", r.status === 400);
r = await painel("POST", "/viagens", null, token, JSON.stringify({ lixo: "x".repeat(9000) }));
confere("corpo de 9 KB -> 413", r.status === 413 && r.j?.erro === "grande_demais", String(r.status));
r = await painel("POST", "/viagens", { itens: [viagem(a)] }, "hdk_inventado");
confere("token inventado -> 401", r.status === 401);
r = await painel("GET", "/nada", null, token);
confere("rota desconhecida -> 404 em JSON", r.status === 404 && r.j?.erro === "rota_desconhecida");
r = await painel("POST", "/viagens/", { itens: [viagem(a)] }, token);
confere("barra no fim não redireciona", r.status === 404, String(r.status));

console.log("site: páginas");
r = await site("GET", `/carro/${carro}`);
confere("perfil mostra o 0 a 100 (11,4) e o gráfico", r.status === 200 && r.texto.includes("11,4") && r.texto.includes("<polyline"), String(r.status));
confere("marca absurda (2,5 s) fica em análise, fora do melhor tempo", r.texto.includes("em análise") && !r.texto.includes("<b>2,5</b>"));
r = await site("GET", "/rankings?tipo=z100&modelo=civic_ek");
confere("ranking de 0 a 100 lista o carro com 11,4 s", r.texto.includes(`Civic ${sufixo}`) && r.texto.includes("11,4 s"));
r = await site("GET", "/rankings?tipo=vmax");
confere("ranking de velocidade lista 118 km/h (não os 140 da viagem suspeita)", r.texto.includes(`Civic ${sufixo}`) && r.texto.includes("118 km/h"));
r = await site("GET", "/rankings?tipo=km");
confere("km rodados é privado por padrão", !r.texto.includes(`Civic ${sufixo}`));
const jpeg = new Uint8Array(2000); jpeg.set([0xff, 0xd8, 0xff, 0xe0]);
r = await site("POST", `/garagem/${carro}/foto`, null, jpeg);
confere("foto enviada", r.local?.endsWith("m=foto"), r.local);
const foto = await fetch(`${base}/foto/${carro}`);
confere("foto servida como JPEG", foto.status === 200 && foto.headers.get("content-type") === "image/jpeg" && (await foto.arrayBuffer()).byteLength === 2000);
const anonimo = await fetch(`${base}/garagem`, { redirect: "manual" });
confere("garagem exige login", anonimo.status === 302);

console.log("desvínculo e limpeza");
await site("POST", `/garagem/${carro}/desvincular`);
r = await painel("PUT", "/aparelho", { ...ident, agora: agora() }, token);
confere("desvinculado pelo site -> 401", r.status === 401);
r = await site("POST", "/conta/excluir", { senha: "senha-de-teste" });
confere("conta apagada", r.status === 302 && r.local === "/");
const sumiu = await fetch(`${base}/carro/${carro}`);
confere("carro some junto com a conta", sumiu.status === 404, String(sumiu.status));

console.log(falhas ? `\n${falhas} FALHA(S)` : "\ntudo certo ♥");
process.exit(falhas ? 1 : 0);
