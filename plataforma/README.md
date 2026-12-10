# Hondaisuki ・ ホンダ好き — plataforma (guardada)

> Esta parte **não está publicada**. O site no GitHub Pages (pasta `site/`) não tem
> servidor, então contas, rankings e a API do painel ficam aqui, prontos para subir na
> Cloudflare quando quiser. Todos os comandos abaixo rodam **dentro desta pasta**.

Site e API da plataforma online do Hondaisuki: contas, garagem, vínculo do painel,
rankings e perfil público dos carros. O firmware do painel fica em outro repositório.

O contrato que o firmware segue está em [../docs/CONTRATO_API.md](../docs/CONTRATO_API.md).

## Como é feito

Um único Cloudflare Worker em TypeScript (framework Hono), com as páginas renderizadas
no servidor e banco D1 (SQLite). As fotos ficam no próprio banco, já reduzidas no
navegador antes do envio.

| Arquivo | O que tem |
|---|---|
| `src/api.ts` | API do painel, em `/api/v1` |
| `src/site.tsx` | páginas: contas, garagem, perfil do carro, rankings, moderação |
| `src/ui.tsx` | layout, estilo e o gráfico do trecho de 0 a 100 |
| `src/modelos.ts` | catálogo de modelos e limites do filtro de absurdo |
| `src/util.ts` | senhas, tokens, horas e limite de uso |
| `migrations/` | esquema do banco |
| `scripts/teste.mjs` | teste de ponta a ponta do contrato e das páginas |
| `scripts/painel-falso.mjs` | faz o papel do ESP32 para testar sem o carro |

## Rodar no computador

Precisa do Node 20 ou mais novo.

```
npm install
npm run banco:local     # cria o banco local (uma vez, e a cada migração nova)
npm run dev             # abre em http://127.0.0.1:8787
```

A **primeira conta criada vira administradora** e ganha a página de moderação.

Com o servidor rodando, em outro terminal:

```
node scripts/teste.mjs                 # confere tudo; termina com "tudo certo ♥"
node scripts/painel-falso.mjs CODIGO   # envia viagens e uma arrancada de mentira
```

`CODIGO` é o código que aparece em Garagem > carro > "Vincular painel".

## Publicar

1. Crie uma conta na Cloudflare e rode `npx wrangler login`.
2. `npx wrangler d1 create hondaisuki` e cole o `database_id` em `wrangler.toml`.
3. `npm run banco:producao`
4. `npm run publicar`
5. Crie a sua conta no site logo em seguida, para ser a administradora.

Ligue um domínio próprio ao Worker antes de gravar o endereço no firmware: assim dá para
trocar de hospedagem depois sem regravar os painéis.

## Regras que valem a pena saber

- **Filtro de absurdo:** marca impossível para o modelo (limites em `src/modelos.ts`)
  é aceita, mas fica "em análise" e fora dos rankings até a moderação liberar.
- **Privacidade:** por padrão o perfil mostra o 0 a 100 e a velocidade máxima; km
  rodados, consumo e histórico de viagens só aparecem se o dono ligar. A hora das
  viagens nunca aparece, só o dia.
- **Relógio do painel:** o servidor guarda a hora informada, a hora de recebimento e a
  diferença, e usa a diferença para datar as viagens.

## O que ainda não existe

- Recuperação de senha por e-mail.
- Ranking separado por preparação (original, modificado, turbo).
