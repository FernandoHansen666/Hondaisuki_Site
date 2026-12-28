// Hondaisuki — site em inglês. O HTML fica em português; aqui está a tradução de cada
// texto, pela forma exata como aparece no HTML (espaços juntados). Texto novo no HTML sem
// entrada aqui continua em português no modo inglês: no console, IDIOMA.faltando() lista.
//
// Escolha: ?lang=en / ?lang=pt na URL, depois a última escolha (localStorage); sem nenhuma
// das duas, português. Não segue o idioma do navegador: o Google renderiza em inglês e
// indexaria a página traduzida.
const EN = {
  // ---------- página e cabeçalho ----------
  'Hondaisuki ・ ホンダ好き — o painel que gosta do seu Honda': 'Hondaisuki ・ ホンダ好き — the dash that loves your Honda',
  'Pular para o conteúdo': 'Skip to content',
  'Recursos': 'Features',
  'Ligar': 'Hook up',
  'Privacidade': 'Privacy',
  'Instalar': 'Install',
  'Hondaisuki, início': 'Hondaisuki, home',
  'Seções': 'Sections',
  'Uma telinha que entra no lugar do relógio do seu Honda antigo e mostra tudo o que o carro está fazendo, com a Isuki reagindo a cada acelerada.':
    'A little screen that replaces the clock of your classic Honda and shows everything the car is doing, with Isuki reacting to every throttle blip.',
  'Uma telinha no lugar do relógio do seu Honda antigo, com a Isuki reagindo a cada acelerada.':
    'A little screen in place of your classic Honda’s clock, with Isuki reacting to every throttle blip.',

  // ---------- herói ----------
  '// para quem ama Honda antigo': '// for classic Honda lovers',
  'Hondaisuki é o display digital que substitui o relógio original do painel para entregar telemetria em tempo real — RPM, velocidade, temperatura e consumo — com a personalidade da <b>Isuki</b>, que reage à sua pilotagem.':
    'Hondaisuki is the digital display that replaces the stock dash clock to deliver real-time telemetry — RPM, speed, temperature and fuel economy — with the personality of <b>Isuki</b>, who reacts to the way you drive.',
  '⚡︎ Instalar o firmware': '⚡︎ Install the firmware',
  '♡ Conheça o app': '♡ Meet the app',
  'Hondas antigos': 'Classic Hondas',
  'App no celular': 'Phone app',
  'Feito por entusiastas': 'Made by enthusiasts',
  'Destaques': 'Highlights',
  'Rolar para baixo': 'Scroll down',
  'A Isuki no display, passando por todos os humores': 'Isuki on the display, going through all her moods',
  '0 a 100': '0 to 100',
  'Faça você mesmo': 'Do it yourself',
  'Velocidade máxima': 'Top speed',
  'Código aberto': 'Open source',

  // ---------- Isuki ----------
  '01 // personagem': '01 // character',
  'A Isuki': 'Meet Isuki',
  'Ela habita o display e acompanha o acelero junto com você.': 'She lives in the display and rides along every time you floor it.',
  'Tédio': 'Bored',
  'Giro baixo, carro parado. Cotovelo no volante e cara de quem quer ir embora.': 'Low revs, car standing still. Elbow on the wheel and a face that says “can we go now?”.',
  'Rodando no dia a dia. Mão no volante, tudo sob controle.': 'Everyday cruising. Hand on the wheel, all under control.',
  'Tensão': 'Tense',
  'O giro subiu. As duas mãos no volante e o olhar fixo na pista.': 'Revs are up. Both hands on the wheel, eyes locked on the road.',
  'Pé embaixo. O painel entra no modo Race com animação própria.': 'Foot down. The dash switches to Race mode with its own animation.',
  'Depois de 8 segundos ou mais no Race, ganha 6 segundos de pura felicidade.': 'After 8 seconds or more in Race, she gets 6 seconds of pure joy.',
  'Choro': 'Crying',
  'A luz da injeção acendeu. Hora de ler os códigos de erro.': 'The check engine light is on. Time to read the trouble codes.',
  'Isuki entediada, com cara de sono': 'Isuki bored and sleepy',
  'Isuki dirigindo tranquila': 'Isuki driving calmly',
  'Isuki com cara séria, olhar fixo': 'Isuki serious, eyes fixed ahead',
  'Isuki sorrindo, acelerando': 'Isuki smiling, flooring it',
  'Isuki feliz, de olhos fechados, cercada de corações': 'Isuki happy, eyes closed, surrounded by hearts',
  'Isuki chorando com as mãos no rosto': 'Isuki crying with her hands on her face',

  // ---------- recursos ----------
  '02 // recursos': '02 // features',
  'O que ela faz': 'What she does',
  'Motor': 'Engine',
  'Tela': 'Screen',
  'Desempenho': 'Performance',
  'Histórico': 'Logs',
  'Celular': 'Phone',
  'Conversa com o motor': 'Talks to the engine',
  'Ela se liga ao computador da injeção e mostra, na hora, o que o carro está fazendo: giro, velocidade, temperatura da água, bateria e muito mais.':
    'She connects to the engine computer and shows, live, what the car is doing: revs, speed, coolant temperature, battery and much more.',
  'Ligação': 'Connection',
  'um fio só (K-line) até a central da injeção': 'a single wire (K-line) to the engine computer',
  'Sem fio': 'Wireless',
  'também funciona com adaptador Bluetooth': 'also works with a Bluetooth adapter',
  'Avisos': 'Warnings',
  'diz o motivo da luz da injeção acesa': 'tells you why the check engine light is on',
  'Três jeitos de ver': 'Three ways to look',
  'A Isuki com os números principais, uma lista com todos os dados, ou só a Isuki em tela cheia. Três botõezinhos trocam de tela e abrem o menu.':
    'Isuki with the main numbers, a list with all the data, or just Isuki in full screen. Three little buttons switch screens and open the menu.',
  'Relógio': 'Clock',
  'continua mostrando a hora': 'still shows the time',
  'Botões': 'Buttons',
  'três, no próprio painel': 'three, right on the dash',
  'pequena e nítida, combina com o painel': 'small and sharp, matches the dash',
  'Quanto o seu carro anda?': 'How fast is your car?',
  'Ela cronometra o 0 a 100 sozinha: é só sair com o carro parado. Guarda os seus recordes e mostra quanto o carro gastou na viagem.':
    'She times 0 to 100 km/h on her own: just launch from a standstill. She keeps your records and shows how much fuel the trip used.',
  'Recordes': 'Records',
  '0 a 100 e velocidade máxima': '0 to 100 and top speed',
  'Viagem': 'Trip',
  'distância e temperatura máxima': 'distance and peak temperature',
  'Consumo': 'Economy',
  'quantos km por litro (estimado)': 'km per liter (estimated)',
  'Guarda cada passeio': 'Logs every drive',
  'Com um cartão de memória, ela anota tudo, segundo a segundo. Depois é só baixar pelo celular e abrir numa planilha.':
    'With a memory card she writes everything down, second by second. Then just download it on your phone and open it in a spreadsheet.',
  'Cartão': 'Card',
  'micro SD comum': 'regular micro SD',
  'Arquivo': 'File',
  'abre no Excel ou no Google Planilhas': 'opens in Excel or Google Sheets',
  'pelo celular, sem cabo': 'from your phone, no cable',
  'Configura pelo celular': 'Set up from your phone',
  'Ajuste tudo pelo celular, conectado direto nela, sem internet. Ou use o app para ver o painel na tela do telefone.':
    'Adjust everything from your phone, connected straight to her, no internet needed. Or use the app to see the dash on your phone screen.',
  'Ajustes': 'Settings',
  'pelo navegador do celular': 'from your phone’s browser',
  'painel ao vivo e diagnóstico': 'live dash and diagnostics',
  'Bateria': 'Battery',
  'desliga junto com o carro': 'turns off with the car',
  'telinha // ao vivo': 'screen // live',
  'A Isuki na tela do painel': 'Isuki on the dash screen',
  'Humor: tédio': 'Mood: bored',
  'Humor: normal': 'Mood: normal',
  'Humor: tensão': 'Mood: tense',
  'Humor: race': 'Mood: race',

  // ---------- firmware ----------
  '03 // instalação': '03 // install',
  'Instale pelo navegador': 'Install from your browser',
  'Sem baixar programa nenhum: ligue a Hondaisuki no computador com um cabo USB e clique em instalar.':
    'No software to download: plug the Hondaisuki into your computer with a USB cable and click install.',
  'versão // estável': 'version // stable',
  'Lançada em': 'Released',
  'Tamanho': 'Size',
  'Placa': 'Board',
  '⚡︎ Instalar agora': '⚡︎ Install now',
  'Este navegador não consegue instalar. Abra o site no <b>Chrome</b> ou no <b>Edge</b> do computador, ou no Chrome do Android. No iPhone não funciona.':
    'This browser can’t install. Open the site in <b>Chrome</b> or <b>Edge</b> on a computer, or in Chrome on Android. It doesn’t work on iPhone.',
  'A instalação só funciona com o site aberto em <b>https://</b>.': 'Installing only works with the site opened over <b>https://</b>.',
  'Abra este site no Chrome ou no Edge': 'Open this site in Chrome or Edge',
  'No computador. No Android também dá, com um adaptador de cabo (OTG).': 'On a computer. Android works too, with a cable adapter (OTG).',
  'Ligue a Hondaisuki no computador': 'Plug the Hondaisuki into the computer',
  'Use um cabo USB que passe dados: alguns cabos só carregam.': 'Use a USB cable that carries data: some cables only charge.',
  'Escolha a porta': 'Pick the port',
  'Vai aparecer uma lista. Escolha a que tiver um nome como CP210x, CH340 ou USB Serial. Não aparece nada? Instale o driver <a href="https://www.silabs.com/developer-tools/usb-to-uart-bridge-vcp-drivers" rel="noopener">CP210x</a> ou <a href="https://www.wch-ic.com/downloads/CH341SER_EXE.html" rel="noopener">CH340</a>.':
    'A list will show up. Pick the one named something like CP210x, CH340 or USB Serial. Nothing shows up? Install the <a href="https://www.silabs.com/developer-tools/usb-to-uart-bridge-vcp-drivers" rel="noopener">CP210x</a> or <a href="https://www.wch-ic.com/downloads/CH341SER_EXE.html" rel="noopener">CH340</a> driver.',
  'Atualizando? Não apague': 'Updating? Don’t erase',
  'Se o instalador perguntar se quer apagar o aparelho, só apague na primeira vez. Apagar zera os seus ajustes e recordes.':
    'If the installer asks whether to erase the device, only erase the first time. Erasing wipes your settings and records.',
  'Espere cerca de 1 minuto': 'Wait about 1 minute',
  'Não tire o cabo até terminar. Se não começar, segure o botão BOOT da placa enquanto clica em instalar.':
    'Don’t unplug the cable until it’s done. If it doesn’t start, hold the board’s BOOT button while you click install.',

  // ---------- app ----------
  'O painel no seu celular': 'The dash on your phone',
  'Veja o painel na tela do celular, com a Isuki, enquanto dirige. O app também mede arrancadas, explica a luz da injeção acesa e guarda o histórico dos passeios.':
    'See the dash on your phone screen, with Isuki, while you drive. The app also times launches, explains the check engine light and keeps a history of your drives.',
  '04 // app · em breve': '04 // app · coming soon',
  'Situação': 'Status',
  'em testes, quase pronto': 'in testing, almost there',
  'Onde': 'Where',
  'Funciona em': 'Runs on',
  'celulares Android': 'Android phones',
  '<span>▶︎</span>Em breve na Google Play': '<span>▶︎</span>Coming soon on Google Play',
  '<i>♡</i>Painel com a Isuki': '<i>♡</i>Dash with Isuki',
  '<i>∿</i>Gráficos em tempo real': '<i>∿</i>Real-time charts',
  '<i>⚠︎</i>Luz da injeção explicada': '<i>⚠︎</i>Check engine light explained',
  '<i>ϟ</i>0 a 100 e 1/4 de milha': '<i>ϟ</i>0 to 100 and quarter mile',
  '<i>⊘</i>Frenagem': '<i>⊘</i>Braking',
  '<i>◉</i>Velocímetro conferido pelo GPS': '<i>◉</i>GPS-checked speedometer',
  '<i>⚙︎</i>Indicador de marcha': '<i>⚙︎</i>Gear indicator',
  '<i>▤</i>Consumo e tanque': '<i>▤</i>Fuel economy and tank',
  '<i>✦</i>Alertas e hora de trocar a marcha': '<i>✦</i>Alerts and shift light',
  '<i>↝</i>Histórico dos passeios': '<i>↝</i>Drive history',

  // ---------- em breve ----------
  '// rede hondaisuki': '// hondaisuki network',
  'Em breve: rankings': 'Coming soon: rankings',
  'Vincule a sua Hondaisuki a uma conta, monte a garagem e compare o 0 a 100 com quem tem o mesmo carro.':
    'Link your Hondaisuki to an account, build your garage and compare 0 to 100 times with people who drive the same car.',

  // ---------- ligar no carro ----------
  '05 // no carro': '05 // in the car',
  'Como ligar no carro': 'How to hook it up',
  'Feita para Hondas OBD1, da época de 92 a 2000. Sem cortar o painel: ela usa os conectores que o carro já tem.':
    'Made for OBD1 Hondas, from around 1992 to 2000. No cutting the dash: she uses the connectors the car already has.',
  'Tire o relógio original': 'Remove the stock clock',
  'A Hondaisuki entra no lugar dele e pega a energia do mesmo conector.': 'The Hondaisuki goes in its place and takes power from the same connector.',
  'Conecte na porta OBD1': 'Plug into the OBD1 port',
  'É a porta de diagnóstico da central da injeção, atrás do tapete do lado do passageiro. Dá para ligar pelo fio K-line direto ou por um adaptador Bluetooth encaixado nela.':
    'It’s the diagnostic port on the engine computer, behind the passenger-side carpet. Connect with a direct K-line wire or a Bluetooth adapter plugged into it.',
  'Vire a chave': 'Turn the key',
  'Ela acorda sozinha e já começa a mostrar o que o carro está fazendo. Desligou o carro, ela dorme.':
    'She wakes up on her own and starts showing what the car is doing. Turn the car off and she goes to sleep.',
  'ligação // resumo': 'hookup // summary',
  'Energia': 'Power',
  'conector do relógio original': 'stock clock connector',
  'Dados': 'Data',
  'porta OBD1 da injeção': 'engine computer OBD1 port',
  'Cabo': 'Link',
  'K-line direto ou adaptador Bluetooth': 'direct K-line or Bluetooth adapter',
  'Chave': 'Key',
  'liga e desliga junto com o carro': 'turns on and off with the car',

  // ---------- arte / criação ----------
  'Arte': 'Art',
  '06 // criação': '06 // creation',
  'Como ela nasceu': 'How she was born',
  'Antes de virar pixel, a Isuki foi desenhada à mão. Do primeiro rabisco até a arte final, com a próxima personagem ao lado dela.':
    'Before she became pixels, Isuki was drawn by hand. From the first sketch to the final art, with the next character by her side.',
  'time-lapse // do rabisco à cor': 'time-lapse // from sketch to color',
  'Vídeo acelerado do desenho da Isuki e da Ph4nt0m.Bin, do rascunho à arte colorida':
    'Sped-up video of Isuki and Ph4nt0m.Bin being drawn, from rough sketch to colored art',
  '30 segundos de desenho acelerado': '30 seconds of sped-up drawing',
  'arte final // conceito': 'final art // concept',
  'A Isuki, de cabelo vermelho e jaqueta de couro, ao lado da Ph4nt0m.Bin, de cabelo branco e vestido gótico':
    'Isuki, with red hair and a leather jacket, next to Ph4nt0m.Bin, with white hair and a gothic dress',
  'Clique para ver em tamanho grande': 'Click to see it full size',
  'Rosto da Isuki no desenho original': 'Isuki’s face in the original drawing',
  'A mesma Isuki em pixel art, no display': 'The same Isuki in pixel art, on the display',
  'no painel': 'on the dash',
  'Cabelo vermelho preso em dois coques com presilhas de caveira, olheiras, coleira de spikes e jaqueta de couro. A versão em pixel do display foi gerada a partir deste conceito.':
    'Red hair in two buns with skull clips, dark eye bags, a spiked choker and a leather jacket. Her pixel version on the display was generated from this concept.',
  'Rosto da Ph4nt0m.Bin no desenho original': 'Ph4nt0m.Bin’s face in the original drawing',
  'pixel art em breve': 'pixel art coming soon',
  'em desenvolvimento': 'in development',
  'Cabelo branco até a cintura, laço preto, vestido listrado e coturno de plataforma. É a próxima personagem do painel.':
    'Waist-length white hair, a black bow, a striped dress and platform boots. She’s the dash’s next character.',
  '✝ Arte conceitual desenhada à mão por <b>Steam Monarch</b> \u2620\uFE0E': '✝ Concept art hand-drawn by <b>Steam Monarch</b> \u2620\uFE0E',

  // ---------- rodapé ----------
  'Rodapé': 'Footer',
  '© 2026 Hondaisuki Project · código aberto · feito por entusiastas. Use por sua conta e risco.':
    '© 2026 Hondaisuki Project · open source · made by enthusiasts. Use at your own risk.',
};

