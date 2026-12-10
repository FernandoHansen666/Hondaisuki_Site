// API do painel (ESP32): /api/v1 — contrato em docs/CONTRATO_API.md
import { Hono, type Context } from "hono";
import { modelo, suspeita } from "./modelos";
import {
  type Aparelho, type Env, agoraS, horaLocal, horaPainel, limite, novoToken, sha256,
} from "./util";

const MAX_CORPO = 8192;
const MAX_AMOSTRAS = 400;
const RE_ID = /^[0-9a-f]{8,16}$/;

type C = Context<Env>;
type Obj = Record<string, unknown>;

class Falha extends Error {
  constructor(public status: 400 | 401 | 404 | 413 | 429, public erro: string,
              msg: string, public espera = 0) {
    super(msg);
  }
}

export const api = new Hono<Env>();

api.onError((e, c) => {
  if (e instanceof Falha) {
    if (e.espera) c.header("Retry-After", String(e.espera));
    return c.json({ erro: e.erro, msg: e.message }, e.status);
  }
  console.error(e);
  return c.json({ erro: "erro_servidor", msg: "Falha no servidor" }, 500);
});
api.notFound((c) => c.json({ erro: "rota_desconhecida", msg: "Rota desconhecida" }, 404));

// ---------- leitura e validação ----------

async function corpo(c: C): Promise<Obj> {
  if (Number(c.req.header("content-length") ?? 0) > MAX_CORPO)
    throw new Falha(413, "grande_demais", "Corpo acima de 8 KB");
  const bytes = await c.req.arrayBuffer();
  if (bytes.byteLength > MAX_CORPO) throw new Falha(413, "grande_demais", "Corpo acima de 8 KB");
  try {
    const j = JSON.parse(new TextDecoder().decode(bytes));
    if (j && typeof j === "object" && !Array.isArray(j)) return j as Obj;
  } catch {}
  throw new Falha(400, "json_invalido", "Corpo nao e um objeto JSON");
}

const texto = (v: unknown, max: number, re?: RegExp): string | null =>
  typeof v === "string" && v.length > 0 && v.length <= max && (!re || re.test(v)) ? v : null;

const inteiro = (v: unknown, min: number, max: number): number | null =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null;

const numero = (v: unknown, min: number, max: number): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null;

const idPainel = (v: unknown): string | null =>
  typeof v === "string" && RE_ID.test(v.toLowerCase()) ? v.toLowerCase() : null;

function identidade(b: Obj) {
  const fw = texto(b.fw, 12);
  const perfil = texto(b.perfil, 24, /^[a-z0-9_]+$/);
  const nome = texto(b.nome, 20);
  if (!fw || !perfil || !nome)
    throw new Falha(400, "json_invalido", "fw, perfil ou nome invalido");
  return { fw, perfil, nome };
}

function itens(b: Obj, max: number): unknown[] {
  if (!Array.isArray(b.itens) || b.itens.length < 1 || b.itens.length > max)
    throw new Falha(400, "json_invalido", `itens deve ter de 1 a ${max} registros`);
  return b.itens;
}

// Diferença entre o relógio do servidor e o do painel, ou null se o painel
// não informou uma hora válida.
function desvio(b: Obj, fuso: string, agora: number): number | null {
  const p = horaPainel(b.agora, fuso);
  return p === null ? null : agora - p;
}

// Quando o fato aconteceu de verdade: hora do painel corrigida pelo desvio.
// Limitado ao intervalo [2020, agora] para um relógio maluco não bagunçar o histórico.
function quandoEst(hora: unknown, fuso: string, dv: number | null, agora: number): number {
  const p = horaPainel(hora, fuso);
  if (p === null) return agora;
  return Math.min(agora, Math.max(1577836800, p + (dv ?? 0)));
}

type Lote = { aceitos: string[]; rejeitados: { id: string; erro: string }[] };

// ---------- vínculo (sem token) ----------

