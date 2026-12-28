// Hondaisuki — site: menu, seção ativa, surgir ao rolar, abas de recursos,
// Isuki animada na "telinha" e versões dos arquivos.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- cabeçalho: fundo ao rolar + menu do celular ----------
const topo = $('#topo');
const aoRolar = () => topo.classList.toggle('rolou', scrollY > 30);
addEventListener('scroll', aoRolar, { passive: true });
aoRolar();

const menu = $('#menu'), botaoMenu = $('#abrirMenu');
function menuAberto(sim) {
  menu.classList.toggle('aberto', sim);
  botaoMenu.setAttribute('aria-expanded', sim);
  document.body.classList.toggle('menu-aberto', sim);
}
botaoMenu.addEventListener('click', () => menuAberto(!menu.classList.contains('aberto')));
menu.addEventListener('click', (e) => { if (e.target.closest('a')) menuAberto(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') menuAberto(false); });

// ---------- link do menu da seção que está na tela ----------
const links = $$('#menu a');
const observarSecao = new IntersectionObserver((itens) => {
  for (const it of itens) if (it.isIntersecting)
    for (const a of links) a.classList.toggle('ativo', a.hash === '#' + it.target.id);
}, { rootMargin: '-45% 0px -50% 0px' });
for (const s of $$('main>section[id]')) observarSecao.observe(s);

// ---------- surgir ao rolar ----------
const revelar = new IntersectionObserver((itens, obs) => {
  for (const it of itens) if (it.isIntersecting) { it.target.classList.add('visto'); obs.unobserve(it.target); }
}, { rootMargin: '0px 0px -8% 0px' });
for (const el of $$('.revela')) revelar.observe(el);

// ---------- Isuki animada: os quadros 128x64 do firmware (isuki-fun.js) ----------
// Cópia do desenharModoFun() do display.ino: o quadro troca a cada 0,6 s, ela respira /
// balança / treme conforme o humor, linhas de velocidade à direita, "z" no tédio e a
// cara antiga saindo pela esquerda quando o humor muda.
const HUMORES = ['tedio', 'normal', 'tenso', 'race', 'kawaii', 'choro'];
const NOMES = ['tédio', 'normal', 'tensão', 'race', 'kawaii', 'choro'];
const QUADROS = HUMORES.map((n) => ISUKI_FUN[n].map((b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0))));
const LETRA_Z = [0x44, 0x64, 0x54, 0x4c, 0x44];          // 'z' da fonte 5x7 da Adafruit GFX
const ROSA = [255, 126, 185], FUNDO = [11, 7, 16];

class Tela {
  constructor(canvas, nivel) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.img = this.ctx.createImageData(128, 64);
    this.px = new Uint8Array(128 * 64);
    this.ciclo = nivel == null;                           // sem humor fixo: passa por todos (5 s cada)
    this.alvo = this.visivel = nivel ?? 0;
    this.trans = null; this.ultimo = -1e9;
  }
  ponto(x, y) { if (x >= 0 && x < 128 && y >= 0 && y < 64) this.px[y * 128 + x] = 1; }
  linha(x, y, n) { for (let i = 0; i < n; i++) this.ponto(x + i, y); }
  bitmap(dx, dy, bm) {
    for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++)
      if ((bm[y * 16 + (x >> 3)] >> (7 - (x & 7))) & 1) this.ponto(x + dx, y + dy);
  }
  letraZ(x, y, e) {
    for (let c = 0; c < 5; c++) for (let l = 0; l < 7; l++)
      if ((LETRA_Z[c] >> l) & 1) for (let a = 0; a < e; a++) for (let b = 0; b < e; b++) this.ponto(x + c * e + a, y + l * e + b);
  }
  quadro(n, t) { const q = QUADROS[n]; return q[Math.floor(t / 600) % q.length]; }
  linhasVelocidade(qtd, vel, t) {                         // área livre à direita (x >= 92)
    for (let i = 0; i < qtd; i++) {
      const y = 3 + (i * 37) % 36, len = 6 + (i * 5) % 10;
      const x = 127 - Math.floor(t / (Math.floor(60 / vel) + 1) + i * 23) % 50;
      if (x >= 92) this.linha(x, y, Math.min(len, 128 - x));
    }
  }
  zs(t) {                                                 // três "z" subindo, ciclo de 3 s
    for (let i = 0; i < 3; i++) {
      const c = (t + i * 1000) % 3000, y = 30 - Math.floor(c / 120);
      if (y >= 1) this.letraZ(100 + i * 7 + Math.trunc(Math.sin(c / 300) * 2), y, c > 1500 ? 2 : 1);
    }
  }
  desenhar(t) {
    this.px.fill(0);
    if (this.ciclo) this.alvo = Math.floor(t / 5000) % 6;
    if (parado) { this.visivel = this.alvo; this.bitmap(0, 0, QUADROS[this.alvo][0]); return this.mostrar(); }
    if (this.alvo !== this.visivel && !this.trans) this.trans = { de: this.quadro(this.visivel, t), ini: t };
    if (this.trans) {
      const k = (t - this.trans.ini) / 350;
      if (k >= 1) { this.trans = null; this.visivel = this.alvo; }
      else {
        const off = Math.floor(128 * k);
        for (let i = 0; i < 10; i++)
          this.linha(127 - Math.floor(t / 8 + i * 37) % 160, 3 + i * 6, 10 + (i * 7) % 14);
        this.bitmap(-off, 0, this.trans.de);
        this.bitmap(128 - off, 0, this.quadro(this.alvo, t));
        return this.mostrar();
      }
    }
    const n = this.visivel, s = t / 1000;
    let dx = 0, dy = 0;
    if (n >= 4) dy = Math.round(Math.sin(s * 3));                               // kawaii / choro
    else if (n === 3) { dx = Math.floor(Math.random() * 5) - 2; dy = Math.floor(Math.random() * 3) - 1; }  // race
    else dy = Math.round(Math.sin(s * [1.2, 2.5, 4.5][n]) * (n === 0 ? 1 : 1.4));
    if (n >= 1 && n <= 3) this.linhasVelocidade([4, 8, 14][n - 1], n * 2, t);
    this.bitmap(dx, dy, this.quadro(n, t));
    if (n === 0) this.zs(t);
    this.mostrar();
  }
  mostrar() {
    const d = this.img.data;
    for (let i = 0; i < this.px.length; i++) {
      const c = this.px[i] ? ROSA : FUNDO;
      d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255;
    }
    this.ctx.putImageData(this.img, 0, 0);
  }
}

