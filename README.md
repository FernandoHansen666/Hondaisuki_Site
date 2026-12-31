# Hondaisuki ・ ホンダ好き — site

Site do projeto Hondaisuki, publicado no GitHub Pages: apresentação, **atualização do
firmware pelo navegador**, o app (em breve na Google Play) e como ligar no carro.
Uma página só, com as cores do app e estrutura de site de jogo (herói em tela cheia,
cantos cortados, seções numeradas).

| Pasta | O que é |
|---|---|
| `site/` | o site estático que vai para o GitHub Pages (HTML, CSS e JS puros, sem build) |
| `site/firmware/` | `versao.json` e `update_<versao>.hds` da versão atual (firmware criptografado e assinado; pode ser público). O app Android lê o mesmo `versao.json`. **Nunca** um `.bin` aberto |
| `site/atualizar.js` | atualizar pelo navegador: manda o `.hds` pelo cabo USB (Web Serial) para a Hondaisuki, que confere e instala sozinha |
| `site/isuki-fun.js` | os quadros da Isuki do Modo Fun (128x64), copiados de `src/isuki_fun.h` do firmware; o `site.js` anima como o painel |
| `site/idioma.js` | versão em inglês (botão PT/EN no cabeçalho): tradução de cada texto do HTML. Texto novo no HTML precisa de entrada lá; no console, `IDIOMA.faltando()` lista o que falta |
| `site/img/` | os mesmos quadros em PNG (sem JavaScript e imagem de compartilhar) |
| `site/arte/` | seção "Como ela nasceu": arte conceitual da Isuki e da Ph4nt0m.Bin (por Steam Monarch), recortes dos rostos e o time-lapse, em versões leves para a web. Os originais ficam em `referencias/arte-conceitual/` (fora do site) |
| `site/fontes/` | Cinzel e Share Tech Mono, hospedadas no próprio site |
| `site/versoes.json` | versões e tamanhos mostrados nas páginas |
| `site/favicon.*`, `site/icone-*.png`, `site/apple-touch-icon.png` | ícones do site (aba, Google e tela inicial do celular), gerados por `ferramentas/favicon.mjs` |
| `site/sitemap.xml`, `site/robots.txt` | o que os buscadores devem ler. Página nova no site → acrescentar no sitemap |
| `site/<chave>.txt` | chave do IndexNow (avisa Bing e Yandex quando o site muda). Não apagar |
| `ferramentas/publicar-firmware.mjs` | copia o `.hds` já empacotado da pasta do firmware para `site/firmware/` |
| `ferramentas/isuki-fun.mjs` | copia a Isuki do firmware para o site (`isuki-fun.js` e `img/`) |
| `ferramentas/favicon.mjs` | desenha os ícones do site (coração em pixel art, 16x16) |
| `plataforma/` | contas, rankings e API do painel (Cloudflare). **Guardada, não publicada.** |
| `docs/CONTRATO_API.md` | contrato da API que o firmware usará quando a plataforma for ao ar |

## Ver no computador

```
cd site
python -m http.server 8000
```

Abra http://127.0.0.1:8000. A atualização pelo cabo também funciona assim, porque
`127.0.0.1` conta como endereço seguro para o navegador.

## Publicar no GitHub Pages

1. Crie um repositório no GitHub e envie esta pasta (o `.gitignore` já deixa de fora
   `node_modules` e os bancos locais).
2. No repositório: **Settings › Pages › Source: GitHub Actions**.
3. Cada push na `main` que mexer em `site/` publica de novo
   (`.github/workflows/pages.yml`). O endereço fica
   `https://<usuario>.github.io/<repositorio>/`.

## Lançar uma versão nova do firmware

O site não compila, não empacota e não tem chave nenhuma. O firmware é criptografado
e assinado no PC do dono, na pasta do firmware, que deixa em `dist/`:
`versao.json` (versão, arquivo, tamanho, SHA-256, placa, data e notas) e `update_<versao>.hds`.

1. Empacote a versão nova na pasta do firmware (lá, não aqui).
2. Rode:
   ```
   node ferramentas/publicar-firmware.mjs
   ```
   Ele confere tamanho e SHA-256 do `.hds` contra o `versao.json` (se não baterem, para
   sem copiar nada), copia os dois para `site/firmware/`, apaga o que sobrou de versões
   anteriores e atualiza `versoes.json` e a versão no `index.html`. Versão de teste
   (ex.: `0.4-teste`) é recusada; para só conferir, use `--destino <pasta>`.
   A pasta do firmware pode ser trocada com a variável `HONDAISUKI_FIRMWARE`.
3. Se os desenhos da Isuki mudaram (`src/isuki_fun.h`), rode também
   `node ferramentas/isuki-fun.mjs`.
4. Faça commit e push.

## Atualizar pelo navegador

A Hondaisuki já sai gravada; a primeira gravação é feita pelo dono antes de entregar.
O site só atualiza uma placa que já está rodando: `atualizar.js` abre a porta USB
(Web Serial, só Chrome e Edge do computador), manda o `.hds` em blocos de 4 KB com
CRC32 e a placa confere, descriptografa e instala. Se o envio cair, ele continua de
onde parou. O protocolo (linhas `@HDS {json}` na serial, a 115200) está no topo do
`atualizar.js`; quem define é o firmware.

## Quando ligar a rede social

O código de contas, garagem, rankings e da API do painel está em `plataforma/`, testado.
Para pôr no ar, siga `plataforma/README.md` (Cloudflare Workers, plano grátis) e acrescente
no site um link para o endereço dela. O firmware fala com a plataforma, não com o Pages.
