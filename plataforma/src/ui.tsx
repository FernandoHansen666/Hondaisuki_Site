// Layout, estilo "gótico kawaii" e o gráfico do trecho de 0 a 100.
import { html } from "hono/html";
import type { Child } from "hono/jsx";
import type { Usuario } from "./util";

export const n1 = (x: number) => x.toFixed(1).replace(".", ",");

const CSS = `
:root{--fundo:#0b0710;--cartao:#150d1c;--borda:#2c1d3a;--rosa:#ff7eb9;--lilas:#b58cff;
--rubi:#e0456b;--tinta:#f3e9f7;--fraco:#a892b8}
*{box-sizing:border-box}
body{margin:0;background:var(--fundo);color:var(--tinta);
font-family:Georgia,"Iowan Old Style","Palatino Linotype","Times New Roman",serif;
font-size:17px;line-height:1.5}
a{color:var(--rosa)}
header{text-align:center;padding:18px 12px 6px}
.marca{font-size:1.45rem;color:var(--rosa);text-decoration:none;letter-spacing:.02em}
.marca small{display:block;color:var(--lilas);font-size:.8rem;letter-spacing:.3em}
nav{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 16px;padding:8px 12px 12px;
border-bottom:1px solid var(--borda)}
nav a,nav button{color:var(--lilas);text-decoration:none;font:inherit;font-size:.95rem;
background:none;border:0;padding:6px 2px;cursor:pointer}
nav form{display:inline;margin:0}
main{max-width:640px;margin:0 auto;padding:14px 12px 40px}
h1{font-size:1.5rem;color:var(--rosa);margin:14px 0 10px;font-weight:normal}
h2{font-size:1.15rem;color:var(--lilas);margin:0 0 10px;font-weight:normal}
h1::before,h2::before{content:"† ";color:var(--lilas);opacity:.7}
.enfeite{text-align:center;color:var(--lilas);letter-spacing:.6em;margin:18px 0;opacity:.75}
.cartao{background:var(--cartao);border:1px solid var(--borda);border-radius:14px;
padding:14px;margin:0 0 14px}
.fraco{color:var(--fraco);font-size:.9rem}
.aviso{border-color:var(--rubi);color:#ffd3de}
.certo{border-color:var(--lilas)}
label{display:block;margin:10px 0 4px;color:var(--fraco);font-size:.9rem}
input[type=text],input[type=email],input[type=password],input[type=number],select,textarea{
width:100%;background:var(--fundo);color:var(--tinta);border:1px solid var(--borda);
border-radius:10px;padding:11px;font:inherit}
input:focus,select:focus,textarea:focus{outline:2px solid var(--lilas);outline-offset:1px}
label.marcar{display:flex;gap:10px;align-items:flex-start;color:var(--tinta);font-size:1rem}
label.marcar input{margin-top:6px;accent-color:var(--rosa);width:18px;height:18px}
button,.botao{display:inline-block;background:var(--rosa);color:#1a0b16;border:0;
border-radius:999px;padding:11px 20px;font:inherit;font-weight:bold;cursor:pointer;
text-decoration:none;margin-top:12px}
button.sec,.botao.sec{background:none;color:var(--lilas);border:1px solid var(--lilas)}
button.perigo{background:none;color:var(--rubi);border:1px solid var(--rubi)}
button.mini{padding:4px 12px;font-size:.85rem;margin:0}
.linha{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.numeros{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0 0 14px}
.numero{background:var(--cartao);border:1px solid var(--borda);border-radius:14px;padding:12px;
text-align:center}
.numero b{display:block;font-size:1.7rem;color:var(--tinta);font-weight:normal}
.numero span{color:var(--fraco);font-size:.85rem}
.lista{list-style:none;margin:0;padding:0}
.lista li{display:flex;gap:10px;align-items:center;padding:10px 0;border-top:1px solid var(--borda)}
.lista li:first-child{border-top:0}
.lista .pos{color:var(--lilas);min-width:2.2em;font-size:1.1rem}
.lista .meio{flex:1;min-width:0}
.lista .meio a{color:var(--tinta);text-decoration:none;font-size:1.05rem}
.lista .valor{color:var(--rosa);font-size:1.15rem;white-space:nowrap}
.abas{display:flex;gap:8px;margin:0 0 12px;flex-wrap:wrap}
.abas a{padding:7px 14px;border:1px solid var(--borda);border-radius:999px;text-decoration:none;
color:var(--lilas);font-size:.95rem}
.abas a.ativa{background:var(--lilas);color:#150d1c;border-color:var(--lilas)}
.foto{width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:14px;border:1px solid var(--borda);
display:block;margin:0 0 14px;background:var(--cartao)}
.codigo{font-family:"Courier New",monospace;font-size:2.2rem;letter-spacing:.25em;color:var(--rosa);
text-align:center;margin:8px 0}
.selo{font-size:.75rem;border:1px solid var(--rubi);color:var(--rubi);border-radius:999px;
padding:1px 8px;white-space:nowrap}
.curva svg{width:100%;height:auto;display:block;touch-action:pan-y}
.curva .leitura{color:var(--fraco);font-size:.85rem;min-height:1.5em;margin:0 0 4px}
table{width:100%;border-collapse:collapse;font-size:.85rem}
td,th{padding:4px 6px;text-align:right;border-top:1px solid var(--borda)}
th{color:var(--fraco);font-weight:normal}
details summary{color:var(--lilas);cursor:pointer;font-size:.9rem;margin-top:8px}
footer{text-align:center;color:var(--fraco);font-size:.8rem;padding:0 12px 30px}
`;

