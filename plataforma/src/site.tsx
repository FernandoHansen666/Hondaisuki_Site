// Páginas do site: contas, garagem, perfil público, rankings e moderação.
import { Hono, type Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { csrf } from "hono/csrf";
import { MODELOS, modelo } from "./modelos";
import { Aviso, Curva, Enfeite, n1, pagina, type Trecho } from "./ui";
import {
  type Env, type Usuario, FUSOS, agoraS, confereSenha, dataBr, hashSenha, limite,
  novoCodigo, novoSegredo, sha256,
} from "./util";

type C = Context<Env>;
const DIAS_SESSAO = 30;
const VALIDADE_CODIGO_S = 3600;
const MAX_CARROS = 10;
const MAX_FOTO = 700_000;

export const site = new Hono<Env>();

site.use("*", csrf());

// Sessão: cookie com um segredo aleatório; o banco guarda só o hash.
site.use("*", async (c, next) => {
  const seg = getCookie(c, "s");
  const u = seg
    ? await c.env.DB
        .prepare(
          `SELECT u.id, u.email, u.apelido, u.fuso, u.admin FROM sessoes s
           JOIN usuarios u ON u.id = s.usuario_id WHERE s.hash = ? AND s.expira_em > ?`)
        .bind(await sha256(seg), agoraS())
        .first<Usuario>()
    : null;
  c.set("usuario", u ?? null);
  await next();
});

for (const area of ["/garagem", "/garagem/*", "/conta", "/conta/*", "/moderacao", "/moderacao/*"]) {
  site.use(area, async (c, next) => {
    const u = c.get("usuario");
    if (!u) return c.redirect("/entrar");
    if (area.startsWith("/moderacao") && !u.admin) return c.notFound();
    await next();
  });
}

const eu = (c: C) => c.get("usuario")!;
const campo = (f: Record<string, unknown>, k: string) =>
  typeof f[k] === "string" ? (f[k] as string).trim() : "";

async function abrirSessao(c: C, usuarioId: number) {
  const seg = novoSegredo();
  await c.env.DB
    .prepare("INSERT INTO sessoes (hash, usuario_id, expira_em) VALUES (?, ?, ?)")
    .bind(await sha256(seg), usuarioId, agoraS() + DIAS_SESSAO * 86400)
    .run();
  setCookie(c, "s", seg, {
    httpOnly: true, sameSite: "Lax", path: "/", maxAge: DIAS_SESSAO * 86400,
    secure: new URL(c.req.url).protocol === "https:",
  });
}

const naoAchei = (c: C) =>
  c.html(pagina("Não encontrado", c.get("usuario"),
    <div class="cartao">Essa página não existe (ou é privada). <a href="/">Voltar ao início</a></div>), 404);
site.notFound(naoAchei);

// ---------- consultas de ranking ----------

type LinhaRank = { id: number; nome: string; modelo: string; ano: number | null; apelido: string; valor: number };

const MARCAS_Z100 = `
  SELECT carro_id, z100 FROM arrancadas WHERE status = 'ok'
  UNION ALL SELECT carro_id, z100 FROM viagens WHERE status = 'ok' AND z100 IS NOT NULL`;

const RANKS = {
  z100: {
    nome: "0 a 100", unidade: "s", decimal: true,
    sql: `SELECT carro_id, MIN(z100) AS valor FROM (${MARCAS_Z100}) GROUP BY carro_id`,
    filtro: "", ordem: "ASC",
  },
  vmax: {
    nome: "Velocidade máxima", unidade: "km/h", decimal: false,
    sql: "SELECT carro_id, MAX(vmax) AS valor FROM viagens WHERE status = 'ok' GROUP BY carro_id",
    filtro: "AND c.mostrar_vmax = 1 AND m.valor > 0", ordem: "DESC",
  },
  km: {
    nome: "Km rodados", unidade: "km", decimal: false,
    sql: "SELECT carro_id, ROUND(SUM(dist_km)) AS valor FROM viagens WHERE status = 'ok' GROUP BY carro_id",
    filtro: "AND c.mostrar_uso = 1 AND m.valor > 0", ordem: "DESC",
  },
} as const;
type TipoRank = keyof typeof RANKS;

async function ranking(db: D1Database, tipo: TipoRank, mod: string | null, max: number) {
  const r = RANKS[tipo];
  const q = `SELECT c.id, c.nome, c.modelo, c.ano, u.apelido, m.valor
     FROM (${r.sql}) m JOIN carros c ON c.id = m.carro_id JOIN usuarios u ON u.id = c.usuario_id
     WHERE c.publico = 1 ${r.filtro} ${mod ? "AND c.modelo = ?" : ""}
     ORDER BY m.valor ${r.ordem}, c.id LIMIT ${max}`;
  const st = db.prepare(q);
  return (await (mod ? st.bind(mod) : st).all<LinhaRank>()).results;
}

function ListaRank({ linhas, tipo }: { linhas: LinhaRank[]; tipo: TipoRank }) {
  const r = RANKS[tipo];
  if (!linhas.length) return <p class="fraco">Ainda não há marcas aqui. Seja o primeiro ♥</p>;
  return (
    <ol class="lista">
      {linhas.map((l, i) => (
        <li>
          <span class="pos">{i + 1}º</span>
          <span class="meio">
            <a href={`/carro/${l.id}`}>{l.nome}</a>
            <div class="fraco">{modelo(l.modelo).nome}{l.ano ? ` ・ ${l.ano}` : ""} ・ {l.apelido}</div>
          </span>
          <span class="valor">{r.decimal ? n1(l.valor) : l.valor} {r.unidade}</span>
        </li>
      ))}
    </ol>
  );
}

// ---------- início e rankings ----------

site.get("/", async (c) => {
  const topo = await ranking(c.env.DB, "z100", null, 5);
  return c.html(pagina("Início", c.get("usuario"),
    <>
      <div class="cartao">
        <h1>O computador de bordo dos Hondas antigos</h1>
        <p>
          O Hondaisuki é um painel aberto, feito com ESP32, que fica no lugar do relógio do
          carro e lê a ECU. Aqui você vincula o seu painel, guarda as marcas do carro e
          compara com quem gosta do mesmo tipo de carro.
        </p>
        {c.get("usuario")
          ? <a class="botao" href="/garagem">Minha garagem</a>
          : <a class="botao" href="/cadastrar">Criar conta</a>}
      </div>
      <Enfeite />
      <div class="cartao">
        <h2>Melhores 0 a 100</h2>
        <ListaRank linhas={topo} tipo="z100" />
        <a class="botao sec" href="/rankings">Ver rankings</a>
      </div>
    </>));
});

site.get("/rankings", async (c) => {
  const tipo = (c.req.query("tipo") ?? "z100") as TipoRank;
  if (!(tipo in RANKS)) return naoAchei(c);
  const mod = MODELOS.find((m) => m.id === c.req.query("modelo"))?.id ?? null;
  const linhas = await ranking(c.env.DB, tipo, mod, 50);
  const link = (t: string) => `/rankings?tipo=${t}${mod ? `&modelo=${mod}` : ""}`;
  return c.html(pagina("Rankings", c.get("usuario"),
    <>
      <h1>Rankings</h1>
      <div class="abas">
        {(Object.keys(RANKS) as TipoRank[]).map((t) => (
          <a href={link(t)} class={t === tipo ? "ativa" : ""}>{RANKS[t].nome}</a>
        ))}
      </div>
      <form method="get" action="/rankings" class="cartao">
        <input type="hidden" name="tipo" value={tipo} />
        <label for="modelo">Modelo</label>
        <div class="linha">
          <select id="modelo" name="modelo" style="flex:1">
            <option value="">Todos os modelos</option>
            {MODELOS.map((m) => <option value={m.id} selected={m.id === mod}>{m.nome}</option>)}
          </select>
          <button type="submit" class="sec" style="margin:0">Filtrar</button>
        </div>
      </form>
      <div class="cartao">
        <h2>{RANKS[tipo].nome}</h2>
        <ListaRank linhas={linhas} tipo={tipo} />
      </div>
    </>));
});

// ---------- contas ----------

function FormConta({ modo, erro, email, apelido }:
  { modo: "entrar" | "cadastrar"; erro?: string; email?: string; apelido?: string }) {
  const novo = modo === "cadastrar";
  return (
    <>
      <h1>{novo ? "Criar conta" : "Entrar"}</h1>
      <Aviso erro={erro} />
      <form method="post" class="cartao">
        {novo ? (
          <>
            <label for="apelido">Apelido (aparece nos rankings)</label>
            <input id="apelido" name="apelido" type="text" maxlength={24} required value={apelido} />
          </>
        ) : null}
        <label for="email">E-mail</label>
        <input id="email" name="email" type="email" maxlength={120} required value={email}
               autocomplete="email" />
        <label for="senha">Senha{novo ? " (8 caracteres ou mais)" : ""}</label>
        <input id="senha" name="senha" type="password" minlength={novo ? 8 : 1} maxlength={200}
               required autocomplete={novo ? "new-password" : "current-password"} />
        <button type="submit">{novo ? "Criar conta" : "Entrar"}</button>
      </form>
      <p class="fraco">
        {novo
          ? <>Já tem conta? <a href="/entrar">Entrar</a></>
          : <>Ainda não tem conta? <a href="/cadastrar">Criar conta</a></>}
      </p>
    </>
  );
}

const ipDe = (c: C) => c.req.header("cf-connecting-ip") ?? "local";

site.get("/entrar", (c) => c.html(pagina("Entrar", null, <FormConta modo="entrar" />)));
site.get("/cadastrar", (c) => c.html(pagina("Criar conta", null, <FormConta modo="cadastrar" />)));

site.post("/entrar", async (c) => {
  const f = await c.req.parseBody();
  const email = campo(f, "email").toLowerCase();
  const falha = (erro: string, st: 400 | 429 = 400) =>
    c.html(pagina("Entrar", null, <FormConta modo="entrar" erro={erro} email={email} />), st);
  if (await limite(c.env.DB, `entrar:${ipDe(c)}`, 20))
    return falha("Muitas tentativas. Espere um pouco e tente de novo.", 429);
  const u = await c.env.DB.prepare("SELECT id, senha FROM usuarios WHERE email = ?")
    .bind(email).first<{ id: number; senha: string }>();
  if (!u || !(await confereSenha(campo(f, "senha"), u.senha)))
    return falha("E-mail ou senha incorretos.");
  await abrirSessao(c, u.id);
  return c.redirect("/garagem");
});

site.post("/cadastrar", async (c) => {
  const f = await c.req.parseBody();
  const email = campo(f, "email").toLowerCase();
  const apelido = campo(f, "apelido");
  const senha = typeof f.senha === "string" ? f.senha : "";
  const falha = (erro: string, st: 400 | 429 = 400) =>
    c.html(pagina("Criar conta", null,
      <FormConta modo="cadastrar" erro={erro} email={email} apelido={apelido} />), st);
  if (await limite(c.env.DB, `cadastrar:${ipDe(c)}`, 10))
    return falha("Muitas tentativas. Espere um pouco e tente de novo.", 429);
  if (apelido.length < 2 || apelido.length > 24) return falha("O apelido deve ter de 2 a 24 caracteres.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) return falha("E-mail inválido.");
  if (senha.length < 8 || senha.length > 200) return falha("A senha deve ter 8 caracteres ou mais.");
  if (await c.env.DB.prepare("SELECT 1 FROM usuarios WHERE email = ?").bind(email).first())
    return falha("Já existe uma conta com esse e-mail.");
  // A primeira conta criada vira a administradora (moderação).
  const r = await c.env.DB
    .prepare(
      `INSERT INTO usuarios (email, apelido, senha, admin, criado_em)
       VALUES (?, ?, ?, (SELECT COUNT(*) = 0 FROM usuarios), ?) RETURNING id`)
    .bind(email, apelido, await hashSenha(senha), agoraS())
    .first<{ id: number }>();
  await abrirSessao(c, r!.id);
  return c.redirect("/garagem");
});

site.post("/sair", async (c) => {
  const seg = getCookie(c, "s");
  if (seg) await c.env.DB.prepare("DELETE FROM sessoes WHERE hash = ?").bind(await sha256(seg)).run();
  deleteCookie(c, "s", { path: "/" });
  return c.redirect("/");
});

site.get("/conta", (c) => {
  const u = eu(c);
  const m = c.req.query("m");
  return c.html(pagina("Conta", u,
    <>
      <h1>Conta</h1>
      <Aviso ok={m === "salvo" ? "Conta atualizada." : null}
             erro={m === "senha" ? "Senha incorreta. A conta não foi apagada." : null} />
      <form method="post" class="cartao">
        <label>E-mail (nunca aparece no site)</label>
        <input type="email" value={u.email} disabled />
        <label for="apelido">Apelido</label>
        <input id="apelido" name="apelido" type="text" maxlength={24} required value={u.apelido} />
        <label for="fuso">Fuso horário (usado para corrigir o relógio do painel)</label>
        <select id="fuso" name="fuso">
          {FUSOS.map(([id, nome]) => <option value={id} selected={id === u.fuso}>{nome}</option>)}
        </select>
        <button type="submit">Salvar</button>
      </form>
      <form method="post" action="/conta/excluir" class="cartao aviso">
        <h2>Apagar a conta</h2>
        <p class="fraco">Apaga a conta, os carros, as fotos e todas as marcas. Não dá para desfazer.</p>
        <label for="senha">Confirme a senha</label>
        <input id="senha" name="senha" type="password" required autocomplete="current-password" />
        <button type="submit" class="perigo">Apagar tudo</button>
      </form>
    </>));
});

site.post("/conta", async (c) => {
  const f = await c.req.parseBody();
  const apelido = campo(f, "apelido");
  const fuso = FUSOS.find(([id]) => id === campo(f, "fuso"))?.[0] ?? "America/Sao_Paulo";
  if (apelido.length >= 2 && apelido.length <= 24)
    await c.env.DB.prepare("UPDATE usuarios SET apelido = ?, fuso = ? WHERE id = ?")
      .bind(apelido, fuso, eu(c).id).run();
  return c.redirect("/conta?m=salvo");
});

site.post("/conta/excluir", async (c) => {
  const f = await c.req.parseBody();
  const u = await c.env.DB.prepare("SELECT senha FROM usuarios WHERE id = ?")
    .bind(eu(c).id).first<{ senha: string }>();
  if (!u || !(await confereSenha(campo(f, "senha"), u.senha))) return c.redirect("/conta?m=senha");
  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE aparelhos SET token_hash = NULL, carro_id = NULL
       WHERE carro_id IN (SELECT id FROM carros WHERE usuario_id = ?)`).bind(eu(c).id),
    c.env.DB.prepare("DELETE FROM usuarios WHERE id = ?").bind(eu(c).id), // o resto vai em cascata
  ]);
  deleteCookie(c, "s", { path: "/" });
  return c.redirect("/");
});

// ---------- garagem ----------

type Carro = {
  id: number; usuario_id: number; nome: string; modelo: string; ano: number | null;
  descricao: string; foto_v: number; publico: number; mostrar_vmax: number;
  mostrar_viagens: number; mostrar_uso: number;
};

const meuCarro = (c: C) =>
  c.env.DB.prepare("SELECT * FROM carros WHERE id = ? AND usuario_id = ?")
    .bind(Number(c.req.param("id")), eu(c).id).first<Carro>();

function lerCarro(f: Record<string, unknown>) {
  const nome = campo(f, "nome");
  const ano = Number(campo(f, "ano"));
  if (nome.length < 1 || nome.length > 40) return null;
  return {
    nome,
    modelo: modelo(campo(f, "modelo")).id,
    ano: Number.isInteger(ano) && ano >= 1950 && ano <= 2035 ? ano : null,
    descricao: campo(f, "descricao").slice(0, 600),
  };
}

function CamposCarro({ k }: { k?: Carro }) {
  return (
    <>
      <label for="nome">Nome do carro</label>
      <input id="nome" name="nome" type="text" maxlength={40} required value={k?.nome}
             placeholder="Civic 98 do Fe" />
      <label for="modelo">Modelo</label>
      <select id="modelo" name="modelo">
        {MODELOS.map((m) => <option value={m.id} selected={m.id === k?.modelo}>{m.nome}</option>)}
      </select>
      <label for="ano">Ano</label>
      <input id="ano" name="ano" type="number" min={1950} max={2035} value={k?.ano ?? ""} />
      <label for="descricao">Descrição (motor, preparação, história...)</label>
      <textarea id="descricao" name="descricao" rows={4} maxlength={600}>{k?.descricao}</textarea>
    </>
  );
}

site.get("/garagem", async (c) => {
  const carros = (await c.env.DB
    .prepare(
      `SELECT c.id, c.nome, c.modelo, c.ano,
         (SELECT COUNT(*) FROM aparelhos a WHERE a.carro_id = c.id AND a.token_hash IS NOT NULL) AS painel
       FROM carros c WHERE c.usuario_id = ? ORDER BY c.id`)
    .bind(eu(c).id)
    .all<{ id: number; nome: string; modelo: string; ano: number | null; painel: number }>()).results;
  return c.html(pagina("Garagem", eu(c),
    <>
      <h1>Minha garagem</h1>
      <div class="cartao">
        {carros.length ? (
          <ul class="lista">
            {carros.map((k) => (
              <li>
                <span class="meio">
                  <a href={`/garagem/${k.id}`}>{k.nome}</a>
                  <div class="fraco">
                    {modelo(k.modelo).nome}{k.ano ? ` ・ ${k.ano}` : ""} ・{" "}
                    {k.painel ? "painel vinculado ♥" : "sem painel"}
                  </div>
                </span>
                <a href={`/carro/${k.id}`}>ver</a>
              </li>
            ))}
          </ul>
        ) : <p class="fraco">Nenhum carro ainda. Adicione o primeiro para vincular o painel.</p>}
        <a class="botao" href="/garagem/novo">Adicionar carro</a>
      </div>
    </>));
});

site.get("/garagem/novo", (c) =>
  c.html(pagina("Novo carro", eu(c),
    <>
      <h1>Novo carro</h1>
      <form method="post" class="cartao">
        <CamposCarro />
        <button type="submit">Adicionar</button>
      </form>
    </>)));

site.post("/garagem/novo", async (c) => {
  const d = lerCarro(await c.req.parseBody());
  const n = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM carros WHERE usuario_id = ?")
    .bind(eu(c).id).first<{ n: number }>();
  if (!d || (n?.n ?? 0) >= MAX_CARROS) return c.redirect("/garagem");
  const r = await c.env.DB
    .prepare(
      `INSERT INTO carros (usuario_id, nome, modelo, ano, descricao, criado_em)
       VALUES (?, ?, ?, ?, ?, ?) RETURNING id`)
    .bind(eu(c).id, d.nome, d.modelo, d.ano, d.descricao, agoraS())
    .first<{ id: number }>();
  return c.redirect(`/garagem/${r!.id}`);
});

const MSG_CARRO: Record<string, string> = {
  salvo: "Carro salvo.",
  foto: "Foto atualizada.",
  desvinculado: "Painel desvinculado. Ele vai mostrar \"desvinculado\" no próximo envio.",
};
const ERRO_CARRO: Record<string, string> = {
  foto: "Não deu para usar essa foto. Envie uma imagem JPEG de até 700 KB.",
  nome: "O nome do carro deve ter de 1 a 40 caracteres.",
};

site.get("/garagem/:id", async (c) => {
  const k = await meuCarro(c);
  if (!k) return naoAchei(c);
  const db = c.env.DB;
  const agora = agoraS();
  const [painel, codigo, suspeitas] = await Promise.all([
    db.prepare(
      `SELECT nome, fw, perfil, visto_em FROM aparelhos
       WHERE carro_id = ? AND token_hash IS NOT NULL`).bind(k.id)
      .first<{ nome: string; fw: string; perfil: string; visto_em: number }>(),
    db.prepare(
      `SELECT codigo, expira_em FROM codigos
       WHERE carro_id = ? AND expira_em > ? AND usado_por IS NULL`).bind(k.id, agora)
      .first<{ codigo: string; expira_em: number }>(),
    db.prepare(
      `SELECT motivo FROM viagens WHERE carro_id = ?1 AND status = 'suspeita'
       UNION ALL SELECT motivo FROM arrancadas WHERE carro_id = ?1 AND status = 'suspeita'`)
      .bind(k.id).all<{ motivo: string }>(),
  ]);
  const m = c.req.query("m") ?? "";
  const e = c.req.query("e") ?? "";
  const marcar = (nome: keyof Carro, texto: string) => (
    <label class="marcar">
      <input type="checkbox" name={nome} value="1" checked={!!k[nome]} /> <span>{texto}</span>
    </label>
  );
  return c.html(pagina(k.nome, eu(c),
    <>
      <h1>{k.nome}</h1>
      <Aviso ok={MSG_CARRO[m]} erro={ERRO_CARRO[e]} />
      <p><a href={`/carro/${k.id}`}>Ver o perfil do carro</a> ・ <a href="/garagem">Garagem</a></p>

      <div class="cartao">
        <h2>Painel</h2>
        {painel ? (
          <>
            <p>
              Vinculado: <b>{painel.nome}</b>
              <div class="fraco">
                firmware {painel.fw} ・ perfil {painel.perfil} ・ último contato em{" "}
                {dataBr(eu(c).fuso, painel.visto_em, true)}
              </div>
            </p>
            <form method="post" action={`/garagem/${k.id}/desvincular`}>
              <button type="submit" class="perigo">Desvincular painel</button>
            </form>
          </>
        ) : codigo ? (
          <>
            <p>Digite este código na página de configuração do painel:</p>
            <div class="codigo">{codigo.codigo}</div>
            <p class="fraco">
              Vale até {dataBr(eu(c).fuso, codigo.expira_em, true)} e só pode ser usado uma vez.
              Depois de digitar, conecte o painel à internet para concluir.
            </p>
          </>
        ) : <p class="fraco">Nenhum painel vinculado a este carro.</p>}
        {!painel ? (
          <form method="post" action={`/garagem/${k.id}/codigo`}>
            <button type="submit" class={codigo ? "sec" : ""}>
              {codigo ? "Gerar outro código" : "Vincular painel"}
            </button>
          </form>
        ) : null}
      </div>

      {suspeitas.results.length ? (
        <div class="cartao aviso">
          <h2>Marcas em análise</h2>
          <p class="fraco">
            Estas marcas parecem impossíveis para o modelo e ficam fora dos rankings até a
            moderação olhar:
          </p>
          <ul>{suspeitas.results.map((s) => <li>{s.motivo}</li>)}</ul>
        </div>
      ) : null}

      <form method="post" action={`/garagem/${k.id}/foto`} enctype="multipart/form-data" class="cartao">
        <h2>Foto</h2>
        {k.foto_v ? <img class="foto" src={`/foto/${k.id}?v=${k.foto_v}`} alt={`Foto de ${k.nome}`} /> : null}
        <input type="file" name="foto" accept="image/*" data-reduzir required />
        <button type="submit">Enviar foto</button>
      </form>

      <form method="post" class="cartao">
        <h2>Dados do carro</h2>
        <CamposCarro k={k} />
        <Enfeite />
        <h2>O que os outros veem</h2>
        {marcar("publico", "Perfil público e participação nos rankings")}
        {marcar("mostrar_vmax", "Mostrar a velocidade máxima")}
        {marcar("mostrar_uso", "Mostrar km rodados e consumo")}
        {marcar("mostrar_viagens", "Mostrar o histórico de viagens (só o dia, nunca a hora)")}
        <button type="submit">Salvar</button>
      </form>

      <form method="post" action={`/garagem/${k.id}/excluir`} class="cartao aviso">
        <h2>Apagar este carro</h2>
        <p class="fraco">Apaga o carro, a foto e todas as marcas dele. Não dá para desfazer.</p>
        <label class="marcar"><input type="checkbox" name="certeza" value="1" required />
          <span>Tenho certeza</span></label>
        <button type="submit" class="perigo">Apagar carro</button>
      </form>
    </>));
});

site.post("/garagem/:id", async (c) => {
  const k = await meuCarro(c);
  if (!k) return naoAchei(c);
  const f = await c.req.parseBody();
  const d = lerCarro(f);
  if (!d) return c.redirect(`/garagem/${k.id}?e=nome`);
  const sim = (n: string) => (f[n] === "1" ? 1 : 0);
  await c.env.DB
    .prepare(
      `UPDATE carros SET nome = ?, modelo = ?, ano = ?, descricao = ?, publico = ?,
         mostrar_vmax = ?, mostrar_uso = ?, mostrar_viagens = ? WHERE id = ?`)
    .bind(d.nome, d.modelo, d.ano, d.descricao, sim("publico"), sim("mostrar_vmax"),
      sim("mostrar_uso"), sim("mostrar_viagens"), k.id)
    .run();
  return c.redirect(`/garagem/${k.id}?m=salvo`);
});

site.post("/garagem/:id/foto", async (c) => {
  const k = await meuCarro(c);
  if (!k) return naoAchei(c);
  const f = (await c.req.parseBody()).foto;
  if (!(f instanceof File) || f.size < 100 || f.size > MAX_FOTO) return c.redirect(`/garagem/${k.id}?e=foto`);
  const dados = new Uint8Array(await f.arrayBuffer());
  if (dados[0] !== 0xff || dados[1] !== 0xd8 || dados[2] !== 0xff) return c.redirect(`/garagem/${k.id}?e=foto`);
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT OR REPLACE INTO fotos (carro_id, dados) VALUES (?, ?)").bind(k.id, dados),
    c.env.DB.prepare("UPDATE carros SET foto_v = ? WHERE id = ?").bind(agoraS(), k.id),
  ]);
  return c.redirect(`/garagem/${k.id}?m=foto`);
});

site.post("/garagem/:id/codigo", async (c) => {
  const k = await meuCarro(c);
  if (!k) return naoAchei(c);
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM codigos WHERE carro_id = ? OR expira_em < ?").bind(k.id, agoraS()),
    c.env.DB.prepare("INSERT INTO codigos (codigo, carro_id, expira_em) VALUES (?, ?, ?)")
      .bind(novoCodigo(), k.id, agoraS() + VALIDADE_CODIGO_S),
  ]);
  return c.redirect(`/garagem/${k.id}`);
});

const soltarPainel = (db: D1Database, carroId: number) =>
  db.prepare("UPDATE aparelhos SET token_hash = NULL, carro_id = NULL WHERE carro_id = ?").bind(carroId);

site.post("/garagem/:id/desvincular", async (c) => {
  const k = await meuCarro(c);
  if (!k) return naoAchei(c);
  await soltarPainel(c.env.DB, k.id).run();
  return c.redirect(`/garagem/${k.id}?m=desvinculado`);
});

site.post("/garagem/:id/excluir", async (c) => {
  const k = await meuCarro(c);
  if (!k) return naoAchei(c);
  await c.env.DB.batch([
    soltarPainel(c.env.DB, k.id),
    c.env.DB.prepare("DELETE FROM carros WHERE id = ?").bind(k.id),
  ]);
  return c.redirect("/garagem");
});

// ---------- perfil público do carro ----------

site.get("/foto/:id", async (c) => {
  const u = c.get("usuario");
  const r = await c.env.DB
    .prepare(
      `SELECT f.dados, k.publico, k.usuario_id FROM fotos f JOIN carros k ON k.id = f.carro_id
       WHERE f.carro_id = ?`)
    .bind(Number(c.req.param("id")))
    .first<{ dados: ArrayBuffer | number[]; publico: number; usuario_id: number }>();
  if (!r || (!r.publico && r.usuario_id !== u?.id && !u?.admin)) return c.notFound();
  return c.body(r.dados instanceof ArrayBuffer ? r.dados : new Uint8Array(r.dados).buffer, 200, {
    "Content-Type": "image/jpeg",
    "Cache-Control": r.publico ? "public, max-age=31536000, immutable" : "private, max-age=3600",
  });
});

site.get("/carro/:id", async (c) => {
  const db = c.env.DB;
  const u = c.get("usuario");
  const k = await db
    .prepare(
      `SELECT c.*, u.apelido, u.fuso FROM carros c JOIN usuarios u ON u.id = c.usuario_id
       WHERE c.id = ?`)
    .bind(Number(c.req.param("id")))
    .first<Carro & { apelido: string; fuso: string }>();
  const dono = !!k && k.usuario_id === u?.id;
  const admin = !!u?.admin;
  if (!k || (!k.publico && !dono && !admin)) return naoAchei(c);
  const tudo = dono || admin;
  const st = tudo ? "status <> 'invalida'" : "status = 'ok'";

  const [res, arr, viagens] = await Promise.all([
    db.prepare(
      `SELECT (SELECT MIN(z100) FROM (${MARCAS_Z100}) WHERE carro_id = ?1) AS z100,
              MAX(vmax) AS vmax, COUNT(*) AS n, SUM(dist_km) AS km,
              SUM(CASE WHEN kml IS NOT NULL THEN dist_km END) AS km_medido,
              SUM(CASE WHEN kml IS NOT NULL THEN dist_km / kml END) AS litros
       FROM viagens WHERE carro_id = ?1 AND status = 'ok'`).bind(k.id)
      .first<{ z100: number | null; vmax: number | null; n: number; km: number | null;
               km_medido: number | null; litros: number | null }>(),
    db.prepare(
      `SELECT id, z100, trecho, quando_est, status FROM arrancadas
       WHERE carro_id = ? AND ${st} ORDER BY z100 LIMIT 10`).bind(k.id)
      .all<{ id: number; z100: number; trecho: string | null; quando_est: number; status: string }>(),
    tudo || k.mostrar_viagens
      ? db.prepare(
          `SELECT id, quando_est, dur_s, z100, vmax, dist_km, kml, status FROM viagens
           WHERE carro_id = ? AND ${st} ORDER BY quando_est DESC LIMIT 15`).bind(k.id)
          .all<{ id: number; quando_est: number; dur_s: number; z100: number | null; vmax: number;
                 dist_km: number; kml: number | null; status: string }>()
      : null,
  ]);
  const r = res!;
  const verVmax = tudo || k.mostrar_vmax;
  const verUso = tudo || k.mostrar_uso;
  const privado = (visivel: number) => (tudo && !visivel ? " (só você vê)" : "");
  const Invalidar = ({ tipo, id }: { tipo: string; id: number }) =>
    admin ? (
      <form method="post" action="/moderacao/marca" style="margin:0">
        <input type="hidden" name="tipo" value={tipo} />
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="volta" value={`/carro/${k.id}`} />
        <button type="submit" name="status" value="invalida" class="perigo mini">Invalidar</button>
      </form>
    ) : null;
  const Selo = ({ s }: { s: string }) => (s === "suspeita" ? <span class="selo">em análise</span> : null);
  let graficos = 0;

  return c.html(pagina(k.nome, u,
    <>
      <h1>{k.nome}</h1>
      <p class="fraco">
        {modelo(k.modelo).nome}{k.ano ? ` ・ ${k.ano}` : ""} ・ de {k.apelido}
        {!k.publico ? " ・ perfil privado" : ""}
        {dono ? <> ・ <a href={`/garagem/${k.id}`}>editar</a></> : null}
      </p>
      {k.foto_v ? <img class="foto" src={`/foto/${k.id}?v=${k.foto_v}`} alt={`Foto de ${k.nome}`} /> : null}
      {k.descricao ? <div class="cartao" style="white-space:pre-wrap">{k.descricao}</div> : null}

      <div class="numeros">
        <div class="numero"><b>{r.z100 != null ? n1(r.z100) : "—"}</b><span>0 a 100 (s)</span></div>
        {verVmax ? (
          <div class="numero"><b>{r.vmax || "—"}</b>
            <span>velocidade máxima (km/h){privado(k.mostrar_vmax)}</span></div>
        ) : null}
        {verUso ? (
          <>
            <div class="numero"><b>{Math.round(r.km ?? 0)}</b>
              <span>km em {r.n} viagens{privado(k.mostrar_uso)}</span></div>
            <div class="numero"><b>{r.litros ? n1(r.km_medido! / r.litros) : "—"}</b>
              <span>consumo médio (km/L, estimado){privado(k.mostrar_uso)}</span></div>
          </>
        ) : null}
      </div>

      <div class="cartao">
        <h2>Arrancadas de 0 a 100</h2>
        {arr.results.length ? arr.results.map((a) => {
          const t = a.trecho && graficos < 5 ? (JSON.parse(a.trecho) as Trecho) : null;
          if (t) graficos++;
          return (
            <div style="border-top:1px solid var(--borda);padding:10px 0">
              <div class="linha">
                <span class="valor" style="color:var(--rosa);font-size:1.15rem">{n1(a.z100)} s</span>
                <span class="fraco" style="flex:1">{dataBr(k.fuso, a.quando_est)}</span>
                <Selo s={a.status} />
                <Invalidar tipo="arrancada" id={a.id} />
              </div>
              {t ? <Curva t={t} z100={a.z100} /> : null}
            </div>
          );
        }) : <p class="fraco">Nenhuma arrancada enviada ainda.</p>}
      </div>

      {viagens ? (
        <div class="cartao">
          <h2>Viagens{privado(k.mostrar_viagens)}</h2>
          {viagens.results.length ? (
            <ul class="lista">
              {viagens.results.map((v) => (
                <li>
                  <span class="meio">
                    {dataBr(k.fuso, v.quando_est)} <Selo s={v.status} />
                    <div class="fraco">
                      {n1(v.dist_km)} km ・ {Math.round(v.dur_s / 60)} min
                      {v.kml ? ` ・ ${n1(v.kml)} km/L` : ""}
                      {v.z100 ? ` ・ 0 a 100 em ${n1(v.z100)} s` : ""}
                    </div>
                  </span>
                  {verVmax ? <span class="valor">{v.vmax} km/h</span> : null}
                  <Invalidar tipo="viagem" id={v.id} />
                </li>
              ))}
            </ul>
          ) : <p class="fraco">Nenhuma viagem enviada ainda.</p>}
        </div>
      ) : null}

      {u && !dono ? (
        <details class="cartao">
          <summary>Denunciar este carro</summary>
          <form method="post" action={`/carro/${k.id}/denunciar`}>
            <label for="motivo">O que está errado?</label>
            <textarea id="motivo" name="motivo" rows={3} maxlength={400} required></textarea>
            <button type="submit" class="sec">Enviar denúncia</button>
          </form>
        </details>
      ) : null}
      {c.req.query("m") === "denuncia" ? <Aviso ok="Denúncia enviada. Obrigado ♥" /> : null}
    </>));
});

site.post("/carro/:id/denunciar", async (c) => {
  const u = c.get("usuario");
  if (!u) return c.redirect("/entrar");
  const id = Number(c.req.param("id"));
  const motivo = campo(await c.req.parseBody(), "motivo").slice(0, 400);
  const existe = await c.env.DB.prepare("SELECT 1 FROM carros WHERE id = ? AND publico = 1").bind(id).first();
  if (!existe || !motivo) return naoAchei(c);
  if (!(await limite(c.env.DB, `denuncia:${u.id}`, 10)))
    await c.env.DB
      .prepare("INSERT INTO denuncias (carro_id, usuario_id, motivo, criado_em) VALUES (?, ?, ?, ?)")
      .bind(id, u.id, motivo, agoraS()).run();
  return c.redirect(`/carro/${id}?m=denuncia`);
});

// ---------- moderação (só administradores) ----------

site.get("/moderacao", async (c) => {
  const db = c.env.DB;
  const [marcas, denuncias] = await Promise.all([
    db.prepare(
      `SELECT 'viagem' AS tipo, v.id, v.carro_id, c.nome, v.motivo, v.recebido_em FROM viagens v
         JOIN carros c ON c.id = v.carro_id WHERE v.status = 'suspeita'
       UNION ALL
       SELECT 'arrancada', a.id, a.carro_id, c.nome, a.motivo, a.recebido_em FROM arrancadas a
         JOIN carros c ON c.id = a.carro_id WHERE a.status = 'suspeita'
       ORDER BY recebido_em DESC LIMIT 100`)
      .all<{ tipo: string; id: number; carro_id: number; nome: string; motivo: string; recebido_em: number }>(),
    db.prepare(
      `SELECT d.id, d.carro_id, c.nome, d.motivo, d.criado_em, u.apelido FROM denuncias d
       JOIN carros c ON c.id = d.carro_id LEFT JOIN usuarios u ON u.id = d.usuario_id
       WHERE d.resolvida = 0 ORDER BY d.criado_em DESC LIMIT 100`)
      .all<{ id: number; carro_id: number; nome: string; motivo: string; criado_em: number; apelido: string | null }>(),
  ]);
  const fuso = eu(c).fuso;
  return c.html(pagina("Moderação", eu(c),
    <>
      <h1>Moderação</h1>
      <div class="cartao">
        <h2>Marcas em análise</h2>
        {marcas.results.length ? marcas.results.map((m) => (
          <form method="post" action="/moderacao/marca"
                style="border-top:1px solid var(--borda);padding:10px 0;margin:0">
            <input type="hidden" name="tipo" value={m.tipo} />
            <input type="hidden" name="id" value={m.id} />
            <div><a href={`/carro/${m.carro_id}`}>{m.nome}</a> ・ {m.tipo}</div>
            <div class="fraco">{m.motivo} ・ recebida em {dataBr(fuso, m.recebido_em)}</div>
            <div class="linha" style="margin-top:6px">
              <button type="submit" name="status" value="ok" class="sec mini">Liberar</button>
              <button type="submit" name="status" value="invalida" class="perigo mini">Invalidar</button>
            </div>
          </form>
        )) : <p class="fraco">Nada em análise.</p>}
      </div>
      <div class="cartao">
        <h2>Denúncias</h2>
        {denuncias.results.length ? denuncias.results.map((d) => (
          <form method="post" action="/moderacao/denuncia"
                style="border-top:1px solid var(--borda);padding:10px 0;margin:0">
            <input type="hidden" name="id" value={d.id} />
            <div><a href={`/carro/${d.carro_id}`}>{d.nome}</a></div>
            <div style="white-space:pre-wrap">{d.motivo}</div>
            <div class="fraco">por {d.apelido ?? "conta apagada"} em {dataBr(fuso, d.criado_em)}</div>
            <button type="submit" class="sec mini" style="margin-top:6px">Marcar como resolvida</button>
          </form>
        )) : <p class="fraco">Nenhuma denúncia aberta.</p>}
        <p class="fraco">
          Para invalidar uma marca denunciada, abra o carro: cada marca tem um botão "Invalidar".
        </p>
      </div>
    </>));
});

site.post("/moderacao/marca", async (c) => {
  const f = await c.req.parseBody();
  const tabela = { viagem: "viagens", arrancada: "arrancadas" }[campo(f, "tipo")];
  const status = campo(f, "status");
  if (!tabela || (status !== "ok" && status !== "invalida")) return naoAchei(c);
  await c.env.DB.prepare(`UPDATE ${tabela} SET status = ? WHERE id = ?`)
    .bind(status, Number(campo(f, "id"))).run();
  const volta = campo(f, "volta");
  return c.redirect(/^\/carro\/\d+$/.test(volta) ? volta : "/moderacao");
});

site.post("/moderacao/denuncia", async (c) => {
  const f = await c.req.parseBody();
  await c.env.DB.prepare("UPDATE denuncias SET resolvida = 1 WHERE id = ?")
    .bind(Number(campo(f, "id"))).run();
  return c.redirect("/moderacao");
});
