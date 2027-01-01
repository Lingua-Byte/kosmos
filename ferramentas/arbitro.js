// =====================================================================
// ÁRBITRO DO KOSMOS: as regras do site, rodadas no Node, sem navegador.
// ---------------------------------------------------------------------
// Uso:  node ferramentas/arbitro.js             (regrava os dois arquivos abaixo)
//       node ferramentas/arbitro.js --conferir  (só confere; sai com código 1 se algum estiver velho)
//
// 1) O livro de regras, site/dados/regras.json: carrega os arquivos de código do site como o navegador carrega
//    (data.js, prontos.js, cidade-x.js, missoes/origens-x.js, vozes.js e lingua.js, na ordem do index.html) e
//    escreve os números e as listas deles, sem mexer, num arquivo só. Ninguém edita esse arquivo à mão, e o site
//    não o lê: ele é para o KOSMOS 3D (Godot), que tem a própria cópia da lógica.
// 2) Os casos, ferramentas/casos-do-arbitro.json: roda as regras do próprio site (regras.js, dados.js, vida.js,
//    missoes-dados.js, missao-regras.js…) e anota as respostas: a chance de um teste, o que um efeito faz na
//    ficha, o relógio depois das viagens e rotas inteiras do Prólogo com dados fixos. O teste --regras do Godot
//    dá as mesmas respostas, caso por caso; se uma regra mudar no site, ele falha até o 3D acompanhar.
// O testar.js falha se algum dos dois arquivos estiver velho (diferente do que o código de agora escreve).
// =====================================================================

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const RAIZ = path.join(__dirname, "..");
const SITE = path.join(RAIZ, "site");
const ARQ_REGRAS = path.join(SITE, "dados", "regras.json");
const ARQ_CASOS = path.join(__dirname, "casos-do-arbitro.json");