// Leitura ao tocar no gráfico e redução da foto antes do envio.
const JS = `
document.querySelectorAll('.curva').forEach(function(box){
  var svg=box.querySelector('svg'),d=JSON.parse(box.dataset.t),out=box.querySelector('.leitura'),
      fio=svg.querySelector('.fio'),n=d.vel.length,padrao=out.textContent;
  function mover(e){
    var r=svg.getBoundingClientRect(),vx=(e.clientX-r.left)/r.width*340,
        i=Math.max(0,Math.min(n-1,Math.round((vx-36)/294*(n-1)))),x=36+i/(n-1)*294;
    fio.setAttribute('x1',x);fio.setAttribute('x2',x);fio.style.display='';
    out.textContent=((i-d.pre)/d.hz).toFixed(1).replace('.',',')+' s ・ '+d.vel[i]+' km/h ・ '
      +d.rpm[i]+' rpm ・ borboleta '+d.tps[i]+'%';
  }
  svg.addEventListener('pointermove',mover);svg.addEventListener('pointerdown',mover);
  svg.addEventListener('pointerleave',function(){fio.style.display='none';out.textContent=padrao;});
});
var fi=document.querySelector('input[data-reduzir]');
if(fi)fi.addEventListener('change',function(){
  var f=fi.files[0];if(!f)return;var img=new Image();
  img.onload=function(){
    var k=Math.min(1,1024/Math.max(img.width,img.height)),cv=document.createElement('canvas');
    cv.width=Math.round(img.width*k);cv.height=Math.round(img.height*k);
    cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
    cv.toBlob(function(b){try{var dt=new DataTransfer();
      dt.items.add(new File([b],'foto.jpg',{type:'image/jpeg'}));fi.files=dt.files;}catch(e){}
      URL.revokeObjectURL(img.src);},'image/jpeg',0.8);
  };
  img.src=URL.createObjectURL(f);
});
`;

export function pagina(titulo: string, usuario: Usuario | null, conteudo: Child) {
  return html`<!DOCTYPE html>${(
    <html lang="pt-BR">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#0b0710" />
        <title>{titulo} ・ Hondaisuki</title>
        <style dangerouslySetInnerHTML={{ __html: CSS }} />
      </head>
      <body>
        <header>
          <a class="marca" href="/">
            Hondaisuki ・ ホンダ好き<small>✝ ♥ ✝</small>
          </a>
        </header>
        <nav>
          <a href="/rankings">Rankings</a>
          {usuario ? (
            <>
              <a href="/garagem">Garagem</a>
              <a href="/conta">Conta</a>
              {usuario.admin ? <a href="/moderacao">Moderação</a> : null}
              <form method="post" action="/sair"><button type="submit">Sair</button></form>
            </>
          ) : (
            <>
              <a href="/entrar">Entrar</a>
              <a href="/cadastrar">Criar conta</a>
            </>
          )}
        </nav>
        <main>{conteudo}</main>
        <footer>
          ♥ Hondaisuki é um projeto aberto de entusiastas. As marcas são enviadas pelos
          painéis dos próprios donos e não são homologadas. ♥
        </footer>
        <script dangerouslySetInnerHTML={{ __html: JS }} />
      </body>
    </html>
  )}`;
}

export const Enfeite = () => <div class="enfeite">✝ ♥ ✝</div>;

