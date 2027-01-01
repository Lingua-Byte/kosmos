# KOSMOS — combinados do projeto

RPG de texto (site em `site/`, servidor do PC em `ferramentas/servidor.py`). Referências: Fallout 1 e 2, TES antes de Morrowind, Neverwinter Nights.
Este arquivo vale para qualquer conta ou aparelho que abra o projeto. Decisões novas do autor entram aqui.

## Salvar é automático (o autor não mexe com git)
O autor trabalha por duas contas: no PC (pasta local) e no Android (Claude Code na web). Ele não usa git: salvar e sincronizar é tarefa do Claude, sem pedir.
- **Ao terminar cada pedido que mudou arquivos, faça commit e push na hora, sem perguntar.** Mensagem de commit em português.
- **Na web (Android):** envie para o branch da sessão. Um robô do GitHub (`.github/workflows/juntar.yml`) junta esse branch na `main` sozinho. Não precisa abrir nem aprovar pull request.
- **No PC:** trabalhe na `main`; ao abrir a sessão, `ferramentas/sincronizar.sh` puxa as novidades e avisa se algum branch ficou fora da main (gancho local em `.claude/settings.json`, fora do git). O `publicar.sh` junta com merge, nunca com rebase. Para publicar o site, use `sh ferramentas/publicar.sh`.
- Se a junção der conflito, o robô falha: resolva na próxima sessão e avise o autor em uma frase simples, sem termos técnicos.

## Onde está cada coisa
- Ferramentas gratuitas, IA e mecânicas planejadas: `FERRAMENTAS.md`.
- Bíblia narrativa (**rascunho do Claude, sem participação do autor: não vale até ele aprovar parte por parte**): `NARRATIVA.md` (ordem dos eixos, Travessias entre eixos, arco das 17 missões principais), `PERSONAGENS.md` (os 9 e os NPCs), `LUGARES.md` (Port Halden, Yudur, Domus), `YUDUR.md` (o vale por dentro). O `ATO_1.md` antigo vale só como banco de ideias.
- A conta da IA (simulação fictícia e verossímil de como ela mira os códigos no tempo e no espaço): `CALCULO_DA_IA.md` e `ferramentas/calculo_da_ia.py`. **O registro de mira, "como a IA escreveria", foi aprovado pelo autor para usar no jogo** (06/11/2026). **Os quatro usos (decidido):** (1) o registro inteiro num terminal da Domus, no Z; (2) pedaços dele vazando no X aos poucos, sem explicação (o 1,040814 na tela do Eli, o 21:47:00.000 num relatório, o ∮(t) num muro); (3) o Muro é o registro, uma linha por missão, nas três línguas (easter egg opcional, não a ligação entre missões); (4) a última linha ("não existe critério para saber qual é a origem") vira a escolha do final: o jogador dá o critério, falando com a IA.
- A frase universal (o que o fenômeno "diz" nas telas), revista pelo autor, com as cortadas e as guardadas para depois: `FRASES.md`.
- Como escrever (técnicas de Fallout, TES e Resident Evil; o que soa como IA): `GUIA_ESCRITA.md`. O agente `editor-de-texto` segue esse guia.
- **Escrever como gente (pesquisa de 06/11/2026):** a seção 6 do `GUIA_ESCRITA.md` traz 26 regras. Elas saíram de roteiros (Alien, Sunshine, Interestelar), de artigos científicos sobre texto de IA e de uma análise sintática comparada com português escrito por gente. Valem para todo texto do jogo e também para as respostas ao autor. Medidor: `node ferramentas/medir_texto.js <id>`. Ao chamar o `editor-de-texto`, rode o medidor antes e mande os números junto. Livros e PDFs de referência do autor ficam em `referencias/`, só no PC, porque o repositório é público e o git ignora a pasta.
- **Agentes e skills** (`.claude/agents/`, `.claude/skills/`): `editor-de-texto`, `guardiao-da-lore`, `designer-de-mecanicas` (números, simulação e equilíbrio das regras), `linguista` (as três línguas: palavras, frases do Decifrar, traduções e regras), `testador`; para o 3D, só no PC, `game-architect`, `asset-pipeline`, `tech-artist`, `level-designer` e `godot-qa` (seção "KOSMOS 3D: how we build"); skills `nova-missao-x`, `novo-npc`, `lore-nova`, `prompt-de-arte` (prompts de imagem e vídeo no estilo de cada eixo). Antes de enviar mudança em missão, rodar `node ferramentas/testar.js` (o robô `.github/workflows/testes.yml` roda a cada envio).
- Mecânicas (o que existe, propostas e o que o autor decidiu): `MECANICAS.md`.
- Índice de continuidade (o que o jogador já viu: NPCs, datas, horários, nomes): `LORE_CONTINUIDADE.md`, gerado por `node ferramentas/continuidade.js` (não editar à mão; o guardião da lore regrava).
- Blender ligado ao Claude (só no PC): `ferramentas/BLENDER.md`.
- **Coleção** (`js/colecao.js`): artes entram sozinhas quando aparecem no palco (lista em `dados/artes.json`, gerada por `node ferramentas/indice_artes.js` — rodar quando chegar arte nova); textos de lore ficam em `dados/documentos.json` e entram pelo efeito `"documento": "<id>"` de uma ação. Documento novo: slow burn, voz de quem escreveu (ver `GUIA_ESCRITA.md`, Resident Evil e TES).
- Visão geral do jogo: `DESIGN.md` (ainda diz "três mundos": vale o que está abaixo).
- Lore completa, com selos Decidido / Para considerar / Em aberto: `site/js/historia.js`, que aparece na aba **História** da Oficina (`site/oficina.html`). Lore nova: atualizar esse arquivo.
- Missões: feitas no Criador (`site/diagramas.html` + `js/criador.js`), não em `js/missoes/*.js`. "Publicar no jogo" grava `site/missoes/<id>.json` + `indice.json`; a missão publicada substitui a do código com o mesmo id. Mudanças no motor mantêm o formato do Criador (`Criador.exportar` ↔ `MissoesDados.adaptar`). A Mesa é single player.
- Dados da Oficina e do Criador ficam num repositório privado do GitHub (☁ Nuvem, `js/nuvem.js`); cada aparelho conecta com o próprio token.
- `publicar.sh` faz pull antes do push, porque o Criador pode gravar direto no GitHub.

