// Tipos compartilhados, criptografia, horas e limite de uso.

export type Usuario = {
  id: number;
  email: string;
  apelido: string;
  fuso: string;
  admin: number;
};

export type Aparelho = {
  id: number;
  chip: string;
  carro_id: number;
  carro_nome: string;
  modelo: string;
  fuso: string;
};

export type Env = {
  Bindings: { DB: D1Database };
  Variables: { usuario: Usuario | null; aparelho: Aparelho };
};

export const agoraS = () => Math.floor(Date.now() / 1000);

// ---------- criptografia ----------

const b64 = (b: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer)));
const deB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function sha256(texto: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export function aleatorio(n: number, alfabeto: string): string {
  // Rejeita bytes fora do múltiplo do alfabeto para não enviesar o sorteio.
  const teto = 256 - (256 % alfabeto.length);
  let s = "";
  while (s.length < n) {
    for (const b of crypto.getRandomValues(new Uint8Array(n * 2))) {
      if (b < teto && s.length < n) s += alfabeto[b % alfabeto.length];
    }
  }
  return s;
}

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
export const novoToken = () => "hdk_" + aleatorio(32, BASE62);
export const novoSegredo = () => aleatorio(40, BASE62);
// Sem 0 O 1 I L, que se confundem na hora de digitar.
export const novoCodigo = () => aleatorio(6, "ABCDEFGHJKMNPQRSTUVWXYZ23456789");

const ITERACOES = 100_000; // teto do PBKDF2 no Cloudflare Workers

async function pbkdf2(senha: string, sal: Uint8Array, iter: number) {
  const chave = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveBits"]);
  return crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: iter }, chave, 256);
}

export async function hashSenha(senha: string): Promise<string> {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITERACOES}$${b64(sal)}$${b64(await pbkdf2(senha, sal, ITERACOES))}`;
}

export async function confereSenha(senha: string, guardado: string): Promise<boolean> {
  const [, iter, sal, hash] = guardado.split("$");
  if (!iter || !sal || !hash) return false;
  const calc = new Uint8Array(await pbkdf2(senha, deB64(sal), Number(iter)));
  const esp = deB64(hash);
  if (calc.length !== esp.length) return false;
  let dif = 0;
  for (let i = 0; i < calc.length; i++) dif |= calc[i] ^ esp[i];
  return dif === 0;
}

// ---------- horas ----------
// O painel manda "hora de parede" sem fuso (AAAA-MM-DDTHH:MM:SS).

export const FUSOS = [
  ["America/Sao_Paulo", "Brasília (UTC−3)"],
  ["America/Manaus", "Manaus (UTC−4)"],
  ["America/Rio_Branco", "Rio Branco (UTC−5)"],
  ["America/Noronha", "Fernando de Noronha (UTC−2)"],
  ["Europe/Lisbon", "Lisboa"],
  ["UTC", "UTC"],
] as const;

const RE_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;

function deslocamentoMs(fuso: string, d: Date): number {
  const p = new Intl.DateTimeFormat("en-US", {
    timeZone: fuso, hourCycle: "h23", year: "numeric", month: "2-digit",
    day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(d);
  const g = (t: string) => Number(p.find((x) => x.type === t)!.value);
  const comoUtc = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second"));
  return comoUtc - Math.floor(d.getTime() / 1000) * 1000;
}

// Hora de parede no fuso, no mesmo formato que o painel usa.
export function horaLocal(fuso: string, epochS: number): string {
  const d = new Date(epochS * 1000);
  return new Date(d.getTime() + deslocamentoMs(fuso, d)).toISOString().slice(0, 19);
}

// Hora de parede do painel -> epoch (s), supondo o fuso da conta. null se inválida.
export function horaPainel(s: unknown, fuso: string): number | null {
  if (typeof s !== "string" || !RE_HORA.test(s)) return null;
  const u = Date.parse(s + "Z");
  if (Number.isNaN(u)) return null;
  return Math.floor((u - deslocamentoMs(fuso, new Date(u))) / 1000);
}

export function dataBr(fuso: string, epochS: number, comHora = false): string {
  const h = horaLocal(fuso, epochS);
  const dia = `${h.slice(8, 10)}/${h.slice(5, 7)}/${h.slice(0, 4)}`;
  return comHora ? `${dia} ${h.slice(11, 16)}` : dia;
}

// ---------- limite de uso ----------

// Conta mais um uso de `chave` na hora corrente. Devolve 0 se está dentro do
// limite, ou quantos segundos faltam para a próxima janela.
export async function limite(db: D1Database, chave: string, max: number): Promise<number> {
  const agora = agoraS();
  const janela = Math.floor(agora / 3600);
  const r = await db
    .prepare(
      `INSERT INTO limites (chave, janela, n) VALUES (?, ?, 1)
       ON CONFLICT (chave, janela) DO UPDATE SET n = n + 1 RETURNING n`)
    .bind(chave, janela)
    .first<{ n: number }>();
  if (Math.random() < 0.02)
    await db.prepare("DELETE FROM limites WHERE janela < ?").bind(janela - 1).run();
  return (r?.n ?? 1) <= max ? 0 : (janela + 1) * 3600 - agora;
}
