// Hondaisuki — plataforma (site + API do painel) num único Worker.
import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { api } from "./api";
import { site } from "./site";
import type { Env } from "./util";

const app = new Hono<Env>();

// A API do painel vem antes do site: sem cookies, sem CSRF, sem redirecionamentos.
app.route("/api/v1", api);
app.all("/api/*", (c) => c.json({ erro: "rota_desconhecida", msg: "Rota desconhecida" }, 404));

app.use("*", secureHeaders());
app.route("/", site);

export default app;