// As <img> com data-isuki viram telas animadas (sem JavaScript fica a imagem parada).
const telas = [];
const naTela = new IntersectionObserver((itens) => {
  for (const it of itens) it.target.tela.ativa = it.isIntersecting;
});
for (const el of $$('[data-isuki]')) {
  let cv = el;
  if (el.tagName === 'IMG') {
    cv = document.createElement('canvas');
    cv.width = 128; cv.height = 64; cv.className = el.className;
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', el.dataset.rotulo || el.alt);
    el.replaceWith(cv);
  }
  const v = el.dataset.isuki;
  cv.tela = new Tela(cv, v === 'ciclo' ? null : +v);
  cv.tela.desenhar(0);
  telas.push(cv.tela);
  naTela.observe(cv);
}
function animar(t) {
  for (const tela of telas)                              // ~20 quadros por segundo, só as que aparecem
    if (tela.ativa && t - tela.ultimo >= 50) { tela.ultimo = t; tela.desenhar(t); }
  requestAnimationFrame(animar);
}
if (!parado) requestAnimationFrame(animar);

const oled = $('#isukiOled').tela;
let humorAtual = 1;
const legendaHumor = () => {                             // idioma.js traduz, se estiver em inglês
  const pt = 'Humor: ' + NOMES[humorAtual];
  $('#humorNome').textContent = typeof IDIOMA !== 'undefined' ? IDIOMA.t(pt) : pt;
};
addEventListener('idioma', legendaHumor);
function mudarHumor(h) {
  oled.alvo = humorAtual = h;
  if (parado) oled.desenhar(0);
  legendaHumor();
}

// ---------- abas de recursos (teclado: setas, Home, End) ----------
const abas = $$('[role=tab]');
function escolherAba(aba, foco) {
  for (const a of abas) {
    const sim = a === aba;
    a.setAttribute('aria-selected', sim);
    a.tabIndex = sim ? 0 : -1;
    $('#' + a.getAttribute('aria-controls')).hidden = !sim;
  }
  mudarHumor(+aba.dataset.humor);
  if (foco) aba.focus();
}
for (const a of abas) {
  a.addEventListener('click', () => escolherAba(a));
  a.addEventListener('keydown', (e) => {
    const i = abas.indexOf(a);
    const alvo = { ArrowRight: abas[(i + 1) % abas.length], ArrowLeft: abas[(i - 1 + abas.length) % abas.length],
                   Home: abas[0], End: abas[abas.length - 1] }[e.key];
    if (alvo) { e.preventDefault(); escolherAba(alvo, true); }
  });
}

// ---------- versões (site/versoes.json, escrito por ferramentas/atualizar-binarios.mjs) ----------
fetch('versoes.json', { cache: 'no-cache' }).then((r) => r.json()).then((v) => {
  for (const el of $$('[data-v]')) {
    const [grupo, campo] = el.dataset.v.split('.');
    let t = v[grupo]?.[campo];
    if (campo === 'data' && t) t = t.split('-').reverse().join('/');
    if (t) el.textContent = t;
  }
}).catch(() => {});

// ---------- time-lapse da arte: toca sozinho (mudo) só enquanto está na tela ----------
const timelapse = $('#timelapse');
if (timelapse && !parado) {
  let mexeu = false, pausaMinha = false;               // pausou na mão: para de tocar sozinho
  timelapse.addEventListener('pause', () => { if (pausaMinha) pausaMinha = false; else mexeu = true; });
  new IntersectionObserver(([it]) => {
    if (mexeu) return;
    if (it.isIntersecting) timelapse.play().catch(() => {});
    else if (!timelapse.paused) { pausaMinha = true; timelapse.pause(); }
  }, { threshold: 0.4 }).observe(timelapse);
}
