// Joga as rotas do árbitro (ferramentas/casos-do-arbitro.json, "rotas") no site de verdade, num Chromium, com os
// dados fixos da rota. Clica nos mesmos botões que o árbitro diz que a tela mostra e, depois de cada passo, lê a
// partida e a ficha gravadas no navegador (localStorage).
// Serve para mudar o motor sem mudar o jogo: jogue antes, mexa, jogue depois e compare (precisa do Playwright:
// npm i playwright). Foi assim que as regras saíram de cenas.js para missao-regras.js (01/01/2027).
// Uso: node ferramentas/jogar_rotas.js <saida.json>            joga as rotas, grava o que viu e compara com o árbitro
//      node ferramentas/jogar_rotas.js --comparar a.json b.json compara duas jogadas (antes e depois)
const fs = require("fs");
const path = require("path");
const http = require("http");
const KOSMOS = path.join(__dirname, "..");
const SITE = path.join(KOSMOS, "site");

const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((c) => [c, v[c]])) : v));
function diferencas(a, b, onde = "") {
  if (canon(a) === canon(b)) return [];
  if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a)) {
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => diferencas(a[k], b[k], onde ? `${onde}.${k}` : k));
  }
  return [`${onde}: ${JSON.stringify(a)?.slice(0, 160)} ≠ ${JSON.stringify(b)?.slice(0, 160)}`];
}

if (process.argv[2] === "--comparar") {
  const [a, b] = process.argv.slice(3).map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
  let total = 0;
  for (const ra of a.rotas) {
    const rb = b.rotas.find((x) => x.id === ra.id);
    const d = [
      ...ra.passos.flatMap((p, i) => diferencas(p.visto, rb.passos[i]?.visto, `passo ${i + 1}`)),
      ...diferencas(ra.fim, rb.fim, "fim"),
      ...diferencas(ra.rolados, rb.rolados, "dados rolados"),
    ];
    total += d.length;
    console.log(`${d.length ? "✗" : "✓"} ${ra.id}: ${ra.passos.length} passos, ${ra.rolados.length} dados, ${d.length} diferença(s)`);
    d.slice(0, 15).forEach((x) => console.log("   · " + x));
  }
  process.exit(total ? 1 : 0);
}

const { chromium } = require("playwright");
const { limparFicha, limparPartida } = require(path.join(KOSMOS, "ferramentas", "arbitro.js"));
const CASOS = JSON.parse(fs.readFileSync(path.join(KOSMOS, "ferramentas", "casos-do-arbitro.json"), "utf8"));
const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".mp4": "video/mp4", ".webmanifest": "application/manifest+json" };

function servidor() {
  return new Promise((ok) => {
    const s = http.createServer((req, res) => {
      const url = decodeURIComponent(req.url.split("?")[0]);
      const arq = path.join(SITE, url === "/" ? "index.html" : url);
      if (!arq.startsWith(SITE) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "Content-Type": TIPOS[path.extname(arq)] || "application/octet-stream" });
      fs.createReadStream(arq).pipe(res);
    });
    s.listen(0, "127.0.0.1", () => ok(s));
  });
}

// dados fixos: só o que a rolagem do jogo tira (rolarParada) sai da lista; o resto do acaso continua solto
function dadosFixos(lista) {
  const original = Math.random.bind(Math);
  let i = 0;
  window.__rolados = [];
  Math.random = function () {
    const pilha = new Error().stack || "";
    if (/rolarParada/.test(pilha) && !/\bgirar\b/.test(pilha)) {
      const v = lista[i++ % lista.length];
      window.__rolados.push(v);
      return (v - 0.5) / 6;
    }
    return original();
  };
}

