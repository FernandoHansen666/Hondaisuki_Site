// Hondaisuki — atualizar pelo navegador.
//
// A página manda o .hds (firmware criptografado e assinado) pelo cabo USB (Web Serial)
// para a Hondaisuki que já está rodando; quem confere a assinatura, descriptografa e
// instala é a própria placa. O site nunca grava firmware aberto e não tem chave nenhuma.
//
// Protocolo (115200 8N1): linhas "@HDS {json}\n"; o resto que chega é log do firmware.
//   ota_info · ota_ini · ota_bloco (+ n bytes brutos, CRC32 do zlib) · ota_fim ·
//   ota_instalar · ota_limpar; e, sozinha depois de reiniciar, boot e ota_confirmado.
(() => {
  const raiz = document.getElementById('atualizar');
  if (!raiz) return;
  const $ = (id) => document.getElementById(id);
  const el = {
    versao: $('at-versao'), data: $('at-data'), tam: $('at-tam'), placa: $('at-placa'), notas: $('at-notas'),
    semnav: $('at-semnav'), nota: $('at-nota'), estado: $('at-estado'), barra: $('at-barra'),
    progresso: $('at-progresso'), botao: $('at-botao'), log: $('at-log'),
  };

  const BAUD = 115200, BLOCO = 4096, TENTATIVAS = 3;
  const idioma = () => (typeof IDIOMA !== 'undefined' ? IDIOMA : null);   // de idioma.js
  const T = (pt, v = {}) => {
    let s = idioma() ? idioma().t(pt) : pt;
    for (const k in v) s = s.split(`{${k}}`).join(v[k]);
    return s;
  };
  const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
  const kb = (n) => `${Math.round(n / 1024)} KB`;
  const mb = (n) => `${(n / 1048576).toFixed(2).replace('.', idioma()?.atual === 'en' ? '.' : ',')} MB`;
  const num = (v) => (String(v ?? '').match(/^(\d+)\.(\d+)/) || [0, 0, 0]).slice(1, 3).map(Number);
  const comparar = (a, b) => { const [x, y] = [num(a), num(b)]; return x[0] - y[0] || x[1] - y[1]; };
  const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

  const CRC = new Uint32Array(256).map((_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  const crc32 = (d) => {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  };

  class Erro extends Error { constructor(pt, v, botao) { super(pt); this.v = v; this.botao = botao; } }
  class ErroPorta extends Error {}

  // ---------- estado da tela (tudo redesenhado ao trocar de idioma) ----------
  const tela = {
    estado: null,        // [tipo, texto pt, vars]
    nota: null,          // [texto pt, vars]
    botao: null,         // [texto pt, vars, ação, desligado]
    progresso: null,     // [feito, total, segundos restantes] ou 'esperando'
    placa: null,         // versão na placa conectada
  };
  function desenhar() {
    const e = tela.estado;
    el.estado.textContent = e ? T(e[1], e[2]) : '';
    el.estado.dataset.tipo = e ? e[0] : '';
    el.nota.hidden = !tela.nota;
    if (tela.nota) el.nota.textContent = T(tela.nota[0], tela.nota[1]);
    el.placa.textContent = tela.placa ? `v${tela.placa}` : T('conecte para ver');
    const b = tela.botao;
    el.botao.hidden = !b;
    if (b) { el.botao.textContent = T(b[0], b[1]); el.botao.disabled = !!b[3]; }
    const p = tela.progresso;
    el.barra.hidden = el.progresso.hidden = !p;
    el.barra.classList.toggle('atualizar__barra--esperando', p === 'esperando');
    if (p && p !== 'esperando') {
      const [feito, total, resta] = p;
      el.barra.firstElementChild.style.width = `${(100 * feito / total).toFixed(1)}%`;
      el.progresso.textContent = resta == null ? T('{a} de {b}', { a: kb(feito), b: kb(total) })
        : T('{a} de {b} · faltam cerca de {t}', { a: kb(feito), b: kb(total), t: tempo(resta) });
    } else if (p) { el.barra.firstElementChild.style.width = ''; el.progresso.textContent = ''; }
    if (ficha) {
      el.tam.textContent = mb(ficha.tam);
    }
  }
  const tempo = (s) => (s >= 60 ? `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s` : `${Math.max(1, Math.round(s))} s`);
  const estado = (tipo, pt, v) => { tela.estado = [tipo, pt, v]; desenhar(); };
  const botao = (pt, acao, v, desligado) => { tela.botao = [pt, v, acao, desligado]; desenhar(); };
  el.botao.addEventListener('click', () => { const a = tela.botao?.[2]; if (a && !el.botao.disabled) a(); });
  addEventListener('idioma', desenhar);

  // ---------- log da serial (linhas que não são do protocolo) ----------
  const linhasLog = [];
  function log(l) {
    l = l.replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '').trimEnd();
    if (!l) return;
    linhasLog.push(l);
    if (linhasLog.length > 400) linhasLog.splice(0, linhasLog.length - 400);
    const fim = el.log.scrollTop + el.log.clientHeight >= el.log.scrollHeight - 4;
    el.log.textContent = linhasLog.join('\n');
    if (fim) el.log.scrollTop = el.log.scrollHeight;
  }

  // ---------- a placa pela porta serial ----------
  class Placa {
    constructor(porta) { this.porta = porta; this.caixa = []; this.esperas = new Set(); this.viva = true; }

    async abrir() {
      await this.porta.open({ baudRate: BAUD, bufferSize: 16384 });
      // No DevKit, DTR e RTS ligam no EN/BOOT do ESP32: soltos, a placa roda normal.
      try { await this.porta.setSignals({ dataTerminalReady: false, requestToSend: false }); } catch {}
      this.escritor = this.porta.writable.getWriter();
      this.lendo = this.ler();
    }

    async ler() {
      const dec = new TextDecoder();
      let resto = '';
      while (this.porta.readable && !this.fechando) {
        const leitor = this.leitor = this.porta.readable.getReader();
        try {
          for (;;) {
            const { value, done } = await leitor.read();
            if (done) break;
            resto += dec.decode(value, { stream: true });
            let i;
            while ((i = resto.indexOf('\n')) >= 0) { this.linha(resto.slice(0, i)); resto = resto.slice(i + 1); }
            if (resto.length > 16384) { log(resto); resto = ''; }
          }
        } catch {
          // erro de quadro/break enquanto a placa reinicia: a porta segue aberta, continua lendo
        } finally { leitor.releaseLock(); }
        if (this.fechando) break;
      }
      this.viva = false;
      this.avisar();
      if (!this.fechando) this.aoCair?.();
    }

    linha(l) {
      l = l.replace(/\r$/, '');
      const k = l.indexOf('@HDS {');
      if (k < 0) return log(l);
      if (k > 0) log(l.slice(0, k));
      let m;
      try { m = JSON.parse(l.slice(k + 5)); } catch { return log(l); }
      if (!m || typeof m.c !== 'string') return;
      this.caixa.push(m);
      this.avisar();
    }

    avisar() { for (const f of [...this.esperas]) f(); }
    limpar(...cs) { this.caixa = this.caixa.filter((m) => !cs.includes(m.c)); }

    // Próxima mensagem com um dos comandos; null se o tempo acabar.
    esperar(cs, ms) {
      cs = [].concat(cs);
      return new Promise((ok, falha) => {
        let rel;
        const fim = () => { clearTimeout(rel); this.esperas.delete(olhar); };
        const olhar = () => {
          const i = this.caixa.findIndex((m) => cs.includes(m.c));
          if (i >= 0) { fim(); ok(this.caixa.splice(i, 1)[0]); }
          else if (!this.viva) { fim(); falha(new ErroPorta()); }
        };
        rel = setTimeout(() => { fim(); ok(null); }, ms);
        this.esperas.add(olhar);
        olhar();
      });
    }

    async enviar(obj, dados) {
      if (!this.viva) throw new ErroPorta();
      const cab = new TextEncoder().encode(`@HDS ${JSON.stringify(obj)}\n`);
      let tudo = cab;
      if (dados) { tudo = new Uint8Array(cab.length + dados.length); tudo.set(cab); tudo.set(dados, cab.length); }
      try { await this.escritor.write(tudo); } catch { this.viva = false; throw new ErroPorta(); }
    }

    async pedir(obj, ms, dados) {
      this.limpar(obj.c);
      await this.enviar(obj, dados);
      return this.esperar(obj.c, ms);
    }

    async fechar() {
      this.fechando = true;
      try { await this.leitor?.cancel(); } catch {}
      try { await this.lendo; } catch {}
      try { this.escritor?.releaseLock(); } catch {}
      try { await this.porta.close(); } catch {}
      this.viva = false;
    }
  }

  // ---------- a versão publicada ----------
  let ficha = null, hds = null, placa = null, info = null, ocupado = false;

  async function carregarFicha() {
    const r = await fetch(`firmware/versao.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return null;
    const f = await r.json();
    const ok = typeof f.versao === 'string' && /^[\w.-]+\.hds$/.test(f.arquivo ?? '') && Number.isInteger(f.tam)
      && /^[0-9a-f]{64}$/.test(f.sha256 ?? '') && typeof f.placa === 'string';
    return ok ? f : null;
  }

  async function baixar() {
    if (hds) return hds;
    const r = await fetch(`firmware/${ficha.arquivo}`);
    if (!r.ok) throw new Erro('Não deu para baixar a atualização. Confira a internet e tente de novo.');
    const d = new Uint8Array(await r.arrayBuffer());
    if (d.length !== ficha.tam || hex(await crypto.subtle.digest('SHA-256', d)) !== ficha.sha256) {
      throw new Erro('A atualização baixada veio com defeito. Recarregue a página e tente de novo.');
    }
    return (hds = d);
  }

  // ---------- conversa com a placa ----------
  async function pedirInfo(ms) {
    const ate = performance.now() + ms;
    while (performance.now() < ate) {
      const r = await placa.pedir({ c: 'ota_info' }, 1000);
      if (r?.d) return r.d;
    }
    throw new Erro('A Hondaisuki não respondeu. Confira se escolheu a porta certa e se o cabo passa dados, e tente de novo.', null, 'conectar');
  }

  const limparUltimo = () => placa.pedir({ c: 'ota_limpar' }, 2000).catch(() => {});

  function trabalhando(sim) {
    ocupado = sim;
    if (sim) botao('Aguarde…', null, null, true);
  }

  async function conectar() {
    let porta;
    try { porta = await navigator.serial.requestPort(); }
    catch { return estado('info', 'Nenhuma porta escolhida. Clique de novo e escolha a Hondaisuki na lista.'); }

    trabalhando(true);
    tela.nota = null; tela.progresso = null; tela.placa = null;
    const baixando = baixar();
    baixando.catch(() => {});
    try {
      if (placa) await placa.fechar();
      placa = new Placa(porta);
      try { await placa.abrir(); }
      catch { throw new Erro('Não deu para abrir a porta. Feche outros programas que estejam usando a Hondaisuki (como o monitor serial da IDE do Arduino) e tente de novo.', null, 'conectar'); }
      placa.aoCair = () => { if (!ocupado) caiu(); };
      estado('info', 'Conectando… a Hondaisuki pode reiniciar ao ligar o cabo.');
      await dormir(3000);
      info = await pedirInfo(10000);
      await baixando;
      analisar();
    } catch (e) { falhou(e); }
    finally { ocupado = false; }
  }

  function analisar() {
    tela.placa = info.fw;
    if (info.ultimo === 'voltou') {
      tela.nota = ['A última atualização falhou e a Hondaisuki voltou para a versão anterior.'];
      limparUltimo();
    } else if (info.ultimo) limparUltimo();

    if (!info.placa) {   // firmware antigo: responde sem o campo "placa" e não atualiza pelo cabo
      estado('erro', 'Esta Hondaisuki tem um firmware antigo, que não atualiza pelo cabo. Fale com quem gravou a sua placa.');
      return botao('Conectar outra Hondaisuki', conectar);
    }
    if (info.placa !== ficha.placa) {
      estado('erro', 'Esta placa ({p}) não é compatível com esta atualização.', { p: info.placa || '?' });
      return botao('Conectar outra Hondaisuki', conectar);
    }
    if (!info.sd) {
      estado('erro', 'A Hondaisuki precisa de um cartão SD para receber a atualização. Coloque um cartão e conecte de novo.');
      return botao('Conectar de novo', conectar);
    }
    const dif = comparar(info.fw, ficha.versao);
    if (dif > 0) {
      estado('aviso', 'Sua Hondaisuki já tem a versão {a}, mais nova que a do site ({b}).', { a: info.fw, b: ficha.versao });
      return botao('Conectar outra Hondaisuki', conectar);
    }
    const meu = info.tmp_sha === ficha.sha256;
    if (typeof info.livre === 'number' && info.livre + (meu ? info.tmp : 0) < ficha.tam && !(info.pronto && info.pronto_ver === ficha.versao)) {
      estado('erro', 'O cartão SD está cheio: a atualização precisa de {m} livres.', { m: mb(ficha.tam) });
      return botao('Conectar de novo', conectar);
    }
    if (dif === 0) estado('info', 'Sua Hondaisuki já está atualizada na versão {v}. Se quiser, dá para instalar de novo.', { v: info.fw });
    else estado('info', 'Sua Hondaisuki está na versão {a}. A versão {b} está pronta para instalar.', { a: info.fw, b: ficha.versao });
    if (meu && info.tmp > 0 && info.tmp < ficha.tam) {
      tela.progresso = [info.tmp, ficha.tam];
      return botao('Continuar de onde parou', atualizar);
    }
    botao(dif === 0 ? 'Instalar de novo' : 'Atualizar para a {v}', atualizar, { v: ficha.versao });
  }

  async function atualizar() {
    trabalhando(true);
    try {
      if (!placa?.viva) throw new ErroPorta();
      if (!(info.pronto && info.pronto_ver === ficha.versao)) await enviarArquivo();
      await instalar();
    } catch (e) { falhou(e); }
    finally { ocupado = false; }
  }

  const MSG_INI = {
    sem_sd: 'A Hondaisuki está sem cartão SD. Coloque um cartão e conecte de novo.',
    sem_espaco: 'O cartão SD da Hondaisuki está cheio. Libere espaço e tente de novo.',
    ocupado: 'A Hondaisuki está ocupada com outra coisa (o app pode estar mandando algo). Espere um pouco e tente de novo.',
    sem_chave: 'O firmware desta Hondaisuki foi gravado sem as chaves de atualização. Fale com quem gravou a sua placa.',
  };

  async function enviarArquivo(recomecos = 0) {
    const r = await placa.pedir({ c: 'ota_ini', tam: ficha.tam, sha: ficha.sha256, ver: ficha.versao }, 5000);
    if (!r) throw new Erro('A Hondaisuki parou de responder. Clique para tentar de novo: continua de onde parou.');
    if (r.ok === false) throw new Erro(MSG_INI[r.msg] ?? 'A Hondaisuki recusou a atualização ({m}).', { m: r.msg });
    let de = r.d?.de;
    if (!Number.isInteger(de) || de < 0 || de > ficha.tam) throw new Erro('A Hondaisuki respondeu algo inesperado. Tente de novo.');

    estado('info', de > 0 ? 'Continuando o envio de onde parou. Não tire o cabo.' : 'Enviando a atualização. Não tire o cabo.');
    const t0 = performance.now(), de0 = de;
    let falhas = 0, cartao = 0;
    const mostrar = () => {
      const passou = (performance.now() - t0) / 1000, feito = de - de0;
      tela.progresso = [de, ficha.tam, passou > 2 && feito > 0 ? (ficha.tam - de) * passou / feito : null];
      desenhar();
    };
    mostrar();

    while (de < ficha.tam) {
      const n = Math.min(BLOCO, ficha.tam - de);
      const bloco = hds.subarray(de, de + n);
      const resp = await placa.pedir({ c: 'ota_bloco', de, n, crc: crc32(bloco) }, 3000, bloco);
      let novo, erro;
      if (resp?.msg === 'sem_envio') {
        // a placa perdeu o envio (reiniciou?): abre de novo com o mesmo sha e continua do que ela tiver
        if (recomecos >= 2) throw new Erro('A Hondaisuki parou de responder. Clique para tentar de novo: continua de onde parou.');
        log('[site] ota_bloco: sem_envio; abrindo o envio de novo');
        return enviarArquivo(recomecos + 1);
      }
      if (resp?.d && Number.isInteger(resp.d.n)) { novo = resp.d.n; erro = resp.d.erro; }
      else {
        // sem resposta (ou "tempo"): pergunta onde parou e continua de lá
        erro = resp ? resp.msg || 'erro' : 'sem resposta';
        novo = (await pedirInfo(10000)).tmp;
        if (!Number.isInteger(novo)) throw new Erro('A Hondaisuki respondeu algo inesperado. Tente de novo.');
      }
      if (novo < 0 || novo > ficha.tam) throw new Erro('A Hondaisuki respondeu algo inesperado. Tente de novo.');
      if (erro === 'erro_sd') cartao++;
      if (erro) log(`[site] bloco em ${de}: ${erro}; continuando de ${novo}`);
      const antes = de;
      de = novo;
      if (!erro && de > antes) falhas = 0;
      else if (++falhas > TENTATIVAS) {
        if (erro === 'erro_sd' || cartao) throw new Erro('Problema no cartão SD da Hondaisuki. Confira o cartão (ou troque por outro) e tente de novo.');
        throw new Erro('O envio falhou várias vezes no mesmo ponto. Confira o cabo e clique para tentar de novo: continua de onde parou.');
      }
      mostrar();
    }

    estado('info', 'Conferindo o arquivo na Hondaisuki…');
    const f = await placa.pedir({ c: 'ota_fim' }, 20000);
    if (!f) throw new Erro('A Hondaisuki parou de responder. Clique para tentar de novo: continua de onde parou.');
    if (f.ok === false) {
      // "tam": faltam bytes, o ota_ini continua de onde parou; "sha": a placa apagou, começa do zero
      if ((f.msg === 'sha' || f.msg === 'tam') && recomecos < 2) {
        log(`[site] ota_fim: ${f.msg}; abrindo o envio de novo`);
        return enviarArquivo(recomecos + 1);
      }
      throw new Erro('O arquivo chegou com defeito na Hondaisuki. Tente de novo.');
    }
  }

  const MSG_INSTALAR = {
    andando: 'Por segurança, a Hondaisuki não instala com o carro andando. Pare o carro e tente de novo.',
    assinatura: 'A Hondaisuki recusou o arquivo: ele não passou na conferência de arquivo oficial. Não instalou nada; a versão atual continua.',
    sem_arquivo: 'A Hondaisuki não achou o arquivo recebido. Tente de novo para enviar outra vez.',
    versao_antiga: 'A Hondaisuki não instala uma versão mais antiga que a dela.',
    placa: 'Esta atualização não é para esta placa. Não instalou nada.',
    invalido: 'A Hondaisuki recusou o arquivo: o formato está errado. Não instalou nada.',
    nao_cabe: 'A atualização não cabe na memória desta Hondaisuki. Não instalou nada.',
    erro_sd: 'Problema no cartão SD da Hondaisuki. Confira o cartão (ou troque por outro) e tente de novo.',
    sem_chave: 'O firmware desta Hondaisuki foi gravado sem as chaves de atualização. Fale com quem gravou a sua placa.',
  };

  async function instalar() {
    estado('info', 'Instalando. A tela da Hondaisuki mostra ATUALIZANDO e ela reinicia sozinha. Não tire o cabo.');
    tela.progresso = 'esperando'; desenhar();
    placa.limpar('boot', 'ota_confirmado');
    const r = await placa.pedir({ c: 'ota_instalar' }, 15000);
    if (!r) throw new Erro('A Hondaisuki parou de responder. Clique para tentar de novo.');
    if (r.ok === false) {
      tela.progresso = null;
      if (r.msg === 'sem_arquivo') info.pronto = false;
      throw new Erro(MSG_INSTALAR[r.msg] ?? 'A Hondaisuki recusou a instalação ({m}).', { m: r.msg },
        r.msg === 'versao_antiga' || r.msg === 'placa' ? 'conectar' : null);
    }

    const ate = performance.now() + 120000;
    let reiniciou = false;
    for (;;) {
      const m = await placa.esperar(['boot', 'ota_confirmado'], ate - performance.now());
      if (!m) break;
      if (m.c === 'boot') {
        tela.placa = m.d?.fw;
        if (m.d?.ultimo === 'voltou') {
          tela.progresso = null;
          estado('erro', 'A versão nova falhou e a Hondaisuki voltou para a anterior ({v}). Seus ajustes continuam lá.', { v: m.d.fw });
          await limparUltimo();
          return botao('Tentar de novo', recomecar);
        }
        reiniciou = true;
        estado('info', 'Ela reiniciou na versão {v}. Esperando a confirmação…', { v: m.d?.fw });
      } else {
        tela.placa = m.d?.fw; tela.progresso = null; tela.nota = null;
        estado('ok', 'Pronto: sua Hondaisuki está na versão {v}. Já pode tirar o cabo.', { v: m.d?.fw });
        await limparUltimo();
        return botao('Conectar outra Hondaisuki', conectar);
      }
    }
    tela.progresso = null;
    estado('aviso', reiniciou
      ? 'Ela reiniciou, mas a confirmação não chegou a tempo. Clique para conferir a versão dela.'
      : 'A Hondaisuki não voltou a responder depois de instalar. Clique para conferir a versão dela.');
    botao('Conferir', conferir);
  }

  async function conferir() {
    trabalhando(true);
    try { info = await pedirInfo(10000); analisar(); } catch (e) { falhou(e); } finally { ocupado = false; }
  }

  // Tentar de novo: pergunta à placa onde parou; o ota_ini continua do que ela já tem.
  async function recomecar() {
    if (!placa?.viva) return conectar();
    trabalhando(true);
    try { info = await pedirInfo(10000); } catch (e) { ocupado = false; return falhou(e); }
    ocupado = false;
    analisar();
    if (tela.botao?.[2] === atualizar) atualizar();
  }

  function caiu() {
    tela.progresso = null;
    estado('erro', 'A conexão com a Hondaisuki caiu. Confira o cabo e conecte de novo: a atualização continua de onde parou.');
    botao('Conectar de novo', conectar);
  }

  function falhou(e) {
    if (e instanceof ErroPorta || !placa?.viva) return caiu();
    if (!(e instanceof Erro)) { console.error(e); e = new Erro('Algo deu errado. Tente de novo.'); }
    if (tela.progresso === 'esperando') tela.progresso = null;
    estado('erro', e.message, e.v);
    if (e.botao === 'conectar') botao('Conectar de novo', conectar);
    else botao('Tentar de novo', recomecar);
  }

  addEventListener('beforeunload', (ev) => { if (ocupado) { ev.preventDefault(); ev.returnValue = ''; } });

  // ---------- começo ----------
  const celular = navigator.userAgentData?.mobile ?? /Android|iPhone|iPad/i.test(navigator.userAgent);
  (async () => {
    try { ficha = await carregarFicha(); } catch { ficha = null; }
    if (ficha) {
      el.versao.textContent = ficha.versao;
      if (ficha.data) el.data.textContent = ficha.data.split('-').reverse().join('/');
      if (ficha.notas) { el.notas.textContent = ficha.notas; el.notas.hidden = false; }
    }
    if (!navigator.serial || celular) {
      el.semnav.hidden = false;
      return desenhar();
    }
    if (!ficha) {
      el.tam.textContent = '--';            // o tamanho do versoes.json seria de um arquivo que não está no site
      estado('info', 'Ainda não tem atualização publicada aqui. Quando sair uma versão nova, ela aparece nesta página.');
      return desenhar();
    }
    botao('\u26A1\uFE0E Conectar a Hondaisuki', conectar);
  })();
})();