api.post("/vinculo", async (c) => {
  const db = c.env.DB;
  const ip = c.req.header("cf-connecting-ip") ?? "local";
  const espera = await limite(db, `vinculo:${ip}`, 10);
  if (espera) throw new Falha(429, "muitas_requisicoes", "Muitas tentativas", espera);

  const b = await corpo(c);
  const codigo = (texto(b.codigo, 6) ?? "").toUpperCase();
  const chip = texto(b.aparelho, 16, /^[0-9a-fA-F]{12,16}$/)?.toLowerCase();
  const id = identidade(b);
  if (!chip) throw new Falha(400, "json_invalido", "aparelho invalido");

  const agora = agoraS();
  const cod = await db
    .prepare(
      `SELECT k.carro_id, k.usado_por, c.nome FROM codigos k JOIN carros c ON c.id = k.carro_id
       WHERE k.codigo = ? AND k.expira_em > ?`)
    .bind(codigo, agora)
    .first<{ carro_id: number; usado_por: string | null; nome: string }>();
  if (!cod || (cod.usado_por && cod.usado_por !== chip))
    throw new Falha(404, "codigo_invalido", "Codigo invalido ou vencido");

  const token = novoToken();
  await db.batch([
    // Um carro tem um painel ativo por vez: o anterior é desvinculado.
    db.prepare("UPDATE aparelhos SET token_hash = NULL, carro_id = NULL WHERE carro_id = ? AND chip <> ?")
      .bind(cod.carro_id, chip),
    db.prepare(
      `INSERT INTO aparelhos (chip, carro_id, token_hash, fw, perfil, nome, vinculado_em, visto_em)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7)
       ON CONFLICT (chip) DO UPDATE SET carro_id = ?2, token_hash = ?3, fw = ?4, perfil = ?5,
         nome = ?6, vinculado_em = ?7, visto_em = ?7`)
      .bind(chip, cod.carro_id, await sha256(token), id.fw, id.perfil, id.nome, agora),
    db.prepare("UPDATE codigos SET usado_por = ? WHERE codigo = ?").bind(chip, codigo),
  ]);
  return c.json({ token, carro: { id: cod.carro_id, nome: cod.nome } });
});

// ---------- daqui para baixo, só com token ----------

api.use("*", async (c, next) => {
  const m = /^Bearer (\S{1,64})$/.exec(c.req.header("authorization") ?? "");
  const ap = m && await c.env.DB
    .prepare(
      `SELECT a.id, a.chip, a.carro_id, c.nome AS carro_nome, c.modelo, u.fuso
       FROM aparelhos a JOIN carros c ON c.id = a.carro_id JOIN usuarios u ON u.id = c.usuario_id
       WHERE a.token_hash = ?`)
    .bind(await sha256(m[1]))
    .first<Aparelho>();
  if (!ap) throw new Falha(401, "token_invalido", "Painel desvinculado");
  const espera = await limite(c.env.DB, `painel:${ap.id}`, 120);
  if (espera) throw new Falha(429, "muitas_requisicoes", "Limite de uso", espera);
  c.set("aparelho", ap);
  await next();
});

api.put("/aparelho", async (c) => {
  const ap = c.get("aparelho");
  const id = identidade(await corpo(c));
  const agora = agoraS();
  await c.env.DB
    .prepare("UPDATE aparelhos SET fw = ?, perfil = ?, nome = ?, visto_em = ? WHERE id = ?")
    .bind(id.fw, id.perfil, id.nome, agora, ap.id)
    .run();
  return c.json({
    carro: { id: ap.carro_id, nome: ap.carro_nome },
    hora: horaLocal(ap.fuso, agora),
  });
});

api.delete("/aparelho", async (c) => {
  await c.env.DB
    .prepare("UPDATE aparelhos SET token_hash = NULL, carro_id = NULL WHERE id = ?")
    .bind(c.get("aparelho").id)
    .run();
  return c.json({ ok: true });
});