## Lore (decisões do autor)
- **Agora é tempo de lore (decidido em 06/11/2026):** primeiro se cria a lore (personagens e arcos, background da cidade, a história do jogo); as missões vêm depois, a partir dela. A missão "A Manhã Seguinte" (x1-manha) foi **apagada** do jogo: o que estava nela não vale para a história. **Só o Prólogo fica**, e ele também pode mudar.
- **Os eixos são três pontos no tempo, não "três mundos".** Y (Medieval) = passado; X (Port Halden) = presente do jogador; Z (Domus) = presente real da história.
- **Nomes X, Y e Z:** Z é o eixo de rotação do buraco negro, por onde a Domus desce; o anel do centro (o Lime) fica no plano XY; dentro do horizonte, X e Y apontam para tempos. Os nomes foram dados pela tripulação ou pela IA, sem saber que eram épocas (pista). No Lime, o tempo vira lugar: três direções cruzando na origem.
- **Regra do nó (decidido em 07/11/2026):** tudo o que existe antes do nó precisa ter causa própria, sem depender dele. O nó não pode criar algo anterior a ele; dentro do nó pode haver paradoxo, fora não. (Ex.: a primeira Domus e a primeira IA de bordo foram feitas por gente, sem código do Lime; os códigos só mudam as voltas seguintes.) **A Domus vai quase na velocidade da luz** (mantido em 07/11/2026; a tecnologia para isso vem dos códigos, nas voltas seguintes à primeira). **Quem constrói a Domus é a Meridian Dynamics, uma empresa privada contratada pelo governo** (decidido em 07/11/2026), inventada e com jeito americano (empresas reais servem só de modelo). Nenhuma nave dessas sai de um porão: a obra é enorme e montada em órbita.
- **Sem criatura ou entidade:** o fenômeno é consequência. Explicações o mais científicas possível, sem travar a ficção.
- **Riscadores (X) e Runáticos (Y) são mobs, nunca facção.** Ressonância e Dissonância são nomes de regra; no mundo quase ninguém usa essas palavras. O equivalente do Z é diferente (a definir pelo autor).
- **Estrutura:** intro curta no Z (Domus), **com dois momentos: começa no lançamento e acaba com a nave parada, "congelada", perto do anel** (decidido em 06/11/2026, por causa da relatividade do tempo) → Prólogo X (Port Halden) → Y e Z liberam depois; Z é o endgame. **O jogo é linear, e o Lime deixou de ser pós-jogo** (decidido em 06/11/2026): é a última parte da linha principal. **Finais:** o critério que o jogador dá à IA leva a finais diferentes, mas só um é o oficial (decidido em 06/11/2026). Qual é o oficial segue em aberto.
- **Um protagonista por eixo (decidido em 07/11/2026):** cada eixo tem o seu personagem principal, e o jogo tem três formas de ser jogado, cada protagonista com função e mecânica próprias. **O protagonista do X é um linguista** (investigação, e sobrevivência quando precisa): professor comum da universidade de Port Halden, mal pago, que percebe o padrão sozinho; ninguém o chamou e ninguém acredita nele (decidido em 07/11/2026). O protagonista do Y está em aberto. **O protagonista do Z é quem o jogador controla na intro da Domus, e ele volta no endgame (decidido em 30/12/2026);** quem ele é segue em aberto. Personagens de uma campanha podem aparecer como NPC em outra. Referência de técnica para o linguista: o filme *A Chegada*, sem repetir a premissa.
- **9 personagens prontos** (3 Tank, 3 Healer, 3 Support), cada um com origem no Prólogo X (`js/missoes/origens-x.js`) e fio pessoal no Diário. Têm tendência (herói, anti-herói, vilão), ainda não definida: não inventar, perguntar.
- **Só humanos:** não há personagens não humanos no KOSMOS, em nenhum eixo.
- **O Eixo Y é a fundação de Port Halden** (decidido em 05/11/2026). **Port Halden fica no mesmo chão de Yudur.** Não precisa ser nos EUA: o jeito americano foi para ficar jogável; pode ser um ponto nórdico (a ver depois). A IA mandou códigos cruzados para dois pontos do tempo por ambiguidade nos cálculos, causada pela geometria do anel; por isso existem o X e o Y.
- **Por que o Y existe (decidido):** a conta da IA tem duas respostas (as equações do buraco negro que gira dão duas soluções), e sem o Y o Lime não existe (o anel fica no plano XY, que precisa das duas direções). Em algumas missões, uma frase chega partida: metade em cálculo no X, metade em runas no Y; juntar as duas traduzidas é uma Memória Cruzada (mecânica a desenvolver com o designer).
- **No Lime, tudo é um instante:** para a IA, o passado do Y (os acontecimentos que levam à fundação de Port Halden) e o presente do X (o Instituto de Física recebe os códigos) acontecem ao mesmo tempo. **Yudur já existia;** o jogo mostra o que leva à fundação da cidade.
- **Linha do tempo:** de Port Halden (X) ao lançamento da Domus (Z), 50 a 100 anos (o mundo acha que o sinal é alienígena; a confirmar se este intervalo é o mesmo de dentro da nave). **Do lançamento ao Lime, uns 26.700 anos para quem ficou (quem lançou a nave; antes eram 26.000, corrigido em 07/11/2026 porque a distância é de 26.673 anos-luz e nem a luz chega antes); dentro da Domus, só semanas ou meses** (decidido em 30/12/2026; antes eram 50 a 100 anos; relatividade, como no Interestelar). Em aberto: em 30/12 o autor falou em 50 anos na Terra, e não 26.700. A tripulação não sabe.
- **Eixo Y é outro tempo, não outro mundo.** Eles leem runas, a princípio só isso. Nada religioso (sem heresia, igreja ou deuses).
- **Travessia** (missão em outro eixo): liberada tarde no jogo. Custa Ressonância, que vira Dissonância; é para isso que se ganha Ressonância nos dados. A partir de certo ponto de Ressonância, o jogador pode gastá-la para reduzir a Dissonância. Detalhes em `NARRATIVA.md`, seção 4.
- **As três línguas:** Código X (Código Urbano), runas de Yudur e a língua do Eixo Z, **ainda sem nome** ("Interface" é só provisório). **Agora o trabalho é no Código X.** Tempo no Código X: t₀ agora, t₋ passado, t₊ futuro, tᵢ começo, ∮(t) laço (o nó do tempo).
- **Tradução (decidido em 05/11/2026; o enigma se chama Decifrar, e a missão de quem falha de vez, Lição):** a tradução é **chave** sempre (saber ou não a palavra abre ou fecha escolhas) e **enigma** só em momentos marcados, como a frase partida. Juntar uma frase partida dá a Memória Cruzada e, dependendo do caso, também as palavras que faltavam. Quando o jogador não consegue completar a frase de jeito nenhum, nem com as dicas, abre uma **missão secundária (a lição) que necessariamente envolve um salto no tempo**; a penalidade é a Dissonância que o salto traz Vale em qualquer momento do jogo: o jogador não gasta Ressonância, só ganha Dissonância. As tentativas erradas antes disso não custam nada. **Aprender vocabulário é parte da mecânica (decidido em 06/11/2026):** cada palavra aprendida fica com o personagem e aparece traduzida nas frases seguintes, então a leitura fica mais automática com o tempo. **O jogador nunca escreve no Decifrar (decidido em 06/11/2026): escolhe entre opções.** Fácil ou difícil é decidido em cada missão (fácil com 2 chances, difícil com 1, decidido). No Decifrar, o `⇒` sem tradução própria fica colado ao verbo seguinte, num pedaço só (decidido em 06/11/2026); na lição, quem ensina é uma pessoa ou um objeto sorteado das listas. Proposta completa (como se aprende, a frase partida passo a passo, campos do Criador): `DESIGN.md`, seção 5.
- **Frase decifrada e missão (decidido em 05/11/2026):** nas missões principais, pelo menos, a frase do Decifrar está ligada diretamente à missão do salto: pode ser o título ou o tema. Ela dá o ponto de partida, e a missão seguinte dá a continuidade.
- **O Muro (decidido em 06/11/2026):** um texto grande, traduzido em cada uma das línguas, que vai crescendo ao longo do jogo. **O texto do Muro é a conta da IA** (o registro de mira), uma linha por missão. **O Muro fica em Port Halden, no Viaduto Leste** (escolha do Claude a pedido do autor), onde os Riscadores já riscam no Prólogo. **É um easter egg interno, opcional** (quase uma missão secundária que vai do começo ao fim do jogo): amarra o jogo, mas **não** é o que liga uma missão à próxima. A ligação entre missões continua com as frases decifradas próprias de cada missão, e os pontos de salto podem estar em qualquer lugar.
- **Falar com a IA (ideia do autor para o endgame):** numa parte do final, o jogador precisa se comunicar com a IA nessas línguas. **A conversa do fim é com a IA do Lime** (confirmado em 08/11/2026). **Por que em código (escolha do autor, a desenvolver):** no Lime, onde tudo é um instante, a IA não tem mais a fala comum (falar exige um antes e um depois) e só sobra o núcleo dela; a fala não quebra no horizonte, onde tudo funciona por dentro; por isso as mensagens do Lime são códigos, e só dá para responder no mesmo formato. Assim o uso das línguas deixa de ser só passivo (ler) e vira ativo (escrever).
- **Itens:** todo item tem um número de usos, de consumível (1 uso por item) a vários usos. Dois tipos: os do personagem (cada um começa com o seu conjunto inicial) e os encontrados nas missões. Um ou outro item é exclusivo de um personagem; via de regra, os itens também se encontram jogando. A Foto da Família é um item.
- **O designer de mecânicas pode mudar os dados e equilibrar o jogo** (números, marcas, itens, regras). História e lore continuam do autor.
- **Eixo X, radiação (decidido em 05/11/2026):** o epicentro da radiação são as **casas dos personagens**. Em algum momento eles passam a ser procurados por isso (ligação possível com o Instituto de Física). A imagem da luz azul com uma espécie de acelerador fica **escondida no subsolo da Atlantic Tower**.
- **Foco agora (06/11/2026):** **Eixo X e as mecânicas**, e **a lore que vem do Eixo Z**. O **Y fica para depois**: é importante e vai ter peso na lore para o jogo funcionar bem, mas não é o foco agora. Sem tarefas grandes em paralelo (gastam muito): uma coisa de cada vez, com o autor.
- **Domus (confirmado em 05/11/2026):** cruzou o horizonte do buraco negro; vista de fora, parece parada; a "estrela que observa" é luz. Ideias do autor sobre a missão, o loop da IA, o sinal e os 26.700 anos: aba História, "A missão da Domus e o nó".
- **21h47 é a hora de bordo em que a Domus cruzou o horizonte.** Por isso tudo em Port Halden acontece às 21h47.
- **Quem fala do Lime é a IA da Domus** (decidido). As mensagens e os códigos são dela.
- **Os personagens do X não são antepassados da tripulação** (decidido em 07/11/2026). Por que esses 9 importam para a história está em aberto; se a resposta não precisar da radiação nas casas deles, essa decisão antiga pode mudar.
- **Em aberto:** o objetivo da missão da Domus, o que a IA quer (avisar, chamar ou ambíguo), por que os 9 personagens importam.