export const Aviso = ({ erro, ok }: { erro?: string | null; ok?: string | null }) =>
  erro ? <div class="cartao aviso">{erro}</div> : ok ? <div class="cartao certo">{ok}</div> : null;

// ---------- gráfico do trecho ----------
// Três painéis empilhados com o mesmo eixo de tempo (um eixo por medida, sem
// eixo duplo). A geometria (340 de largura, margem 36/10) é repetida no JS acima.

export type Trecho = { hz: number; pre: number; vel: number[]; rpm: number[]; tps: number[] };

const L = 36, PW = 294;

export function Curva({ t, z100 }: { t: Trecho; z100: number }) {
  const n = t.vel.length;
  const x = (i: number) => L + (i / (n - 1)) * PW;
  const paineis = [
    { nome: "Velocidade (km/h)", d: t.vel, passo: 50, min: 100, h: 96 },
    { nome: "RPM", d: t.rpm, passo: 2000, min: 4000, h: 72 },
    { nome: "Borboleta (%)", d: t.tps, passo: 100, min: 100, h: 40 },
  ];
  let y0 = 0;
  const desenho = paineis.map((p) => {
    const topo = y0 + 18;
    const max = Math.max(p.min, Math.ceil(Math.max(...p.d) / p.passo) * p.passo);
    const y = (v: number) => topo + p.h - (v / max) * p.h;
    const pts = p.d.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
    const marcas = [];
    for (let v = 0; v <= max; v += p.passo) marcas.push(v);
    y0 = topo + p.h + 8;
    return { ...p, topo, y, pts, marcas };
  });
  const base = y0;
  const total = (n - 1) / t.hz;
  const passoX = [1, 2, 5, 10, 20, 60].find((s) => total / s <= 6) ?? 60;
  const segs = [];
  for (let s = Math.ceil(-t.pre / t.hz / passoX) * passoX; s <= (n - 1 - t.pre) / t.hz; s += passoX)
    segs.push(s);
  const i100 = t.vel.findIndex((v, i) => i >= t.pre && v >= 100);
  const vel = desenho[0];
  const padrao = "Toque no gráfico para ler os valores";

  return (
    <div class="curva" data-t={JSON.stringify(t)}>
      <p class="leitura">{padrao}</p>
      <svg viewBox={`0 0 340 ${base + 16}`} role="img"
           aria-label={`Curva do 0 a 100 em ${n1(z100)} segundos: velocidade, RPM e borboleta`}>
        {desenho.map((p) => (
          <g>
            <text x={L} y={p.topo - 6} fill="#a892b8" font-size="10">{p.nome}</text>
            {p.marcas.map((v) => (
              <>
                <line x1={L} x2={L + PW} y1={p.y(v)} y2={p.y(v)} stroke="#2c1d3a" stroke-width="1" />
                <text x={L - 5} y={p.y(v) + 3} fill="#a892b8" font-size="9" text-anchor="end">{v}</text>
              </>
            ))}
            <polyline points={p.pts} fill="none" stroke="#ff7eb9" stroke-width="2"
                      stroke-linejoin="round" stroke-linecap="round" />
          </g>
        ))}
        {segs.map((s) => (
          <text x={x(t.pre + s * t.hz)} y={base + 10} fill="#a892b8" font-size="9" text-anchor="middle">
            {s} s
          </text>
        ))}
        {i100 >= 0 ? (
          <>
            <circle cx={x(i100)} cy={vel.y(t.vel[i100])} r="5" fill="#ff7eb9" stroke="#150d1c" stroke-width="2" />
            <text x={x(i100) - 8} y={vel.y(t.vel[i100]) - 7} fill="#f3e9f7" font-size="10" text-anchor="end">
              100 km/h
            </text>
          </>
        ) : null}
        <line class="fio" x1="0" x2="0" y1="14" y2={base - 8} stroke="#b58cff" stroke-width="1"
              style="display:none" />
      </svg>
      <details>
        <summary>Ver os números</summary>
        <table>
          <tr><th>Tempo</th><th>km/h</th><th>RPM</th><th>Borboleta</th></tr>
          {t.vel.map((v, i) =>
            (i - t.pre) % t.hz === 0 ? (
              <tr><td>{(i - t.pre) / t.hz} s</td><td>{v}</td><td>{t.rpm[i]}</td><td>{t.tps[i]}%</td></tr>
            ) : null)}
        </table>
      </details>
    </div>
  );
}
