// Regras da missão: o relógio da noite, o custo das viagens, o que aparece (visivel), o que trava uma escolha e o
// que cada efeito faz na ficha e na partida. Saíram da tela de jogo (cenas.js) sem mudar nada no jogo: assim o
// árbitro (ferramentas/arbitro.js) roda estas mesmas regras no Node, sem navegador, e o KOSMOS 3D confere as
// respostas dele com as do site. Aqui não há HTML, som nem tela: isso continua em cenas.js.
// Cada função recebe a partida (camp). O grupo é lido do Armazém a cada vez, como antes.

const MissaoRegras = (() => {
  const missao = (camp) => MISSOES[camp.missao];
  const grupo = (camp) => camp.personagens.map((id) => Regras.migrar(Armazem.todos().find((p) => p.id === id))).filter(Boolean);
  const ativo = (camp) => {
    const g = grupo(camp);
    return g[camp.vez % g.length];
  };
  const contexto = (camp) => ({ p: ativo(camp), camp, grupo: grupo(camp), trabalho: missao(camp).trabalho ? missao(camp).trabalho(grupo(camp)[0]) : {} });

  // A partida nova: o grupo começa no lugar inicial da missão, com o relógio zerado
  function novaPartida(missaoId, personagens) {
    const m = MISSOES[missaoId];
    const camp = {
      id: "c" + Date.now().toString(36), missao: missaoId, personagens, vez: 0, relogio: 0, pistas: [], feitas: [],
      lugar: m.lugarInicial, cena: m.inicio, flags: {}, rodada: 0, ameaca: null, fim: false,
    };
    // começo de missão: as habilidades voltam (os itens não: os usos deles acabam)
    for (const p of grupo(camp)) {
      Regras.renovar(p, "sessao");
      p.jaJogou = true;
      Armazem.salvar(p);
    }
    if (temCidade(camp)) conhecerLugares(camp, Cidade.idDe(m, m.lugarInicial, grupo(camp)[0]));
    return camp;
  }

  // ---------- O que aparece ----------
  function visivel(camp, x) {
    const s = x.se || {};
    const f = camp.flags || {};
    if ([].concat(s.flag || []).some((k) => !f[k])) return false;
    if ([].concat(s.semFlag || []).some((k) => f[k])) return false;
    if (s.algum && ![].concat(s.algum).some((k) => f[k])) return false;
    if (s.relogioMin != null && camp.relogio < s.relogioMin) return false;
    // marcas que o personagem trouxe de missões anteriores (quem salvou, o que levou): vale qualquer um do grupo
    const temMarca = (k) => grupo(camp).some((p) => (p.marcas || []).includes(k));
    if ([].concat(s.marca || []).some((k) => !temMarca(k))) return false;
    if ([].concat(s.semMarca || []).some((k) => temMarca(k))) return false;
    if (s.algumaMarca && ![].concat(s.algumaMarca).some(temMarca)) return false;
    // só para um personagem pronto (a origem dele): vale quem abriu a partida, dono do lugar inicial
    if (s.pronto && grupo(camp)[0].pronto !== s.pronto) return false;
    if (s.semPronto && grupo(camp)[0].pronto) return false; // coisas de escritório que não cabem nas origens
    // só no ponto de entrada da profissão de quem está jogando (as 8 aberturas)
    if (s.ponto && (!missao(camp).trabalho || missao(camp).trabalho(ativo(camp)).ponto !== s.ponto)) return false;
    if ((s.classe || s.rodadaMin != null || s.resMin != null || s.disMin != null || s.tendencia || s.atitudeMin || s.atitudeMax) &&
      !MissoesDados.condicao({ classe: s.classe, rodadaMin: s.rodadaMin, resMin: s.resMin, disMin: s.disMin, tendencia: s.tendencia, atitudeMin: s.atitudeMin, atitudeMax: s.atitudeMax }, { p: ativo(camp), camp, grupo: grupo(camp) })) return false;
    return true;
  }

  function feita(camp, a) {
    return camp.feitas.includes(a.grupo || a.id);
  }

  // As escolhas de uma cena que valem agora (as com "Só aparece se…" que não servem somem)
  function opcoesDaCena(camp, cena) {
    return (cena.opcoes || []).filter((x) => visivel(camp, x));
  }

  // O que dá para fazer neste lugar agora: as ações dele e as que acontecem em toda parte (eventos)
  function acoesDoLugar(camp, id = camp.lugar) {
    const m = missao(camp);
    return [...m.lugares[id].acoes, ...(m.emTodaParte || [])].filter((a) => visivel(camp, a) && !feita(camp, a));
  }

  const lugaresVisiveis = (camp) => Object.entries(missao(camp).lugares).filter(([, l]) => visivel(camp, l));

  // escolha travada de "semItem" some da lista (é a alternativa para quem não tem o item); as outras aparecem
  const aparece = (op, p) => !(op.req && op.req.semItem && Regras.funciona(p, op.req.semItem));

  // quanto uma ação de lugar anda o relógio: o "tempo" dela; sem ele, 1 (ação comum: 0)
  const tempoDe = (op) => op.tempo ?? (op.comum ? 0 : 1);

  // com pistas suficientes, o grupo pode seguir a multidão até o centro quando quiser
  const marco = (camp) => camp.pistas.length >= missao(camp).pistasParaMarco;

  // Por que uma escolha está travada agora ("" = não está)
  function bloqueio(camp, op, p) {
    const e = missao(camp).eixo;
    const r = op.req || {};
    if (r.item && !Regras.funciona(p, r.item))
      return p.itens.includes(r.item) ? `${Regras.equip(r.item).nomes[e]} ${Regras.equip(r.item).recarga ? "sem carga" : "sem uso"}` : `requer ${Regras.equip(r.item).nomes[e]}`;
    if (r.semItem && Regras.funciona(p, r.semItem)) return "você tem um jeito melhor";
    if (r.hab && !p.habs.includes(r.hab)) return `requer ${Regras.hab(r.hab).nomes[e]}`;
    if (r.res && p.ressonancia < r.res) return `requer Ressonância ${r.res}`;
    if (r.dis && p.dissonancia < r.dis) return `requer Dissonância ${r.dis}`;
    if (r.dinheiro && Vida.garantir(p).dinheiro[e] < r.dinheiro) return `custa ${Vida.dinheiroTexto(e, r.dinheiro)}`;
    if (r.pertence && !Vida.tem(p, r.pertence)) return `requer ${Vida.nome(r.pertence, e)}`;
    if (r.condicao && !Vida.garantir(p).condicoes.includes(r.condicao)) return `só se estiver ${CONDICOES[r.condicao].nome.toLowerCase()}`;
    if (op.situacao) {
      const s = SITUACOES.find((x) => x.id === op.situacao);
      if (s.tags.includes("social") && Regras.bloqueado(p, "conversa")) return "bloqueada pela Paranoia";
    }
    return "";
  }

  // ---------- O relógio da noite ----------
  // O relógio anda: fome e cansaço chegam, e os eventos da missão acontecem. Devolve as linhas do que mudou.
  function avancarRelogio(camp, n) {
    const m = missao(camp);
    const antes = camp.relogio;
    camp.relogio = Math.min(m.relogioMax, camp.relogio + n);
    const linhas = [];
    // a fome chega com uns 30% da noite; o cansaço, com 60%
    for (const [marca, cond] of [[Math.ceil(m.relogioMax * 0.3), "fome"], [Math.ceil(m.relogioMax * 0.6), "cansaco"]]) {
      if (antes < marca && camp.relogio >= marca) {
        for (const membro of grupo(camp)) if (Vida.condicao(membro, cond)) Armazem.salvar(membro);
        linhas.push(`O tempo passa: todos ${cond === "fome" ? "estão com fome" : "estão cansados"} (−1 dado até resolver)`);
      }
    }
    for (const ev of m.eventosRelogio || []) {
      if (antes < ev.em && camp.relogio >= ev.em) {
        camp.flags[ev.flag] = true;
        linhas.push(ev.texto);
      }
    }
    return linhas;
  }

  const relogioCheio = (camp) => camp.relogio >= missao(camp).relogioMax;

  // ---------- Viagens e o mapa da cidade (cidade-x.js): o que o grupo conhece ----------
  function custoViagem(camp, destino) {
    const base = grupo(camp).some((p) => Regras.funciona(p, "veiculo")) ? 0 : 1;
    // lugar que ninguém do grupo conhece: +1 para achar o caminho
    return base + (camp.flags.multidoes ? 1 : 0) + (destino && desconhecido(camp, destino) ? 1 : 0); // ruas cheias: tudo demora mais
  }

  const temCidade = (camp) => typeof Cidade !== "undefined" && missao(camp).eixo === "x";
  const conhecidosDoGrupo = (camp) => [...new Set(grupo(camp).flatMap((p) => Cidade.garantir(p)))];
  function desconhecido(camp, lugarId) {
    if (!temCidade(camp)) return false;
    const cid = Cidade.idDe(missao(camp), lugarId, grupo(camp)[0]);
    return !!cid && !conhecidosDoGrupo(camp).includes(cid);
  }
  // todos do grupo passam a conhecer estes lugares da cidade; devolve as linhas para mostrar
  function conhecerLugares(camp, cids) {
    if (!temCidade(camp)) return [];
    const nomes = new Set();
    for (const p of grupo(camp)) {
      Cidade.conhecer(p, cids).forEach((n) => nomes.add(n));
      Armazem.salvar(p);
    }
    return [...nomes].map((n) => `Novo lugar no mapa: ${n}`);
  }

  // Habilidades "por cena" voltam a cada cena da história e a cada troca de lugar
  function renovarCena(camp) {
    for (const p of grupo(camp)) {
      Regras.renovar(p, "cena");
      Armazem.salvar(p);
    }
  }

  // Ir a outro lugar pelo mapa: o relógio anda, o grupo chega e conhece o lugar. Devolve as linhas do que mudou.
  function viajar(camp, destino) {
    const m = missao(camp);
    const linhas = avancarRelogio(camp, custoViagem(camp, destino));
    camp.lugar = destino;
    renovarCena(camp);
    if (temCidade(camp)) linhas.push(...conhecerLugares(camp, Cidade.idDe(m, destino, grupo(camp)[0])));
    return linhas;
  }

  // ---------- O que cada escolha faz ----------
  // Gasta o item pedido, anda o relógio (se a escolha foi num lugar) e aplica os efeitos na ficha de quem agiu e na
  // partida. Devolve { p, campo, res, efeitos, linhas, documentos }: documentos são os textos novos da Coleção,
  // que a tela abre para ler. Depois disto a tela chama fichaMudou(p) e proximoDestino.
  function aplicarResultado(camp, op, res, doLugar) {
    const campo = res === op.sucesso ? "sucesso" : res === op.falha ? "falha" : "resultado";
    res = MissoesDados.resultado(res || {}, contexto(camp)) || {};
    const m = missao(camp);
    const p = ativo(camp); // recarregado: já inclui o que o teste de dados mudou
    const efeitos = res.efeitos || {};
    const linhas = [];
    const documentos = [];
    const exp = EIXOS[m.eixo].exposicao.nome;

    // Escolha que pede um equipamento gasta 1 uso dele (regra dos itens: todo item tem usos).
    const itemPedido = op.req && op.req.item;
    if (itemPedido && p.itens.includes(itemPedido)) {
      const nomeItem = Regras.equip(itemPedido).nomes[m.eixo];
      const fim = Regras.gastarItem(p, itemPedido);
      linhas.push(fim === "acabou" ? `${nomeItem}: acabou.` : fim === "zerou" ? `${nomeItem}: ${Regras.equip(itemPedido).recarga ? "sem carga" : "sem uso"}.` : `${nomeItem}: −1 uso.`);
    }

    if (doLugar) {
      if (!op.repetivel) camp.feitas.push(op.grupo || op.id);
      const tinha = [...(p.condicoes || [])];
      linhas.push(...avancarRelogio(camp, tempoDe(op)));
      // quem agiu também sente o tempo (a cópia salva por avancarRelogio é recarregada aqui)
      const salvo = Armazem.todos().find((x) => x.id === p.id);
      if (salvo) for (const c of salvo.condicoes || []) if (!tinha.includes(c)) Vida.condicao(p, c);
    }
    Vida.garantir(p);
    if (efeitos.dinheiro) {
      Vida.mudarDinheiro(p, m.eixo, efeitos.dinheiro);
      linhas.push(`${efeitos.dinheiro > 0 ? "+" : "−"}${Vida.dinheiroTexto(m.eixo, Math.abs(efeitos.dinheiro))}`);
    }
    for (const [chave, qtd] of Object.entries(efeitos.pertence || {})) {
      const ganhou = Vida.ganhar(p, chave, qtd);
      linhas.push(ganhou ? `Ganhou: ${Vida.nome(chave, m.eixo)}${ganhou > 1 ? " ×" + ganhou : ""}` : `Bolsa cheia: ${Vida.nome(chave, m.eixo)} ficou para trás`);
    }
    if (efeitos.consumir) Vida.tirar(p, efeitos.consumir);
    for (const c of [].concat(efeitos.condicao || [])) {
      const l = Vida.condicao(p, c);
      if (l) linhas.push(l);
    }
    if (efeitos.renovarItens) {
      const feitos = Regras.recarregar(p);
      if (feitos.length) linhas.push(`Recarregado: ${feitos.map((k) => Regras.equip(k).nomes[m.eixo]).join(", ")}`);
    }
    if (efeitos.exposicao) {
      p.exposicao[m.eixo] = Math.max(0, Math.min(REGRAS.exposicaoMax, p.exposicao[m.eixo] + efeitos.exposicao));
      linhas.push(`${efeitos.exposicao > 0 ? "+" : ""}${efeitos.exposicao} ${exp}`);
    }
    // Dormir (e qualquer ação que se repete) baixa a Dissonância só 1 vez por missão
    let disEfeito = +efeitos.dissonancia || 0;
    if (disEfeito < 0 && op.repetivel && (p.dissonancia || 0) > 0 && !Regras.alivio(p, "repetivel", REGRAS.alivioDormirPorMissao)) {
      disEfeito = 0;
      linhas.push("A Dissonância não baixa de novo: o descanso só alivia 1 vez por missão.");
    }
    for (const [chave, nome, n] of [["ressonancia", "Ressonância", +efeitos.ressonancia || 0], ["dissonancia", "Dissonância", disEfeito]]) {
      if (!n) continue;
      const mudou = chave === "ressonancia" ? Regras.mudarRes(p, n) : Regras.mudarDis(p, n);
      if (mudou) linhas.push(`${mudou > 0 ? "+" : ""}${mudou} ${nome}`);
    }
    if (efeitos.item) {
      const nomeItem = Regras.equip(efeitos.item).nomes[m.eixo];
      const r = Regras.darItem(p, efeitos.item);
      linhas.push(r.erro ? `Sem espaço para ${nomeItem}` : r.recarregou ? `${nomeItem}: usos cheios de novo (${Regras.cargas(p, efeitos.item)})` : `Ganhou: ${nomeItem} (${Regras.cargas(p, efeitos.item)} usos)`);
    }
    if (efeitos.aprenderX) {
      const novos = efeitos.aprenderX.filter((id) => !p.linguas.x.includes(id));
      p.linguas.x.push(...novos);
      if (novos.length) {
        const nomes = Lingua.elementos("x").filter((e) => novos.includes(e.id)).map((e) => `${e.s} ${e.nome}`);
        linhas.push(`Aprendeu no Código Urbano: ${nomes.join(", ")}`);
      }
    }
    if (efeitos.aprenderY) {
      // palavras de runa (Yudur): ficam guardadas pelas runas de cada palavra
      const novas = [].concat(efeitos.aprenderY).filter((r) => r && !(p.vocabY || []).includes(r));
      p.vocabY = [...(p.vocabY || []), ...novas];
      if (novas.length) linhas.push(`Aprendeu em runas: ${novas.join(" · ")}`);
    }
    if (efeitos.memoria) {
      // Memórias Cruzadas só chegam com Ressonância suficiente
      if (p.ressonancia >= (efeitos.memoriaMin || 0)) {
        p.memorias = (p.memorias ? p.memorias + "\n" : "") + efeitos.memoria;
        linhas.push("Nova Memória Cruzada");
      } else linhas.push("Uma sensação de já ter vivido isso, mas a lembrança não vem (precisa de mais Ressonância)");
    }
    // documento de lore: entra na Coleção (a tela abre para ler na hora)
    for (const id of [].concat(efeitos.documento || [])) {
      const r = typeof Colecao !== "undefined" ? Colecao.documento(id) : { doc: null };
      if (!r.doc) continue;
      linhas.push(r.novo ? `◈ Novo texto na Coleção: ${r.doc.titulo}` : `◈ ${r.doc.titulo} (já está na Coleção)`);
      if (r.novo) documentos.push(id);
    }
    if (efeitos.revela && temCidade(camp)) {
      linhas.push(...conhecerLugares(camp, efeitos.revela));
      Object.assign(p, { mapa: Armazem.todos().find((x) => x.id === p.id).mapa }); // p é uma cópia: traz o mapa novo
    }
    // atitude dos NPCs com o personagem: fica na ficha, de missão em missão
    for (const [npc, n] of Object.entries(efeitos.atitude || {})) {
      if (!n) continue;
      p.atitudes = { ...(p.atitudes || {}), [npc]: ((p.atitudes || {})[npc] || 0) + n };
      const quem = (m.npcs || {})[npc] || npc;
      linhas.push(n > 0 ? `${quem} gostou disso (+${n})` : `${quem} não gostou nada disso (${n})`);
    }
    for (const f of [].concat(efeitos.flag || [])) camp.flags[f] = true;
    for (const f of [].concat(efeitos.tirarFlag || [])) delete camp.flags[f];
    // marca no personagem: fica para as próximas missões (quem ele salvou, o que ele levou)
    for (const mc of [].concat(efeitos.marca || [])) {
      p.marcas = [...new Set([...(p.marcas || []), mc])];
    }
    if (efeitos.quest) {
      camp.quests = camp.quests || {};
      const q = efeitos.quest;
      const antes = camp.quests[q.id];
      camp.quests[q.id] = { ...(antes || {}), ...q };
      const st = camp.quests[q.id];
      if (!antes && !q.estado) linhas.push(`Nova linha no Diário: ${st.nome}`);
      else if (q.estado === "concluida") linhas.push(`Concluída: ${st.nome}`);
      else if (q.estado === "perdida") linhas.push(`Perdida: ${st.nome}`);
      else if (q.nota) linhas.push(`Diário: ${st.nome}`);
    }
    if (efeitos.ameaca) camp.ameaca = Math.max(0, (camp.ameaca ?? 0) + efeitos.ameaca);
    if (res.pista && !camp.pistas.some((x) => x.texto === res.pista)) {
      camp.pistas.push({ texto: res.pista });
      linhas.push("Nova pista no Diário");
    }
    return { p, campo, res, efeitos, linhas, documentos };
  }

  // Para onde a escolha leva: o "ir" do resultado; numa rodada de ameaça, o salto quando a ameaça acaba ou na 2ª
  // rodada; com o relógio cheio, o chamado. E a vez passa para o próximo do grupo.
  function proximoDestino(camp, op, res, doLugar) {
    const m = missao(camp);
    let ir = res.ir || null;
    if (op.rodada) {
      camp.rodada++;
      if (camp.ameaca <= 0 || camp.rodada >= 2) ir = "cena:salto";
    }
    camp.vez = (camp.vez + 1) % grupo(camp).length;
    // com pistas suficientes o jogador PODE seguir para o centro quando quiser; com o relógio cheio, não há escolha
    if (doLugar && !ir && camp.relogio >= m.relogioMax) ir = "cena:chamado";
    return ir;
  }

  // Seguir um destino "cena:<id>" ou "lugar:<id>". Cena: devolve o id, para a tela entrar nela. Lugar: o grupo
  // passa a estar lá (sem relógio: é a viagem pelo mapa que custa tempo).
  function seguir(camp, destino) {
    if (destino && destino.startsWith("cena:")) return destino.slice(5);
    if (destino && destino.startsWith("lugar:")) {
      camp.cena = null;
      camp.lugar = destino.slice(6);
    }
    return null;
  }

  // ---------- Cenas da história ----------
  // Entrar numa cena: as habilidades "por cena" voltam; a cena de ameaça começa a contar as rodadas (e o rádio
  // para). Devolve true quando a ameaça começou agora (a tela para a música).
  function entrarCena(camp, id) {
    const cena = missao(camp).cenas[id];
    camp.cena = id;
    renovarCena(camp);
    if (cena.ameaca && camp.ameaca === null) {
      camp.ameaca = cena.ameaca;
      camp.rodada = 0;
      camp.flags.radioTocando = false;
      return true;
    }
    return false;
  }

  // A cena final: o que cada um leva da missão (o eixo revelado, a Memória Cruzada, as marcas). Devolve, para cada
  // personagem, a ficha mudada e o aviso; a tela chama fichaMudou com eles e depois concluirMissao. Fora da cena
  // final, ou se a missão já acabou, devolve null.
  function fimDaMissao(camp, cena) {
    if (!cena.final || camp.fim) return null;
    return grupo(camp).map((p) => {
      if (cena.revela) p.revelados[cena.revela] = true;
      if (cena.memoria) p.memorias = (p.memorias ? p.memorias + "\n" : "") + cena.memoria;
      for (const mc of [].concat(cena.marca || [])) p.marcas = [...new Set([...(p.marcas || []), mc])];
      const avisos = cena.revela ? [`${p.nome}: Memória Cruzada. O ${EIXOS[cena.revela].nome} (${EIXOS[cena.revela].mundo}) foi revelado na ficha.`]
        : cena.memoria ? [`${p.nome}: nova Memória Cruzada.`] : [];
      return { p, avisos };
    });
  }

  function concluirMissao(camp, cena) {
    for (const p of grupo(camp)) {
      p.concluidas = [...new Set([...(p.concluidas || []), camp.missao])];
      Armazem.salvar(p);
    }
    camp.fim = true;
    camp.flags.revelado = cena.revela;
  }

  return {
    missao, grupo, ativo, contexto, novaPartida,
    visivel, feita, opcoesDaCena, acoesDoLugar, lugaresVisiveis, aparece, tempoDe, marco, bloqueio,
    avancarRelogio, relogioCheio, custoViagem, temCidade, conhecidosDoGrupo, desconhecido, conhecerLugares, renovarCena, viajar,
    aplicarResultado, proximoDestino, seguir, entrarCena, fimDaMissao, concluirMissao,
  };
})();