## Jeito de fazer
- **Lore nova se faz com o autor, aos poucos:** perguntar o que ele já pensou e partir do texto dele; propor pouco de cada vez (uma ideia, duas ou três opções) e esperar a resposta. Nada de documentos grandes de lore inventada de uma vez.
- **Frases importantes das línguas são feitas a dois:** o `linguista` monta a escrita e a tradução, e o `guardiao-da-lore` confere se a frase combina com a lore (e não responde nada em aberto). Só depois vão ao autor.
- **Slow burn em toda missão:** começa na rotina; o estranho entra aos poucos e as pessoas tratam como incômodo do dia a dia ("foi ver a praça", "deve ser gás"), não como apocalipse. O que é pesado chega com o relógio ou com a investigação; sobrevivência total só perto do clímax. Nada de frase de efeito anunciando o perigo.
- **Nada pode lembrar o Brasil, nem um pouco.** Tudo é americanizado (nomes, instituições, costumes, jeito de falar).
- **Sem anos 80 por enquanto:** nenhuma data ou evento passado nos anos 80 (o incêndio da Delancey St. e o "1987" foram tirados).
- **Eixo X é sobrevivência**, não investigação: comida, abrigo, gente para proteger, chegar vivo ao fim da noite.
- **Telas sem rolagem**, texto em pedaços (um parágrafo por vez, digitado, com "Continuar ▸"), no celular e no PC.
- **Menus intocados:** a galáxia animada fica nos menus; artes vão para dentro das missões, mapas e retratos.
- **Vozes à moda antiga:** nada de IA lendo o texto. Fala breve gravada por personagem (`audio/barks/`, `ferramentas/gerar_barks.py`) + balbucio (`js/vozes.js`, PERFIS). NPC novo precisa dos dois.
- **Mapa de Port Halden** (`js/cidade-x.js`): catálogo fixo, conhecimento por personagem. Missão nova do X precisa de entrada em `LIGACOES_X`.
- **KOSMOS 3D (em estudo, 10/11/2026):** o autor quer pensar numa versão 3D. **Câmera isométrica (decidido)**, no jeito de Fallout 1 e 2 e Neverwinter Nights: o 3D é o palco; texto, Decifrar e diálogos seguem em painéis. **A intro também fica só na câmera do jogo, sem planos de cinema (decidido em 30/12/2026).** O teste técnico (sala no Godot, personagem com esqueleto e animação) fica fora do repositório, em `Desktop\godot-teste`, só no PC. **Primeira cena em 3D: a intro na Domus, com os astronautas dentro da nave (decidido)**, antes do Prólogo no X. **A intro é assistida e depois jogada (decidido em 30/12/2026):** o lançamento se assiste, com o texto em painéis sobre o 3D; depois o tempo salta (a bordo, só semanas ou meses), e o jogador anda pela nave perto do anel, como o protagonista do Z, pouco antes de ela congelar (decidido em 30/12/2026). O endgame retoma perto de onde a intro para. Falam tripulantes e a IA de bordo (decidido em 30/12/2026). A tripulação ainda é jovem perto do anel (decidido em 30/12/2026). Hoje essa intro é só um vídeo (`js/cinematica.js`); o que acontece nela ainda é lore a fazer com o autor (o `LUGARES.md` é rascunho). Próximas decisões, uma por vez: o que acontece na intro e o estilo de cada eixo (o motor é o Godot, decidido em 23/12/2026).
- **Cidade do X em 3D (decidido em 23/12/2026):** Port Halden montada no Blender a partir da foto da rua chuvosa de céu verde. Primeiro vira vídeo: um loop de 6 s para o palco e uma apresentação de ~20 s, com o rapaz do guarda-chuva andando. Depois fica jogável no **Godot 4.7**. A primeira rua é no **Centro, com a Atlantic Tower no fim** (o visual da torre é provisório). O projeto fica fora do repositório, só no PC: desde 31/12/2026, a rua está no projeto do jogo inteiro, `Desktop\godot-teste\kosmos-3d` (`godot\places\centro\`), e o `cidade-x` antigo ficou congelado com os arquivos do Blender. Assets grátis e **sem cadastro**: CC0 da Quaternius e da Kenney, texturas do Poly Haven (nada da coleção Hidden Alley) e o que o autor baixar do Max Hay. O método é o do artifact "Claude Blender Workflow": nada modelado do zero, teste a cada etapa, checagem de segurança, tempo de render avisado antes. A cena não mostra datas, porque o ano de Port Halden (2072) ainda é só "para considerar".
- Não procurar arquivos do autor pelo disco sem pedir.

## KOSMOS 3D: how we build (30/12/2026)
**The full game is made in 3D (decided 31/12/2026).** The author asked for it: "Now we need to develop a full game on
this. Mechanics, plot, graphics, etc." Story, missions, places and NPCs keep living in the web files and the Criador. A
3D scene uses them by id and never keeps its own copy. The game is one Godot project outside the repo, on the PC
only: `Desktop\godot-teste\kosmos-3d` (since 31/12/2026; its `PLAN.md` says what is where and how to run the bots).
The older `cidade-x` and `domus-intro` projects are frozen.
- **The path (approved 31/12/2026):**
  1. a first complete stretch in gray: the Domus intro, then the Prologue X in Port Halden, with the core systems
     working;
  2. the look for that stretch, chosen with the author;
  3. then mission by mission: X, then Y, then Z and the Lime.

  The plot is decided along the way, one question at a time, when a mission needs it.
- **The Domus look is concept art** (chosen by the author on 31/12/2026, over a blue hologram). The reference art made
  in Flow is in `Desktop\godot-teste\arte-flow`, with every prompt in `LIST.md`.
- **The order of the build (decided 01/01/2027):** environments first, built properly in Blender (modeled and
  textured from the Flow art and free assets, not assembled from code boxes): the whole Domus (Z) and the whole of
  Port Halden (X) before everything, the medieval Y after. Then the characters (each with their own face and body,
  no defects), then the props. The first piece is the Domus control room at full size, in
  `kosmos-3d\blender\domus\comando\`.
- **Agents (`.claude/agents/`), one at a time:**
  - `game-architect` plans each new 3D system, keeps the 3D reading the web data and reviews Godot code.
  - `asset-pipeline` finds and downloads free assets with no sign-up, audits every download (security and
    license) and moves assets from Blender to Godot.
  - `tech-artist` handles shaders, light, rain, fog, renders, and fps and VRAM on the GTX 1650. It states the render
    time and waits for the author's OK.
  - `level-designer` lays out walkable places from the existing places and missions, readable from all four camera
    sides.
  - `godot-qa` imports the project, runs the scripted tests and checks screenshots, fps and draw calls. It reports
    and never fixes.
- **Downloads and tutorials (decided 30/12/2026):** anything free that makes the game look good and play well can be
  downloaded without asking each time, from trusted sources and with the security audit. Nothing the author has to
  buy or pay for, and no sign-up. YouTube tutorials (making games with Claude, Godot, Blender) are welcome when a step
  needs them.
- **The older agents keep their jobs in 3D:** `guardiao-da-lore` for lore, `designer-de-mecanicas` for numbers,
  `editor-de-texto` and `linguista` for signs and on-screen text.
- **Order for a new 3D piece:**
  1. `level-designer` plans it;
  2. `asset-pipeline` brings the pieces;
  3. the piece is built;
  4. `tech-artist` sets the look;
  5. `godot-qa` tests it.

  The author approves the plan and every final render.