async function jogar(nav, base, rota) {
  const ctx = await nav.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce", deviceScaleFactor: 1 });
  await ctx.route("**/*", (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort())); // sem internet: sem YouTube, som desligado
  await ctx.addInitScript(dadosFixos, rota.dados);
  const page = await ctx.newPage();
  const erros = [];
  page.on("pageerror", (e) => erros.push("erro de JavaScript: " + e.message));
  page.on("dialog", (d) => d.accept());
  const visivel = (sel) => page.locator(`${sel} >> visible=true`);
  const clicar = async (sel, espera = 15000) => {
    const l = visivel(sel).first();
    await l.waitFor({ state: "visible", timeout: espera });
    await l.click();
  };
  const lerTudo = async () => {
    for (let i = 0; i < 60; i++) {
      await page.waitForTimeout(60);
      const mais = visivel('#cena-corpo [data-acao="ler-mais"]');
      if (!(await mais.count())) return;
      await mais.first().click();
    }
  };
  const depoisDaEscolha = async () => {
    for (let i = 0; i < 80; i++) {
      await page.waitForTimeout(120);
      if (await page.locator("#dialogo-dados[open]").count()) {
        const rolar = visivel("#dados-corpo [data-rolar-agora]");
        if (await rolar.count()) { await rolar.first().click(); continue; }
        const fechar = visivel("#dados-corpo [data-fechar]");
        if (await fechar.count()) { await fechar.first().click(); await page.waitForTimeout(250); }
        continue;
      }
      await lerTudo();
      const seguir = visivel('#cena-corpo [data-acao="seguir"]');
      if (await seguir.count()) { await seguir.first().click(); await page.waitForTimeout(150); continue; }
      return;
    }
    throw new Error("a escolha não terminou");
  };
  const esperarViagem = () => page.waitForFunction(() => {
    const t = document.querySelector("#cena .cena-titulo");
    return t && !/^Indo para/.test(t.textContent);
  }, null, { timeout: 30000 });
  const lerEstado = () => page.evaluate(() => {
    const camp = JSON.parse(localStorage.getItem("kosmos.campanhas") || "{}")[localStorage.getItem("kosmos.campanhaAtual")];
    const ficha = JSON.parse(localStorage.getItem("kosmos.personagens") || "[]").find((p) => camp && camp.personagens.includes(p.id));
    return { camp, ficha, rolados: window.__rolados };
  });

  await page.goto(`${base}/index.html`, { waitUntil: "load" });
  await clicar("#btn-entrar");
  try { await clicar("#btn-pular", 4000); } catch {}
  await clicar(`[data-pronto="${rota.pronto}"]`);
  await clicar("[data-pronto-usar]");
  await clicar('[data-acao="jogar"]');
  await clicar('[data-comecar="prologo-x"]');
  await page.waitForSelector("#tela-cena.ativa", { timeout: 15000 });

  const passos = [];
  for (const [n, ps] of rota.resposta.passos.entries()) {
    const c = ps.clique;
    try {
      await lerTudo();
      if (c.botao === "opcao") {
        const sel = `#cena-corpo button.opcao[data-opcao="${c.indice}"][data-lugar="${c.lugar}"]`;
        for (let i = 0; i < 12 && !(await visivel(sel).count()); i++) {
          const mais = visivel('#cena-corpo [data-acao="mais-opcoes"]');
          if (!(await mais.count())) break;
          await mais.first().click();
          await page.waitForTimeout(80);
        }
        const b = visivel(sel).first();
        await b.waitFor({ state: "visible", timeout: 5000 });
        const rotulo = (await b.locator(".op-texto").textContent()).trim();
        if (rotulo !== c.rotulo) erros.push(`passo ${n + 1}: o botão diz "${rotulo}", o árbitro esperava "${c.rotulo}"`);
        await b.click();
        await depoisDaEscolha();
      } else if (c.botao === "ir") {
        await clicar('#cena [data-painel="mapa"]');
        await clicar(`#cena [data-ir="${c.lugar}"]`);
        await esperarViagem();
      } else if (c.botao === "chamado") await clicar('#cena-corpo [data-acao="chamado"]');
      else if (c.botao === "sem-som") await clicar('#cena-corpo [data-acao="sem-som"]');
      await page.waitForTimeout(200);
    } catch (e) {
      erros.push(`passo ${n + 1} (${JSON.stringify(c)}): ${e.message.split("\n")[0]}`);
      await page.screenshot({ path: path.join(path.dirname(path.resolve(process.argv[2])), `falha-${rota.id}-${n + 1}.png`) });
      break;
    }
    const { camp, ficha } = await lerEstado();
    const visto = { lugar: camp.lugar, cena: camp.cena, relogio: camp.relogio, pistas: camp.pistas.length, ressonancia: ficha.ressonancia, dissonancia: ficha.dissonancia, exposicao: ficha.exposicao.x, condicoes: [...(ficha.condicoes || [])] };
    passos.push({ passo: n + 1, esperado: ps.depois, visto });
  }
  const { camp, ficha, rolados } = await lerEstado();
  await ctx.close();
  const nomes = { [ficha.id]: "p1" };
  return { id: rota.id, passos, rolados, fim: { partida: limparPartida(camp, nomes), ficha: limparFicha(ficha, nomes) }, erros };
}

(async () => {
  const saida = process.argv[2];
  if (!saida) throw new Error("diga onde gravar: node ferramentas/jogar_rotas.js <saida.json>");
  const s = await servidor();
  const base = `http://127.0.0.1:${s.address().port}`;
  const nav = await chromium.launch();
  const rotas = [];
  try {
    for (const rota of CASOS.rotas) rotas.push(await jogar(nav, base, rota));
  } finally {
    await nav.close();
    s.close();
  }
  fs.writeFileSync(saida, JSON.stringify({ quando: new Date().toISOString(), rotas }, null, 1));
  // o navegador contra o árbitro (Node)
  let total = 0;
  for (const r of rotas) {
    const rota = CASOS.rotas.find((x) => x.id === r.id);
    const d = [
      ...r.erros,
      ...r.passos.flatMap((p) => diferencas(p.esperado ? { lugar: p.esperado.lugar, cena: p.esperado.cena, relogio: p.esperado.relogio, pistas: p.esperado.pistas, ressonancia: p.esperado.ressonancia, dissonancia: p.esperado.dissonancia, exposicao: p.esperado.exposicao, condicoes: p.esperado.condicoes } : null, p.visto, `passo ${p.passo}`)),
      ...(r.passos.length === rota.resposta.passos.length ? diferencas(rota.resposta.fim, r.fim, "fim") : []),
      ...diferencas(rota.resposta.dadosRolados, r.rolados.length, "quantos dados"),
    ];
    total += d.length;
    console.log(`${d.length ? "✗" : "✓"} ${r.id}: ${r.passos.length}/${rota.resposta.passos.length} passos, ${r.rolados.length} dados; navegador ${d.length ? "≠" : "="} árbitro`);
    d.slice(0, 20).forEach((x) => console.log("   · " + x));
  }
  process.exit(total ? 1 : 0);
})().catch((e) => {
  console.error(e.stack || e);
  process.exit(2);
});