const IDIOMA = (() => {
  const norm = (s) => s.replace(/\s+/g, ' ').trim();
  const temTexto = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && /\S/.test(n.data));
  const ATRIBUTOS = ['alt', 'aria-label', 'data-rotulo', 'content'];
  const original = new Map();        // elemento -> innerHTML em português
  const originalAttr = new Map();    // elemento -> { atributo: valor em português }
  let atual = 'pt';

  // "Unidades" de texto: o elemento mais de fora que tem texto próprio (um <p> com <b> dentro
  // é traduzido inteiro; num <li><b>..</b><span>..</span></li> vão o <b> e o <span>).
  function unidades() {
    const lista = [];
    for (const el of document.querySelectorAll('title, body *')) {
      if (/^(SCRIPT|STYLE|CANVAS)$/.test(el.tagName) || lista.some((u) => u.contains(el))) continue;
      if (temTexto(el)) lista.push(el);
    }
    return lista;
  }

  function aplicar(lang) {
    if (lang === atual) return;
    if (lang === 'en') {
      for (const el of unidades()) {
        const t = EN[norm(el.innerHTML)];
        if (t != null) { original.set(el, el.innerHTML); el.innerHTML = t; }
      }
      for (const el of document.querySelectorAll(ATRIBUTOS.map((a) => `[${a}]`).join())) {
        for (const a of ATRIBUTOS) {
          const t = el.hasAttribute(a) && EN[norm(el.getAttribute(a))];
          if (t) { (originalAttr.get(el) || originalAttr.set(el, {}).get(el))[a] = el.getAttribute(a); el.setAttribute(a, t); }
        }
      }
    } else {
      for (const [el, h] of original) el.innerHTML = h;
      for (const [el, at] of originalAttr) for (const a in at) el.setAttribute(a, at[a]);
      original.clear(); originalAttr.clear();
    }
    atual = lang;
    document.documentElement.lang = lang === 'en' ? 'en' : 'pt-BR';
    const b = document.getElementById('idioma');
    b.textContent = lang === 'en' ? 'PT' : 'EN';
    b.lang = lang === 'en' ? 'pt-BR' : 'en';
    b.setAttribute('aria-label', lang === 'en' ? 'Ver o site em português' : 'View the site in English');
    dispatchEvent(new Event('idioma'));
  }

  const t = (pt) => (atual === 'en' && EN[pt]) || pt;
  const faltando = () => unidades().map((el) => norm(el.innerHTML))
    .filter((k) => /[a-zà-ú]{3}/i.test(k) && !(k in EN) && !Object.values(EN).includes(k));

  document.getElementById('idioma').addEventListener('click', () => {
    const novo = atual === 'en' ? 'pt' : 'en';
    try { localStorage.setItem('idioma', novo); } catch {}
    aplicar(novo);
  });

  let inicial = new URLSearchParams(location.search).get('lang');
  if (!inicial) try { inicial = localStorage.getItem('idioma'); } catch {}
  aplicar(inicial === 'en' ? 'en' : 'pt');

  return { t, aplicar, faltando, get atual() { return atual; } };
})();