// ---------- Um navegador de mentira ----------
// Tem o que o código do site usa ao carregar e ao jogar: página (elementos que guardam o que se escreve neles e
// os ouvintes de eventos, sem desenhar nada), localStorage, fetch (lê os arquivos de site/) e relógios (os de
// 0 ms rodam quando o árbitro pede; os outros são de tela e não rodam).
function navegador() {
  const armazenamento = () => {
    const d = new Map();
    return {
      getItem: (k) => (d.has(String(k)) ? d.get(String(k)) : null),
      setItem: (k, v) => void d.set(String(k), String(v)),
      removeItem: (k) => void d.delete(String(k)),
      clear: () => d.clear(),
      key: (i) => [...d.keys()][i] ?? null,
      get length() {
        return d.size;
      },
    };
  };

  function elemento(nome = "") {
    const ouvintes = {};
    const classes = new Set();
    const atributos = {};
    const el = {
      nome, id: String(nome).replace(/^#/, ""), tagName: "DIV", innerHTML: "", textContent: "", innerText: "", value: "", title: "",
      style: {}, dataset: {}, open: false, disabled: false, hidden: false, checked: false, src: "",
      scrollTop: 0, scrollHeight: 0, clientHeight: 0, clientWidth: 0, offsetWidth: 0, offsetHeight: 0,
      children: [], childNodes: [], parentNode: null, parentElement: null, firstChild: null, lastChild: null,
      classList: {
        add: (...c) => c.forEach((x) => classes.add(x)),
        remove: (...c) => c.forEach((x) => classes.delete(x)),
        contains: (c) => classes.has(c),
        toggle: (c, f) => {
          const sim = f === undefined ? !classes.has(c) : !!f;
          if (sim) classes.add(c);
          else classes.delete(c);
          return sim;
        },
      },
      addEventListener: (tipo, fn) => (ouvintes[tipo] = ouvintes[tipo] || []).push(fn),
      removeEventListener: (tipo, fn) => (ouvintes[tipo] = (ouvintes[tipo] || []).filter((x) => x !== fn)),
      dispatchEvent: (ev) => (disparar(ev.type, ev), true),
      setAttribute: (k, v) => (atributos[k] = String(v)),
      getAttribute: (k) => atributos[k] ?? null,
      hasAttribute: (k) => k in atributos,
      removeAttribute: (k) => delete atributos[k],
      querySelector: () => null,
      querySelectorAll: () => [],
      getElementsByTagName: () => [],
      getElementsByClassName: () => [],
      closest: () => null,
      contains: () => false,
      matches: () => false,
      appendChild: (c) => c, removeChild: (c) => c, insertBefore: (c) => c, replaceChildren() {},
      append() {}, prepend() {}, remove() {}, replaceWith() {}, insertAdjacentHTML() {}, insertAdjacentElement() {},
      focus() {}, blur() {}, click() {}, scrollTo() {}, scrollBy() {}, scrollIntoView() {},
      getBoundingClientRect: () => ({ x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }),
      showModal() {
        el.open = true;
      },
      show() {
        el.open = true;
      },
      close() {
        if (!el.open) return;
        el.open = false;
        disparar("close", {});
      },
      play: () => Promise.resolve(), pause() {}, load() {}, getContext: () => null,
      animate: () => ({ finished: Promise.resolve(), cancel() {}, onfinish: null }),
    };
    function disparar(tipo, ev) {
      for (const fn of (ouvintes[tipo] || []).slice()) fn({ type: tipo, target: el, currentTarget: el, preventDefault() {}, stopPropagation() {}, ...ev });
    }
    el.disparar = disparar;
    return el;
  }

  // a página: o mesmo elemento para o mesmo seletor (assim os ouvintes que o código põe ficam ao alcance)
  const pagina = new Map();
  const daPagina = (sel) => {
    if (!pagina.has(sel)) pagina.set(sel, elemento(sel));
    return pagina.get(sel);
  };
  const documento = Object.assign(elemento("document"), {
    readyState: "complete", visibilityState: "visible", hidden: false, title: "KOSMOS", cookie: "",
    fonts: { ready: Promise.resolve(), load: () => Promise.resolve([]) },
    getElementById: (id) => daPagina("#" + id),
    querySelector: (sel) => daPagina(sel),
    querySelectorAll: () => [],
    createElement: (tag) => Object.assign(elemento(tag), { tagName: String(tag).toUpperCase() }),
    createElementNS: (ns, tag) => elemento(tag),
    createTextNode: (t) => ({ textContent: t }),
    createDocumentFragment: () => elemento("fragmento"),
  });
  documento.body = elemento("body");
  documento.head = elemento("head");
  documento.documentElement = elemento("html");

  // relógios: os de 0 ms ficam na fila até o árbitro esvaziá-la (como o navegador faria logo depois)
  const fila = [];
  let proximoId = 1;
  let ignorados = 0;
  const relogios = {
    agendar(fn, ms) {
      const id = proximoId++;
      if (typeof fn === "function" && !(ms > 0)) fila.push({ id, fn });
      else ignorados++; // espera de tela (animação, som, aviso que some): não muda regra nenhuma
      return id;
    },
    cancelar(id) {
      const i = fila.findIndex((x) => x.id === id);
      if (i >= 0) fila.splice(i, 1);
    },
    esvaziar() {
      let n = 0;
      while (fila.length) {
        if (++n > 10000) throw new Error("relógios sem fim");
        fila.shift().fn();
      }
    },
    get ignorados() {
      return ignorados;
    },
  };

  function buscar(url) {
    const rel = decodeURIComponent(String(url).split("?")[0].split("#")[0]).replace(/^\.?\//, "");
    const arq = path.join(SITE, rel);
    const existe = arq.startsWith(SITE) && fs.existsSync(arq) && fs.statSync(arq).isFile();
    const texto = existe ? fs.readFileSync(arq, "utf8") : "";
    return Promise.resolve({
      ok: existe, status: existe ? 200 : 404, url: String(url),
      text: async () => texto,
      json: async () => JSON.parse(texto),
    });
  }

  const classe = () => class {
    constructor() {}
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  const janela = {
    document: documento, localStorage: armazenamento(), sessionStorage: armazenamento(),
    navigator: { userAgent: "arbitro (node)", language: "pt-BR", languages: ["pt-BR"], onLine: true, maxTouchPoints: 0, vibrate: () => true },
    location: { href: "http://localhost/index.html", origin: "http://localhost", protocol: "http:", host: "localhost", hostname: "localhost", pathname: "/index.html", search: "", hash: "", reload() {}, replace() {}, assign() {} },
    history: { pushState() {}, replaceState() {}, back() {} },
    screen: { width: 1280, height: 800 },
    innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1,
    // pede menos movimento: a rolagem de dados não anima (e não rola dados de enfeite)
    matchMedia: (q) => ({ matches: /reduce/.test(q), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
    addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true,
    alert() {}, confirm: () => true, prompt: () => null,
    scrollTo() {}, getComputedStyle: () => ({ getPropertyValue: () => "" }),
    setTimeout: (fn, ms) => relogios.agendar(fn, ms), clearTimeout: (id) => relogios.cancelar(id),
    setInterval: () => 0, clearInterval() {},
    requestAnimationFrame: () => 0, cancelAnimationFrame() {}, requestIdleCallback: () => 0,
    fetch: buscar,
    ResizeObserver: classe(), IntersectionObserver: classe(), MutationObserver: classe(),
    Image: class { set src(v) {} },
    Audio: class {
      play() {
        return Promise.resolve();
      }
      pause() {}
    },
    console, URL, URLSearchParams, TextEncoder, TextDecoder, structuredClone, queueMicrotask,
  };
  const ctx = vm.createContext(janela);
  vm.runInContext("var window = globalThis; var self = globalThis;", ctx);
  return { ctx, documento, daPagina, elemento, relogios, janela };
}

// Carrega os arquivos de site/js na ordem em que o index.html os carrega (os de fora do index vão no fim)
function ordemDoIndex() {
  const html = fs.readFileSync(path.join(SITE, "index.html"), "utf8");
  return [...html.matchAll(/<script\s+src="js\/([^"?]+)/g)].map((m) => m[1]);
}

function carregar(arquivos, opcoes = {}) {
  const web = navegador();
  const ordem = ordemDoIndex();
  const lista = [...arquivos].sort((a, b) => (ordem.indexOf(a) + 1 || 999) - (ordem.indexOf(b) + 1 || 999));
  // dados: os rolados pelo jogo (rolarParada) saem da lista fixa da rota; o resto do acaso é uma semente fixa
  const M = vm.runInContext("Math", web.ctx);
  let semente = 20261231;
  web.dados = { lista: null, i: 0, rolados: [] };
  M.random = () => {
    if (web.dados.lista && /rolarParada/.test(new Error().stack)) {
      const v = web.dados.lista[web.dados.i++ % web.dados.lista.length];
      web.dados.rolados.push(v);
      return (v - 0.5) / 6;
    }
    semente = (semente * 1103515245 + 12345) % 2147483648;
    return semente / 2147483648;
  };
  for (const a of lista) {
    const codigo = fs.readFileSync(path.join(SITE, "js", a), "utf8");
    vm.runInContext(codigo, web.ctx, { filename: "js/" + a });
  }
  if (opcoes.depois) vm.runInContext(opcoes.depois, web.ctx, { filename: "arbitro" });
  web.valor = (expr) => vm.runInContext(expr, web.ctx);
  return web;
}

// ---------- 1) O livro de regras ----------
// Os arquivos que o plano nomeia. Cada um entra com as constantes em MAIÚSCULAS dele (os números e as listas),
// do jeito que ficam depois de o site carregar. Os outros arquivos carregam só porque estes precisam deles.
const FONTES_REGRAS = ["data.js", "prontos.js", "cidade-x.js", "missoes/origens-x.js", "vozes.js", "lingua.js"];
const PRECISAM = ["yudur.js", "regras.js", "vida.js", "missoes/prologo-x.js"];

// função → { "$funcao": código }; Set → lista; Map → objeto; RegExp → { "$regex": texto }
function paraJSON(_, v) {
  if (typeof v === "function") return { $funcao: String(v) };
  const tipo = Object.prototype.toString.call(v);
  if (tipo === "[object Set]") return [...v];
  if (tipo === "[object Map]") return Object.fromEntries(v);
  if (tipo === "[object RegExp]") return { $regex: String(v) };
  return v;
}

function gerarRegras() {
  const web = carregar([...FONTES_REGRAS, ...PRECISAM]);
  const livro = {
    _sobre: "Gerado por ferramentas/arbitro.js a partir do código do site. Não edite à mão: mude o código e rode node ferramentas/arbitro.js.",
  };
  for (const a of FONTES_REGRAS) {
    const codigo = fs.readFileSync(path.join(SITE, "js", a), "utf8");
    const nomes = [...codigo.matchAll(/^(?:const|let|var)\s+([A-Z][A-Z0-9_]*)\s*=/gm)].map((m) => m[1]);
    const doArquivo = {};
    for (const n of nomes) {
      const v = web.valor(n);
      if (typeof v !== "function") doArquivo[n] = v; // funções soltas (K, paraRunas…) são código, não dado
    }
    livro[a] = doArquivo;
  }
  // o que fica guardado dentro dos módulos: os perfis de balbucio (vozes.js) e as palavras do Código Urbano
  const vozes = fs.readFileSync(path.join(SITE, "js", "vozes.js"), "utf8");
  const ini = vozes.indexOf("const PERFIS = {");
  if (ini < 0) throw new Error("vozes.js: não achei const PERFIS = {");
  livro["vozes.js"].PERFIS = vm.runInContext("(" + vozes.slice(ini + "const PERFIS = ".length, vozes.indexOf("};", ini) + 1) + ")", web.ctx);
  livro["lingua.js"].elementos = { x: web.valor('Lingua.elementos("x")'), z: web.valor('Lingua.elementos("z")') };
  return JSON.stringify(livro, paraJSON, 1) + "\n";
}

// ---------- 2) O árbitro: as regras do site respondendo perguntas ----------
// O que o jogo carrega para jogar uma missão (na ordem do index.html). A tela (cenas.js, palco, som) fica de fora:
// o árbitro faz o papel do jogador e chama as mesmas regras que a tela chama.
const ARQUIVOS_JOGO = [
  "data.js", "yudur.js", "lingua.js", "regras.js", "vida.js", "app.js", "prontos.js", "dados.js", "colecao.js",
  "missoes/prologo-x.js", "missoes/origens-x.js", "cidade-x.js", "missoes-dados.js", "missao-regras.js",
];
// a ficha que abre sozinha ao criar um personagem, e os avisos, são só tela
const SEM_TELA = "abrirFicha = function () {}; avisar = function () {};";

async function abrirJogo() {
  const web = carregar(ARQUIVOS_JOGO, { depois: SEM_TELA });
  await web.valor("MissoesDados.pronto");
  await new Promise((ok) => setImmediate(ok)); // o resto do que carrega sozinho (a Coleção, os barks)
  web.relogios.esvaziar();
  web.R = web.valor("MissaoRegras");
  web.J = web.valor("JSON");
  web.LS = web.janela.localStorage;
  return web;
}

// um botão de mentira, com os data-* do botão de verdade (o código olha t.dataset e t.hasAttribute)
function botao(atributos) {
  const dataset = {};
  for (const [k, v] of Object.entries(atributos)) if (k.startsWith("data-")) dataset[k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = v;
  const b = { dataset, disabled: false, hasAttribute: (k) => k in atributos, getAttribute: (k) => atributos[k] ?? null, remove() {} };
  b.closest = (s) => (s === "button" ? b : null);
  return b;
}
const clicar = (web, sel, atributos) => web.daPagina(sel).disparar("click", { target: botao(atributos) });

// Cria um personagem pronto pela própria tela dos prontos (prontos.js): escolher o card e "Jogar com…"
function criarPronto(web, id) {
  clicar(web, "#prontos", { "data-pronto": id });
  clicar(web, "#prontos", { "data-pronto-usar": "" });
  const p = web.valor(`Armazem.todos().find((p) => p.pronto === ${JSON.stringify(id)})`);
  if (!p) throw new Error(`o personagem pronto "${id}" não foi criado`);
  return p;
}

// Rola um teste pela própria janela de dados (dados.js): "Rolar" e depois fechar, que entrega o resultado
function rolarDados(web, tipo, p, eixo, opcoes) {
  let fim = null;
  const o = { ...opcoes, aoTerminar: (r) => (fim = r) };
  if (tipo === "convergencia") web.valor("Dados").abrirConvergencia(p, eixo, o);
  else web.valor("Dados").abrirTeste(p, eixo, null, o);
  clicar(web, "#dados-corpo", { "data-rolar-agora": "" });
  web.relogios.esvaziar();
  web.daPagina("#dialogo-dados").close();
  web.relogios.esvaziar();
  if (!fim) throw new Error("o teste de dados não terminou");
  return fim;
}

// A partida guardada como o site guarda (cenas.js: kosmos.campanhas e kosmos.campanhaAtual)
function guardarPartida(web, camp) {
  const todas = web.J.parse(web.LS.getItem("kosmos.campanhas") || "{}");
  todas[camp.id] = camp;
  web.LS.setItem("kosmos.campanhas", web.J.stringify(todas));
  web.LS.setItem("kosmos.campanhaAtual", camp.id);
}
const lerPartida = (web) => web.J.parse(web.LS.getItem("kosmos.campanhas"))[web.LS.getItem("kosmos.campanhaAtual")];

// Joga uma partida como a tela de cenas.js joga: cada função abaixo faz o que o clique correspondente faz lá,
// na mesma ordem (carregar → regras → fichaMudou → salvar), e anota o que aconteceu.
function partida(web, missaoId, personagens) {
  const R = web.R;
  const fichaMudou = web.valor("fichaMudou");
  let camp = R.novaPartida(missaoId, personagens);
  const salvar = () => guardarPartida(web, camp);
  const carregarP = () => (camp = lerPartida(web));
  salvar();
  const m = () => R.missao(camp);
  const registro = [];

  function entrarCena(id) {
    const cena = m().cenas[id];
    R.entrarCena(camp, id);
    // o árbitro joga sem som: a cena com música pergunta se liga o som (cenas.js: Musica.ativa() é falso)
    if (cena.musica && !camp.flags.radioFoiTocado) camp.flags.pedirSom = true;
    const fim = R.fimDaMissao(camp, cena);
    if (fim) {
      for (const { p, avisos } of fim) fichaMudou(p, avisos);
      R.concluirMissao(camp, cena);
    }
    salvar();
  }
  function irDestino(destino) {
    carregarP();
    const c = R.seguir(camp, destino);
    if (c) return entrarCena(c);
    salvar();
  }
  function resolver(op, res, doLugar, dado) {
    carregarP();
    const r = R.aplicarResultado(camp, op, res, doLugar);
    fichaMudou(r.p);
    const ir = R.proximoDestino(camp, op, r.res, doLugar);
    salvar();
    const nota = { campo: r.campo, linhas: [...r.linhas], ir };
    if (dado) Object.assign(nota, { dados: [...dado.dados], passou: dado.passou });
    // "Continuar": a Convergência que o efeito pede (de quem agiu) e, depois, o destino
    if (r.efeitos.convergencia) {
      const alvo = R.grupo(camp).find((x) => x.id === r.p.id);
      const c = rolarDados(web, "convergencia", alvo, m().eixo, { intensidade: r.efeitos.convergencia, podeAjudar: R.grupo(camp).length > 1 });
      nota.convergencia = { dados: [...c.dados], passou: c.passou };
    }
    irDestino(ir);
    return nota;
  }
  function executar(op, doLugar) {
    const p = R.ativo(camp);
    const motivo = R.bloqueio(camp, op, p);
    if (motivo) throw new Error(`a escolha "${op.id || op.texto}" está travada: ${motivo}`);
    const eixo = m().eixo;
    const g = R.grupo(camp);
    if (op.convergencia || op.situacao) {
      const tipo = op.convergencia ? "convergencia" : "teste";
      const r = rolarDados(web, tipo, p, eixo, op.convergencia ? { intensidade: op.convergencia, podeAjudar: g.length > 1 } : { situacao: op.situacao, podeAjudar: g.length > 1 });
      return resolver(op, r.passou ? op.sucesso : op.falha, doLugar, r);
    }
    return resolver(op, typeof op.resultado === "function" ? op.resultado(R.contexto(camp)) : op.resultado, doLugar, null);
  }

  // Um passo da rota: { cena: "texto da escolha" }, { acao: "id" }, { ir: "lugar" }, { chamado: true } ou
  // { semSom: true }. Devolve o que a tela mostraria (o botão e o rótulo) e o que mudou.
  function passo(ps) {
    const antes = { lugar: camp.lugar, cena: camp.cena, relogio: camp.relogio };
    const p = R.ativo(camp);
    let nota = {};
    let clique;
    if (ps.cena !== undefined) {
      if (!camp.cena) throw new Error(`não há cena agora (lugar ${camp.lugar})`);
      if (camp.flags.pedirSom) throw new Error(`a cena ${camp.cena} pergunta do som antes`);
      const lista = R.opcoesDaCena(camp, m().cenas[camp.cena]);
      const op = lista.find((o) => o.texto === ps.cena && R.aparece(o, p));
      if (!op) throw new Error(`a cena ${camp.cena} não tem a escolha "${ps.cena}" (tem: ${lista.map((o) => o.texto).join(" | ")})`);
      clique = { botao: "opcao", indice: lista.indexOf(op), lugar: 0, rotulo: web.valor("MissoesDados").textoOpcao(op, R.contexto(camp)) };
      nota = executar(op, false);
    } else if (ps.acao !== undefined) {
      if (camp.cena) throw new Error(`está na cena ${camp.cena}, não num lugar`);
      const lista = R.acoesDoLugar(camp);
      const op = lista.find((o) => o.id === ps.acao && R.aparece(o, p));
      if (!op) throw new Error(`o lugar ${camp.lugar} não tem a ação "${ps.acao}" agora (tem: ${lista.map((o) => o.id).join(" ")})`);
      clique = { botao: "opcao", indice: lista.indexOf(op), lugar: 1, rotulo: web.valor("MissoesDados").textoOpcao(op, R.contexto(camp)), tempo: R.tempoDe(op) };
      nota = executar(op, true);
    } else if (ps.ir !== undefined) {
      if (camp.cena) throw new Error(`está na cena ${camp.cena}: o mapa fica fechado`);
      if (ps.ir === camp.lugar || !R.lugaresVisiveis(camp).some(([id]) => id === ps.ir)) throw new Error(`não dá para ir a "${ps.ir}" agora`);
      clique = { botao: "ir", lugar: ps.ir, custo: R.custoViagem(camp, ps.ir) };
      nota = { linhas: R.viajar(camp, ps.ir) };
      salvar();
      if (R.relogioCheio(camp)) entrarCena("chamado"); // a noite acabou no caminho
    } else if (ps.chamado) {
      if (camp.cena || !R.marco(camp)) throw new Error("ainda não dá para seguir a multidão");
      clique = { botao: "chamado" };
      entrarCena("chamado");
    } else if (ps.semSom) {
      if (!camp.flags.pedirSom) throw new Error("a cena não está perguntando do som");
      clique = { botao: "sem-som" };
      // cenas.js, "Seguir sem som"
      camp.flags.pedirSom = false;
      camp.flags.radioFoiTocado = true;
      camp.flags.radioTocando = false;
      salvar();
    } else throw new Error("passo desconhecido: " + JSON.stringify(ps));
    const f = R.ativo(camp);
    const depois = { lugar: camp.lugar, cena: camp.cena, relogio: camp.relogio, pistas: camp.pistas.length, ressonancia: f.ressonancia, dissonancia: f.dissonancia, exposicao: f.exposicao[m().eixo], condicoes: [...(f.condicoes || [])] };
    registro.push({ ...ps, clique, antes, ...nota, depois });
  }
  return { passo, registro, get camp() { return camp; }, entrarCena };
}

// O que não se repete de uma vez para outra (ids, horas) sai; o resto fica igual, em qualquer computador
function limparFicha(p, nomes) {
  const f = JSON.parse(JSON.stringify(p));
  f.id = nomes[f.id] || f.id;
  delete f.criadoEm;
  for (const r of f.rolagens || []) delete r.quando;
  return f;
}
function limparPartida(c, nomes) {
  const x = JSON.parse(JSON.stringify(c));
  delete x.id;
  x.personagens = x.personagens.map((id) => nomes[id] || id);
  return x;
}

// As rotas do Prólogo, com dados fixos (a lista se repete; 5 ou 6 é sucesso, 1 é sinal). Uma junta as 5 pistas e
// segue a multidão; outra deixa o relógio encher; a terceira passa pelos eventos da noite (apagão, multidões,
// Riscadores) de carro.
const ROTAS = [
  { id: "cinco-pistas", pronto: "eli-navarro", dados: [6, 5, 1, 6, 4, 5], passos: [
    { cena: "Seguir com a noite" }, { acao: "eli-email" }, { acao: "dados-sensor" }, { acao: "vidro" },
    { ir: "universidade" }, { acao: "quadro" }, { ir: "casa" }, { acao: "tv" }, { acao: "geladeira" },
    { chamado: true }, { cena: "Seguir a multidão a pé" }, { cena: "Seguir em frente" },
    { cena: "Passar devagar, sem tocar em ninguém" }, { semSom: true }, { cena: "Ouvir" },
    { cena: "Fugir" }, { cena: "Fugir" },
  ] },
  { id: "relogio-cheio", pronto: "frank-brennan", dados: [2, 1, 4, 3, 1, 5], passos: [
    { cena: "Seguir com a noite" }, { acao: "frank-livro" }, { acao: "ultimo-chamado" }, { ir: "casa" },
    { acao: "janela" }, { acao: "descansar" }, { acao: "cozinhar" }, { ir: "hospital" }, { acao: "enfermeira" },
    { acao: "espera" }, { acao: "espera" }, { ir: "delegacia" }, { ir: "casa" }, { acao: "descansar" },
    { cena: "Seguir a multidão a pé" }, { cena: "Seguir em frente" }, { cena: "Abrir caminho à força" },
    { semSom: true }, { cena: "Tapar os ouvidos e resistir" }, { cena: "Lutar para abrir espaço" }, { cena: "Lutar para abrir espaço" },
  ] },
  { id: "eventos-da-noite", pronto: "ray-okafor", dados: [5, 2, 6, 1, 3, 4, 6], passos: [
    { cena: "Seguir com a noite" }, { acao: "passante" }, { acao: "ray-banco" }, { ir: "hospital" }, { acao: "enfermeira" },
    { acao: "espera" }, { acao: "espera" }, { ir: "viaduto" }, { acao: "muro" }, { acao: "riscador-acalmar" },
    { ir: "atlantico" }, { acao: "osvaldo" }, { acao: "bico" }, { ir: "casa" }, { acao: "descansar" },
    { acao: "sofa" }, { acao: "socorrer" }, { acao: "tv" }, { acao: "janela" }, { acao: "cozinhar" },
    { cena: "Ir de carro até onde der" }, { cena: "Seguir em frente" }, { cena: "Passar devagar, sem tocar em ninguém" },
    { semSom: true }, { cena: "Ouvir" }, { cena: "Acalmar quem está mais perto" }, { cena: "Parar de resistir" },
  ] },
];

// A Mesa (cenas.js, abrirMesa → migrarConcluidas): ao abrir com o personagem escolhido, as missões que ele já
// terminou em partidas antigas entram na ficha, uma vez só
function abrirMesa(web, pid) {
  const p = web.valor("Armazem").todos().find((x) => x.id === pid);
  if (p.concluidasMigradas) return;
  const todas = web.J.parse(web.LS.getItem("kosmos.campanhas") || "{}");
  const feitas = Object.values(todas).filter((c) => c.fim && c.personagens.includes(p.id)).map((c) => c.missao);
  p.concluidas = [...new Set([...(p.concluidas || []), ...feitas])];
  p.concluidasMigradas = true;
  web.valor("Armazem").salvar(p);
}

async function jogarRota(rota) {
  const web = await abrirJogo();
  const p = criarPronto(web, rota.pronto);
  abrirMesa(web, p.id);
  web.dados.lista = rota.dados;
  const jogo = partida(web, "prologo-x", [p.id]);
  for (const ps of rota.passos) {
    try {
      jogo.passo(ps);
    } catch (e) {
      throw new Error(`rota ${rota.id}, passo ${jogo.registro.length + 1} (${JSON.stringify(ps)}): ${e.message}`);
    }
  }
  const nomes = { [p.id]: "p1" };
  const ficha = web.valor(`Armazem.todos().find((x) => x.id === ${JSON.stringify(p.id)})`);
  return {
    passos: jogo.registro,
    dadosRolados: web.dados.rolados.length,
    fim: { partida: limparPartida(jogo.camp, nomes), ficha: limparFicha(ficha, nomes) },
  };
}

// ---------- 3) Os casos ----------
const copia = (x) => JSON.parse(JSON.stringify(x));
// o que mudou: só as chaves de cima que mudaram, com o valor novo (null = a chave saiu)
function diferenca(antes, depois) {
  const d = {};
  for (const k of new Set([...Object.keys(antes), ...Object.keys(depois)])) {
    if (JSON.stringify(antes[k]) !== JSON.stringify(depois[k])) d[k] = depois[k] === undefined ? null : depois[k];
  }
  return d;
}

// Uma partida nova do Prólogo com uma ficha só, começada como o jogo começa (as habilidades voltam, o lugar inicial
// entra no mapa), e depois o estado pedido. O armazenamento começa limpo a cada caso: um caso não mexe no outro.
function prepararPartida(web, ficha, mudar = {}, estado = {}) {
  web.LS.clear();
  web.valor("Armazem").salvar(web.J.parse(JSON.stringify({ ...ficha, ...mudar })));
  const camp = web.R.novaPartida("prologo-x", [ficha.id]);
  Object.assign(camp, web.J.parse(JSON.stringify(estado)));
  guardarPartida(web, camp);
  return camp;
}
const fichaGuardada = (web, id) => copia(web.valor("Armazem").todos().find((x) => x.id === id));
const umPorPapel = (fichas) => Object.values(fichas).filter((f, i, t) => t.findIndex((g) => g.papel === f.papel) === i).map((f) => f.id);

// A chance de um teste: Dados.chanceDe com a ficha pronta, mais condições ou Ressonância e Dissonância nos limiares
function casosChance(web, fichas) {
  const condicoes = [[], ["fome"], ["cansaco"], ["ferido"], ["abalado"], ["fome", "cansaco"], ["fome", "cansaco", "ferido", "abalado"]].map((c) => ({ condicoes: c }));
  const limiares = [...web.valor("RESSONANCIA_LIMIARES").map((l) => ({ ressonancia: l.em })), ...web.valor("DISSONANCIA_LIMIARES").map((l) => ({ dissonancia: l.em }))];
  const porPapel = umPorPapel(fichas);
  const casos = [];
  for (const [id, base] of Object.entries(fichas))
    for (const mudar of [...condicoes, ...(porPapel.includes(id) ? limiares : [])])
      for (const s of web.valor("SITUACOES")) {
        const c = web.valor("Dados").chanceDe(web.J.parse(JSON.stringify({ ...base, ...mudar })), "x", s.id);
        casos.push({ ficha: id, mudar, situacao: s.id, resposta: { dados: c.n, dificuldade: c.dificuldade, chance: c.chance, rotulo: c.rotulo } });
      }
  return casos;
}

// Como um teste rola: a janela de dados de verdade, com dados fixos (sem gastar habilidade nem pedir ajuda)
function casosTeste(web, fichas) {
  const padroes = [[6], [1], [5, 1, 3], [2, 4]];
  const pedidos = [...["ler", "lutar", "acalmar", "sentir"].map((s) => ({ tipo: "teste", situacao: s })), ...[1, 2, 3].map((n) => ({ tipo: "convergencia", intensidade: n }))];
  const casos = [];
  for (const [id, base] of Object.entries(fichas))
    for (const pedido of pedidos)
      for (const dados of padroes) {
        web.LS.clear();
        const p = web.J.parse(JSON.stringify(base));
        web.dados.lista = dados;
        web.dados.i = 0;
        const r = rolarDados(web, pedido.tipo, p, "x", pedido.tipo === "convergencia" ? { intensidade: pedido.intensidade, podeAjudar: false } : { situacao: pedido.situacao, podeAjudar: false });
        casos.push({ ficha: id, ...pedido, dados, resposta: { rolados: [...r.dados], sucessos: r.sucessos, sinais: r.sinais, passou: r.passou, aplicados: copia(r.aplicados), ficha: diferenca(base, limparFicha(fichaGuardada(web, id), {})) } });
      }
  web.dados.lista = null;
  return casos;
}

// O que uma escolha faz na ficha e na partida (aplicarResultado → fichaMudou → proximoDestino, como na tela)
function umEfeito(web, ficha, caso, op, res) {
  const R = web.R;
  const camp = prepararPartida(web, ficha, caso.mudar, { cena: null, lugar: "trabalho", ...caso.partida });
  const antesF = fichaGuardada(web, ficha.id);
  const antesP = copia(camp);
  const r = R.aplicarResultado(camp, op, res, caso.doLugar);
  web.valor("fichaMudou")(r.p);
  const ir = R.proximoDestino(camp, op, r.res, caso.doLugar);
  guardarPartida(web, camp);
  return {
    campo: r.campo, linhas: [...r.linhas], ir, convergencia: r.efeitos.convergencia || 0, documentos: [...r.documentos],
    ficha: diferenca(antesF, fichaGuardada(web, ficha.id)), partida: diferenca(antesP, copia(camp)),
  };
}

function casosEfeitos(web, fichas) {
  const v = web.valor;
  const doc = Object.keys(JSON.parse(fs.readFileSync(path.join(SITE, "dados", "documentos.json"), "utf8")))[0];
  const elementos = v('Lingua.elementos("x")').slice(0, 3).map((e) => e.id);
  const acao = { id: "acao-teste", tempo: 1 };
  // efeitos um a um, numa escolha de cena (sem relógio) ou numa ação de lugar (com relógio)
  const modelos = [
    ...[30, -25, -1000].map((n) => ({ efeitos: { dinheiro: n } })),
    ...v("PERTENCES").map((x) => ({ efeitos: { pertence: { [x.id]: 2 } } })),
    { mudar: { pertences: { [v("PERTENCES")[0].id]: 1 } }, efeitos: { consumir: v("PERTENCES")[0].id } },
    ...Object.keys(v("CONDICOES")).map((c) => ({ efeitos: { condicao: c } })),
    { mudar: { condicoes: ["fome"] }, efeitos: { condicao: ["cansaco", "ferido"] } },
    { efeitos: { renovarItens: true } },
    ...[3, -5, 50].map((n) => ({ efeitos: { exposicao: n } })),
    ...[1, 5, 40].map((n) => ({ efeitos: { ressonancia: n } })),
    ...[2, 40].map((n) => ({ efeitos: { dissonancia: n } })),
    { mudar: { dissonancia: 3 }, efeitos: { dissonancia: -1 } },
    { mudar: { dissonancia: 3 }, op: { id: "dormir", tempo: 2, comum: true, repetivel: true }, doLugar: true, efeitos: { dissonancia: -1 } },
    ...v("EQUIPAMENTOS").map((e) => ({ efeitos: { item: e.chave } })),
    { efeitos: { aprenderX: elementos } },
    { efeitos: { aprenderY: ["ᛚᛁ"] } },
    { efeitos: { memoria: "Uma lembrança que não é sua." } },
    { efeitos: { memoria: "Uma lembrança que não é sua.", memoriaMin: 5 } },
    { efeitos: { documento: doc } },
    { efeitos: { revela: ["mirante", "porto"] } },
    { efeitos: { atitude: { abe: 2, oswald: -1 } } },
    { efeitos: { flag: ["teste", "outra"] } },
    { partida: { flags: { apagao: true } }, efeitos: { tirarFlag: "apagao" } },
    { efeitos: { marca: "salvou:Teste" } },
    { efeitos: { quest: { id: "q", nome: "Uma linha nova", prazo: "curta" } } },
    { partida: { quests: { q: { id: "q", nome: "Uma linha" } } }, efeitos: { quest: { id: "q", estado: "concluida" } } },
    { partida: { quests: { q: { id: "q", nome: "Uma linha" } } }, efeitos: { quest: { id: "q", estado: "perdida" } } },
    { partida: { quests: { q: { id: "q", nome: "Uma linha" } } }, efeitos: { quest: { id: "q", nota: "Mais uma coisa." } } },
    { partida: { ameaca: 6, cena: "ataque" }, op: { rodada: true }, efeitos: { ameaca: -2 } },
    { partida: { ameaca: 2, rodada: 0, cena: "ataque" }, op: { rodada: true }, efeitos: { ameaca: -3 } },
    { pista: "Uma pista." },
    { ir: "lugar:casa" },
    // ações de lugar: o relógio anda (fome com 30% da noite, cansaço com 60%, eventos), o item pedido gasta 1 uso
    { op: acao, doLugar: true },
    { op: { id: "comum", comum: true }, doLugar: true },
    { op: acao, doLugar: true, partida: { relogio: 3 } },
    { op: acao, doLugar: true, partida: { relogio: 9 } },
    { op: { id: "longa", tempo: 3 }, doLugar: true, partida: { relogio: 14 } },
    { op: { id: "com-luz", req: { item: "luz" } }, doLugar: true },
    { op: { id: "em-grupo", grupo: "g1" }, doLugar: true, efeitos: { convergencia: 2 } },
  ];
  const casos = [];
  for (const [id, f] of Object.entries(fichas))
    for (const mod of modelos) {
      const caso = { ficha: id, mudar: mod.mudar || {}, partida: mod.partida || {}, op: mod.op || { id: "escolha-teste" }, doLugar: !!mod.doLugar };
      const res = { efeitos: mod.efeitos || {}, ...(mod.pista ? { pista: mod.pista } : {}), ...(mod.ir ? { ir: mod.ir } : {}) };
      caso.res = res;
      caso.resposta = umEfeito(web, f, caso, web.J.parse(JSON.stringify(caso.op)), web.J.parse(JSON.stringify(res)));
      casos.push(caso);
    }
  // e cada resultado de verdade do Prólogo (o op vem da missão publicada: site/missoes/prologo-x.json)
  const m = v('MISSOES["prologo-x"]');
  const daMissao = [];
  for (const [cid, c] of Object.entries(m.cenas)) (c.opcoes || []).forEach((op, i) => daMissao.push({ onde: ["cenas", cid, "opcoes", i], op, doLugar: false }));
  for (const [lid, l] of Object.entries(m.lugares)) for (const op of l.acoes) daMissao.push({ onde: ["lugares", lid, "acoes", op.id], op, doLugar: true, lugar: lid });
  for (const op of m.emTodaParte || []) daMissao.push({ onde: ["emTodaParte", op.id], op, doLugar: true });
  for (const id of umPorPapel(fichas))
    for (const d of daMissao)
      for (const campo of ["sucesso", "falha", "resultado"]) {
        if (!d.op[campo] || typeof d.op[campo] === "function") continue;
        const caso = { ficha: id, mudar: {}, partida: d.lugar ? { lugar: d.lugar } : {}, missao: "prologo-x", onde: d.onde, campo, doLugar: d.doLugar };
        caso.resposta = umEfeito(web, fichas[id], caso, d.op, d.op[campo]);
        casos.push(caso);
      }
  return casos;
}

// O relógio depois das viagens: o custo (a pé 1, de carro 0; multidões +1; lugar desconhecido +1), a fome, o
// cansaço e os eventos da noite
function casosRelogio(web, fichas) {
  const R = web.R;
  const roteiros = [
    { relogio: 0, viagens: ["casa", "hospital", "delegacia", "metro", "mercado", "universidade", "atlantico", "farmacia", "casa", "hospital", "casa", "hospital", "casa", "hospital", "casa", "hospital", "casa"] },
    { relogio: 9, viagens: ["farmacia", "casa", "metro", "casa", "metro", "casa", "metro", "casa"] },
  ];
  const casos = [];
  for (const [id, f] of Object.entries(fichas))
    for (const rot of roteiros) {
      const camp = prepararPartida(web, f, {}, { cena: null, lugar: "trabalho", relogio: rot.relogio });
      const viagens = [];
      for (const destino of rot.viagens) {
        if (R.relogioCheio(camp)) break;
        const flags = { ...camp.flags };
        const custo = R.custoViagem(camp, destino);
        const linhas = R.viajar(camp, destino);
        guardarPartida(web, camp);
        const g = fichaGuardada(web, id);
        viagens.push({ destino, custo, relogio: camp.relogio, flagsNovas: Object.keys(camp.flags).filter((k) => !flags[k]), condicoes: g.condicoes || [], linhas: [...linhas], cheio: R.relogioCheio(camp) });
      }
      casos.push({ ficha: id, partida: { relogio: rot.relogio, lugar: "trabalho" }, resposta: viagens });
    }
  return casos;
}

// O que aparece: lugares do mapa (e o custo de ir), ações de cada lugar (tempo, trava, se aparece) e escolhas das cenas
function casosVisivel(web, fichas) {
  const R = web.R;
  const estados = [
    { relogio: 0, flags: {} },
    { relogio: 4, flags: { apagao: true } },
    { relogio: 12, flags: { apagao: true, multidoes: true, riscadores: true, osvaldo: true, helena: true, "ala-vista": true, "ouviu-ouvinte": true } },
  ];
  const casos = [];
  for (const [id, f] of Object.entries(fichas))
    for (const e of estados) {
      const camp = prepararPartida(web, f, {}, { cena: null, lugar: "trabalho", ...e });
      const p = R.ativo(camp);
      const lugares = {};
      for (const [lid] of R.lugaresVisiveis(camp)) lugares[lid] = { custo: R.custoViagem(camp, lid), acoes: R.acoesDoLugar(camp, lid).map((a) => [a.id, R.tempoDe(a), R.bloqueio(camp, a, p), R.aparece(a, p)]) };
      const cenas = {};
      for (const [cid, c] of Object.entries(R.missao(camp).cenas)) cenas[cid] = R.opcoesDaCena(camp, c).map((o) => [(c.opcoes || []).indexOf(o), R.bloqueio(camp, o, p), R.aparece(o, p)]);
      casos.push({ ficha: id, partida: e, resposta: { lugares, cenas } });
    }
  return casos;
}

// um caso por linha (as rotas, por extenso): o arquivo fica menor e a diferença entre duas versões fica legível
function escreverCasos(c) {
  const linhas = Object.entries(c).map(([k, v]) => {
    const chave = JSON.stringify(k);
    if (k === "rotas") return `${chave}: ${JSON.stringify(v, paraJSON, 1)}`;
    if (Array.isArray(v)) return `${chave}: [\n${v.map((x) => "  " + JSON.stringify(x, paraJSON)).join(",\n")}\n ]`;
    if (k === "fichas") return `${chave}: {\n${Object.entries(v).map(([id, f]) => `  ${JSON.stringify(id)}: ${JSON.stringify(f, paraJSON)}`).join(",\n")}\n }`;
    return `${chave}: ${JSON.stringify(v, paraJSON)}`;
  });
  return "{\n " + linhas.join(",\n ") + "\n}\n";
}

async function gerarCasos() {
  const web = await abrirJogo();
  // as 9 fichas prontas, criadas pela tela dos prontos e lidas como o jogo lê (Regras.migrar); o id é o do pronto
  const fichas = {};
  for (const pr of web.valor("PRONTOS")) {
    const p = criarPronto(web, pr.id);
    fichas[pr.id] = limparFicha(web.valor("Regras").migrar(web.J.parse(JSON.stringify(p))), { [p.id]: pr.id });
  }
  const casos = {
    _sobre: "Gerado por ferramentas/arbitro.js: as respostas das regras do próprio site (Node, sem navegador). Não edite à mão. O teste --regras do KOSMOS 3D dá as mesmas respostas.",
    _como: {
      fichas: "as 9 fichas prontas, como o jogo as lê; cada caso parte de uma delas (\"ficha\"), com os campos de \"mudar\" trocados por cima",
      chance: "Dados.chanceDe(ficha, \"x\", situacao) → dados na parada, dificuldade, chance de passar e o rótulo",
      testes: "a janela de dados: teste de situação ou Convergência (intensidade), com os dados fixos (a lista se repete) → o que rolou, o que passou e o que mudou na ficha",
      efeitos: "uma partida nova do Prólogo (o lugar inicial entra no mapa; \"partida\" troca campos por cima) e uma escolha: op + res (ou o op da missão em \"onde\" e o resultado \"campo\"), numa cena ou num lugar (doLugar) → as linhas, o destino (ir), a Convergência pedida e o que mudou na ficha e na partida",
      relogio: "viagens pelo mapa a partir do relógio dado → custo, relógio, flags novas, condições e linhas de cada viagem (para quando a noite enche)",
      visivel: "o que aparece num estado da noite: lugares (custo de ir e ações: [id, tempo, trava, aparece]) e as escolhas de cada cena ([índice, trava, aparece])",
      rotas: "o Prólogo inteiro, pela ordem dos passos, com os dados fixos (a lista se repete) → cada passo (o botão que a tela mostraria, o que mudou) e o fim (partida e ficha)",
    },
    fichas,
    chance: casosChance(web, fichas),
    testes: casosTeste(web, fichas),
    efeitos: casosEfeitos(web, fichas),
    relogio: casosRelogio(web, fichas),
    visivel: casosVisivel(web, fichas),
    rotas: [],
  };
  for (const r of ROTAS) casos.rotas.push({ ...r, resposta: await jogarRota(r) });
  return escreverCasos(casos);
}

// os dois arquivos, conferidos contra o que o código de agora escreve (o fim de linha do Windows não conta)
async function conferir() {
  const igual = (arq, novo) => fs.existsSync(arq) && fs.readFileSync(arq, "utf8").replace(/\r\n/g, "\n") === novo;
  const velhos = [];
  const nome = (arq) => path.relative(RAIZ, arq).split(path.sep).join("/");
  if (!igual(ARQ_REGRAS, gerarRegras())) velhos.push(nome(ARQ_REGRAS));
  if (!igual(ARQ_CASOS, await gerarCasos())) velhos.push(nome(ARQ_CASOS));
  return velhos;
}

module.exports = { carregar, navegador, gerarRegras, gerarCasos, conferir, abrirJogo, criarPronto, rolarDados, partida, jogarRota, limparFicha, limparPartida, ROTAS, ARQ_REGRAS, ARQ_CASOS, ARQUIVOS_JOGO };

if (require.main === module) {
  (async () => {
    if (process.argv.includes("--conferir")) {
      const velhos = await conferir();
      velhos.forEach((a) => console.log(`✗ ${a} está velho: rode node ferramentas/arbitro.js`));
      if (!velhos.length) console.log("✓ regras.json e casos-do-arbitro.json batem com o código do site.");
      process.exit(velhos.length ? 1 : 0);
    }
    const regras = gerarRegras();
    fs.writeFileSync(ARQ_REGRAS, regras);
    const casos = await gerarCasos();
    fs.writeFileSync(ARQ_CASOS, casos);
    const n = JSON.parse(casos);
    const conta = ["chance", "testes", "efeitos", "relogio", "visivel", "rotas"].map((k) => `${n[k].length} ${k}`).join(", ");
    console.log(`regras.json: ${(regras.length / 1024).toFixed(0)} KB · casos-do-arbitro.json: ${(casos.length / 1024).toFixed(0)} KB (${conta})`);
  })().catch((e) => {
    console.error(e.stack || e);
    process.exit(1);
  });
}