api.post("/viagens", async (c) => {
  const ap = c.get("aparelho");
  const b = await corpo(c);
  const agora = agoraS();
  const dv = desvio(b, ap.fuso, agora);
  const mod = modelo(ap.modelo);
  const r: Lote = { aceitos: [], rejeitados: [] };
  const gravar: D1PreparedStatement[] = [];

  for (const bruto of itens(b, 10)) {
    const v = (bruto && typeof bruto === "object" ? bruto : {}) as Obj;
    const id = idPainel(v.id);
    if (!id) continue; // sem id não há como responder por ele
    const dur = inteiro(v.dur_s, 0, 172800);
    const vmax = inteiro(v.vmax, 0, 250);
    const rpm = inteiro(v.rpm_max, 0, 12000);
    const ect = inteiro(v.ect_max, -40, 150);
    const dist = numero(v.dist_km, 0, 2000);
    const z100 = v.z100 == null ? null : numero(v.z100, 2, 60);
    const kml = v.kml == null ? null : numero(v.kml, 0.1, 40);
    const defeito = dur === null || vmax === null || rpm === null || ect === null || dist === null
      || (v.z100 != null && z100 === null) || (v.kml != null && kml === null);
    if (defeito) {
      r.rejeitados.push({ id, erro: "valor_invalido" });
      continue;
    }
    const motivo = suspeita(mod, { z100, vmax, rpm_max: rpm, dist_km: dist });
    gravar.push(c.env.DB
      .prepare(
        `INSERT OR IGNORE INTO viagens (aparelho_id, pid, carro_id, inicio_painel, dur_s, z100, vmax,
           rpm_max, ect_max, dist_km, kml, recebido_em, desvio_s, quando_est, status, motivo)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(ap.id, id, ap.carro_id, texto(v.inicio, 19), dur, z100, vmax, rpm, ect, dist, kml,
        agora, dv, quandoEst(v.inicio, ap.fuso, dv, agora), motivo ? "suspeita" : "ok", motivo));
    r.aceitos.push(id);
  }
  if (gravar.length) await c.env.DB.batch(gravar);
  return c.json(r);
});

// Confere só a forma do trecho (serve para o gráfico, não para antifraude).
function trechoValido(t: unknown): Obj | null {
  if (!t || typeof t !== "object") return null;
  const o = t as Obj;
  const hz = inteiro(o.hz, 1, 10);
  const vetor = (v: unknown, max: number) =>
    Array.isArray(v) && v.length >= 2 && v.length <= MAX_AMOSTRAS
    && v.every((x) => inteiro(x, 0, max) !== null);
  if (hz === null || !vetor(o.vel, 300) || !vetor(o.rpm, 12000) || !vetor(o.tps, 100)) return null;
  const n = (o.vel as number[]).length;
  if ((o.rpm as number[]).length !== n || (o.tps as number[]).length !== n) return null;
  const pre = inteiro(o.pre, 0, n - 1);
  if (pre === null) return null;
  return { hz, pre, vel: o.vel, rpm: o.rpm, tps: o.tps };
}

api.post("/arrancadas", async (c) => {
  const ap = c.get("aparelho");
  const b = await corpo(c);
  const agora = agoraS();
  const dv = desvio(b, ap.fuso, agora);
  const mod = modelo(ap.modelo);
  const r: Lote = { aceitos: [], rejeitados: [] };
  const gravar: D1PreparedStatement[] = [];

  for (const bruto of itens(b, 3)) {
    const a = (bruto && typeof bruto === "object" ? bruto : {}) as Obj;
    const id = idPainel(a.id);
    if (!id) continue;
    const z100 = numero(a.z100, 2, 60);
    if (z100 === null) {
      r.rejeitados.push({ id, erro: "valor_invalido" });
      continue;
    }
    let trecho: Obj | null = null;
    if (a.trecho != null && !(trecho = trechoValido(a.trecho))) {
      r.rejeitados.push({ id, erro: "trecho_invalido" });
      continue;
    }
    const motivo = suspeita(mod, { z100 });
    gravar.push(c.env.DB
      .prepare(
        `INSERT OR IGNORE INTO arrancadas (aparelho_id, pid, carro_id, viagem_pid, quando_painel, z100,
           trecho, recebido_em, desvio_s, quando_est, status, motivo)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(ap.id, id, ap.carro_id, idPainel(a.viagem), texto(a.quando, 19), z100,
        trecho ? JSON.stringify(trecho) : null, agora, dv,
        quandoEst(a.quando, ap.fuso, dv, agora), motivo ? "suspeita" : "ok", motivo));
    r.aceitos.push(id);
  }
  if (gravar.length) await c.env.DB.batch(gravar);
  return c.json(r);
});
