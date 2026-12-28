# Hondaisuki ・ ホンダ好き — site

Site do projeto Hondaisuki, publicado no GitHub Pages: apresentação, **instalação do
firmware pelo navegador** (webflasher), o app (em breve na Google Play) e como ligar no carro.
Uma página só, com as cores do app e estrutura de site de jogo (herói em tela cheia,
cantos cortados, seções numeradas).

| Pasta | O que é |
|---|---|
| `site/` | o site estático que vai para o GitHub Pages (HTML, CSS e JS puros, sem build) |
| `site/firmware/` | `hondaisuki.bin` (firmware completo) e `manifest.json` do ESP Web Tools |
| `site/isuki-fun.js` | os quadros da Isuki do Modo Fun (128x64), copiados de `src/isuki_fun.h` do firmware; o `site.js` anima como o painel |
| `site/idioma.js` | versão em inglês (botão PT/EN no cabeçalho): tradução de cada texto do HTML. Texto novo no HTML precisa de entrada lá; no console, `IDIOMA.faltando()` lista o que falta |
| `site/img/` | os mesmos quadros em PNG (sem JavaScript e imagem de compartilhar) |
| `site/arte/` | seção "Como ela nasceu": arte conceitual da Isuki e da Ph4nt0m.Bin (por Steam Monarch), recortes dos rostos e o time-lapse, em versões leves para a web. Os originais ficam em `referencias/arte-conceitual/` (fora do site) |
| `site/fontes/` | Cinzel e Share Tech Mono, hospedadas no próprio site |
| `site/versoes.json` | versões e tamanhos mostrados nas páginas |
| `site/favicon.*`, `site/icone-*.png`, `site/apple-touch-icon.png` | ícones do site (aba, Google e tela inicial do celular), gerados por `ferramentas/favicon.mjs` |
| `site/sitemap.xml`, `site/robots.txt` | o que os buscadores devem ler. Página nova no site → acrescentar no sitemap |
| `site/<chave>.txt` | chave do IndexNow (avisa Bing e Yandex quando o site muda). Não apagar |
| `ferramentas/atualizar-binarios.mjs` | compila o firmware para o webflasher |
| `ferramentas/isuki-fun.mjs` | copia a Isuki do firmware para o site (`isuki-fun.js` e `img/`) |
| `ferramentas/favicon.mjs` | desenha os ícones do site (coração em pixel art, 16x16) |
| `plataforma/` | contas, rankings e API do painel (Cloudflare). **Guardada, não publicada.** |
| `docs/CONTRATO_API.md` | contrato da API que o firmware usará quando a plataforma for ao ar |

## Ver no computador

```
cd site
python -m http.server 8000
```

Abra http://127.0.0.1:8000. O webflasher também funciona assim, porque `127.0.0.1`
conta como endereço seguro para o navegador.

## Publicar no GitHub Pages

1. Crie um repositório no GitHub e envie esta pasta (o `.gitignore` já deixa de fora
   `node_modules` e os bancos locais).
2. No repositório: **Settings › Pages › Source: GitHub Actions**.
3. Cada push na `main` que mexer em `site/` publica de novo
   (`.github/workflows/pages.yml`). O endereço fica
   `https://<usuario>.github.io/<repositorio>/`.

## Lançar uma versão nova do firmware

1. Mude `FW_VERSAO` em `Hondaisuki_Main.ino`, se for o caso.
2. Rode:
   ```
   node ferramentas/atualizar-binarios.mjs
   ```
   Ele compila o firmware com o arduino-cli (ESP32, *Huge APP*) numa pasta temporária,
   junta bootloader, partições e programa num único `.bin`, reescreve o `manifest.json`
   e atualiza `versoes.json`. A pasta do firmware não é alterada.
   O app vai para a Google Play, então o site não distribui o APK.
3. Se os desenhos da Isuki mudaram (`src/isuki_fun.h`), rode também
   `node ferramentas/isuki-fun.mjs`.
4. Faça commit e push.

O script procura o `arduino-cli` no PATH. Se ele estiver em outro lugar:

```powershell
$env:ARDUINO_CLI = "C:\caminho\arduino-cli.exe"; node ferramentas/atualizar-binarios.mjs
```

Outros caminhos (firmware, bibliotecas) também podem ser trocados por variáveis de
ambiente; veja o topo do script.

## Webflasher

Usa o [ESP Web Tools](https://esphome.github.io/esp-web-tools/) 10.5.2, carregado do unpkg.
Funciona no Chrome e no Edge do computador e no Chrome do Android; não funciona no
iPhone. A instalação pergunta se deve apagar o aparelho: apagar zera as configurações e
os recordes guardados na Hondaisuki.

## Quando ligar a rede social

O código de contas, garagem, rankings e da API do painel está em `plataforma/`, testado.
Para pôr no ar, siga `plataforma/README.md` (Cloudflare Workers, plano grátis) e acrescente
no site um link para o endereço dela. O firmware fala com a plataforma, não com o Pages.
