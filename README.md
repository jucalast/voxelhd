# VoxelHD

Jogo voxel estilo Minecraft que roda no navegador, em **WebGL2 puro** (sem engine, sem dependências).
Texturas 32×32 (o dobro do original) com relevo real, sombras, ciclo dia/noite, clima, vegetação ao vento,
inventário com fabricação e mundos salvos no próprio navegador.

## Como rodar

- **Online:** o deploy está no GitHub Pages deste repositório.
- **Local:** `npm start` (ou `python -m http.server 8080`) e acesse `http://localhost:8080`. Como os scripts são clássicos
  e o worker vai em `Blob`, abrir o `index.html` com duplo clique também deve funcionar na maioria dos navegadores.

Requer um navegador com WebGL2 (Chrome, Edge, Firefox, Safari recentes).

## Controles

| Ação | Tecla / gesto |
|---|---|
| Mover / correr / pular | `WASD` / `Shift` / `Espaço` |
| Voar | `F` (Espaço sobe, Shift desce) |
| Quebrar / colocar | segurar clique esquerdo / clique direito |
| Escolher item | `1`–`9` ou roda do mouse |
| Disparar arma / arremessar | clique esquerdo (segurar na metralhadora e nas armas absurdas) |
| Mirar (zoom, luneta na sniper; trajetória nos arremessáveis) | segurar clique direito com a arma na mão |
| Recarregar / lanterna acoplada | `R` / `X` |
| Inventário e fabricação | `E` |
| Modo criativo ↔ sobrevivência | `G` |
| Clima | `C` |
| Tempo: pausar / +1 h | `T` / `Y` |
| Sombras / HUD / som | `B` / `H` / `M` |
| **Qualidade** (Auto → Baixa → Média → Alta) | `O` (ou botões no menu) |
| Distância / campo de visão | `+` `−` / `,` `.` |

### No celular (só a barra de itens aparece na tela)

| Gesto | Ação |
|---|---|
| Arrastar no **lado esquerdo** | andar (joystick invisível); arrastar bem longe = correr |
| Toque no lado esquerdo | pular · **toque duplo** = voar/pousar (voando, o corpo segue para onde você olha) |
| Arrastar no **lado direito** | olhar em volta |
| **Tocar** no lado direito | colocar bloco **onde está o dedo** |
| **Segurar** o dedo sobre um bloco | quebrar (a barra de progresso aparece sobre o dedo; deslizar muda o alvo) |
| Tocar num item da barra | escolher · **tocar de novo** no item escolhido = inventário · **segurar** = menu de pausa |

A mira é o dedo, não o centro da tela. Clima e modo criativo ficam em Opções e no inventário; na primeira vez
aparece um cartão com essas dicas.

## Mundo

- **Biomas** (temperatura × umidade): planície, floresta (árvores e samambaias bem mais densas), deserto (areia, arenito e cactos) e neve (picos nevados também).
- **Cavernas:** túneis e salas por ruído 3D (~7% do subsolo), com a superfície preservada. Minérios aparecem nas paredes.
- **Luz do céu por face:** cavernas e áreas cobertas escurecem de verdade; lanternas e fogueiras iluminam.
- **Blocos novos:** Neve e Cacto.
- **Luz de bloco propagada:** lanternas, fogueiras e fornalhas iluminam por inundação (alcance de 7 blocos, atravessa bordas de chunk e é barrada por paredes), sem limite de fontes.
- **Água que flui:** oceanos e lagos são fontes; ao escavar ao lado, a água cai, se espalha até 7 blocos com nível decrescente, contorna obstáculos e seca quando perde o suprimento (a água corrente não é salva; buracos escavados voltam a fluir ao recarregar).
- **Animais:** ovelhas, porcos e galinhas (caixas coloridas) nascem de dia na grama, passeiam, desviam de penhascos e água, pulam degraus de 1 bloco e fogem quando atacados. Atacar = segurar o botão de quebrar (ou segurar o dedo no celular). Soltam lã, carne crua (assável na fornalha) e pena.

## Jogo

- **Durabilidade:** ferramentas se desgastam ao quebrar blocos duros (madeira 40, pedra 90, ferro 180, diamante 600 usos), com barra no slot e aviso ao quebrar. A durabilidade é preservada ao mover, dividir, devolver e salvar.
- **Itens no chão:** blocos quebrados soltam o item, que cai, gira e é atraído quando você chega perto. Pilhas próximas se juntam; com o inventário cheio o item fica no chão. Somem após 5 minutos e não são salvos com o mundo.

## Interface

Menus e inventário usam as texturas do próprio jogo (madeira, pedra, grama) para ter visual de jogo.

- **Menu:** Jogar/Continuar, Mundos, Opções e Controles. No celular as telas se adaptam.
- **Opções:** sensibilidade, campo de visão, volume, distância de renderização, qualidade, sombras,
  balanço da câmera e FPS na tela — tudo salvo no navegador.
- **Inventário (`E`):** 27 slots de mochila + 9 da barra rápida, pilhas de até 64 (ferramentas não empilham).
  Clique pega/solta, botão direito divide ou coloca 1, `Shift`+clique move rápido, `1`–`9` sobre um slot troca
  com a barra. Tooltips com dureza, ferramenta ideal e nível exigido.
- **Fabricação:** receitas em cartões por categoria, com detalhe dos ingredientes, exigência de bancada/fornalha
  por perto e botão "Máx.". O modo criativo ganha uma paleta com busca e lixeira.

## Qualidade e desempenho

O menu tem **Auto / Baixa / Média / Alta**. Cada preset ajusta resolução de render, tamanho do mapa de sombras,
passos do parallax, autossombra e distância de renderização. No modo **Auto** o jogo escolhe o preset pelo
aparelho e **reduz a resolução em tempo real** se o FPS cair abaixo de 40 (e devolve quando há folga).
A escolha fica salva no navegador.

Medido em um notebook de 4 núcleos (1366×591), em ms por quadro: Alta ≈ 12, Média ≈ 9, Baixa ≈ 6.
O custo é dominado por pixels, por isso a resolução dinâmica é a principal alavanca.

Arquitetura de desempenho: geração de terreno e malha em **Web Workers**, *greedy meshing* com AO embutido,
vértice de 8 bytes, *texture array*, *frustum culling* por seção, *streaming* de chunks, origem flutuante,
mapa de sombras reaproveitado entre quadros e buffers reutilizados (sem alocação por quadro).

## Estrutura do projeto

```
index.html          marcação da página e ordem de carregamento dos scripts
js/models.js        blocos 3D (caixas), móveis, portas, revestimentos: makeModels() é compartilhada com o worker
css/style.css       estilos base (HUD de depuração, mira, toque, erro)
css/gui.css         tema de jogo: painéis de madeira, botões de pedra, slots, menu, inventário
js/
  errors.js         captura de erros globais (mostra mensagem em vez de tela preta)
  config.js         constantes do mundo e tabela de blocos (BLK)
  worker.js         Web Worker: terreno + greedy meshing (serializado em Blob)
  textures.js       texturas procedurais 32px + mapas de normal/altura
  theme.js          transforma as texturas do jogo em fundos da interface (--tx-*)
  mathutil.js       matrizes e vetores
  gl.js             contexto WebGL2, compilação de shaders, perda de contexto
  shaders.js        GLSL e programas (mundo, sombra, água, céu, fumaça)
  gl-resources.js   texturas na GPU, mapa de sombras, VAOs auxiliares
  workers-pool.js   pool de workers
  world.js          chunks, streaming, malhas
  audio.js          som sintetizado (Web Audio)
  items.js          itens, ferramentas, receitas e ícones
  inventory.js      modelo do inventário: 36 slots, pilhas de até 64, durabilidade, migração de saves
  ui.js             barra rápida, avisos e janela de inventário (arrastar e soltar, fabricação, criativo)
  player.js         física, colisão, raycast
  storage.js        menu, mundos salvos (IndexedDB), autosave
  input.js          teclado/mouse, clima, quebrar e colocar
  touch.js          gestos de toque (joystick invisível, tocar/segurar com mira no dedo)
  settings.js       presets de qualidade, resolução dinâmica e opções do jogador
  menu.js           telas do menu (principal, mundos, opções, controles)
  sky.js            céu e iluminação
  camera.js         frustum culling e matriz de luz
  drops.js          itens soltos no chão: física, coleta e renderização
  fluids.js         água que flui (fontes, nível 1-7, secar)
  mobs.js           animais: IA, combate, geometria e renderização
  main.js           loop principal de renderização
tests/run.js        testes (estrutura, worker, luz, água, animais, inventário, toque, qualidade, persistência)
tools/stamp.js      grava ?v=<hash> nos scripts/CSS do index.html (evita HTML novo com JS antigo do cache)
```

Os scripts são clássicos (sem `import`) e compartilham o escopo global na ordem do `index.html`, o que evita as
restrições de módulos ES em `file://`. O worker é serializado em `Blob` pelo mesmo motivo.

## Lajes, escadas e utilitários

- **Blocos parciais** (ids 42–89): laje (baixo/cima) e escada para 8 materiais (tábuas, pedregulho, tijolos de pedra, mármore, mogno, tijolos, ardósia, arenito). Colisão exata, raio de mira exato, degrau automático de meio bloco. A laje vai para cima se você clica na metade de cima; a escada sobe na direção do olhar. O mesher usa posições em **meias-unidades** (vértices ×2; o vertex shader divide por 2).
- **Itens**: espadas (madeira→diamante, mais dano e gastam durabilidade), bússola (direção, coordenadas e origem), relógio (hora), balde (pega e solta água fonte), chave, taça e coroa.
- **Materiais**: mármore, coluna, ardósia, carpete real, blocos de ouro/ferro/diamante, mogno, vitral.
- **Portas** (ids 90–97, item 131): clique para abrir/fechar; colisão exata; concreto branco/grafite (98, 99).

## Blocos 3D modernos (js/models.js)

Móveis, eletros, portas, janelas e luminárias são **blocos compostos por caixas** desenhadas em **centímetros reais** (resolução de 1/64 de bloco ≈ 1,6 cm; vértices de 16 bits numa passada própria), com colisão e mira exatas. Nada é uma folha de papel: portas têm batente com a profundidade da parede, folha recuada e maçaneta nos dois lados; armários têm rodapé recuado, portas, puxadores e tampo com beiral; a pia tem cuba de inox escavada no tampo.

- **Revestimentos (cubos)**: 10 pisos (porcelanato branco/cinza/Carrara/Marquina, vinílico carvalho/nogueira/cinza, cimento queimado claro/escuro, deck) e 12 paredes (gesso liso em 6 cores, tijolinho branco, ripado carvalho/nogueira, revestimento 3D, cobogó vazado). Pisos têm forro branco por baixo.
- **Medidas reais** (pesquisa): bancada 90 cm × 60 cm de profundidade com tampo de 3 cm e beiral, armários suspensos de 33 cm a 1,5 m, geladeira 90×180×70, cooktop de 60 cm com 3 cm de espessura, sofá de 3 lugares com assento a 43 cm, mesa a 75 cm, cadeira com assento a 45 cm, cama com estrado de 35 cm e colchão de 25 cm, vaso com assento a 41 cm, TV 43" de 96×54 cm, abajur/lâmpadas/torneira em escala. Frentes sem puxador (perfil gola), acabamentos canelado, bouclé, couro, veludo, palhinha, travertino, terrazzo e concreto aparente.
- **Cozinha**: armários baixo/aéreo/torre/gaveteiro/pia em branco, carvalho e grafite; fogão com forno e cooktop, torre de forno + micro-ondas, geladeira inox, máquina de lavar, coifa e duto, torneira, tampos de quartzo/granito.
- **Sala, quarto, banheiro**: sofás modulares (meio, pontas, cantos) em 3 tecidos, poltronas, mesas (inteira/canto/meio), cadeiras, racks, TVs (ligadas emitem luz), estante, camas (cabeceira + pé), criado-mudo, guarda-roupas, vaso, cuba, chuveiro, banheira modular, espelhos, quadros, tapetes, plantas.
- **Iluminação interna realista**: a luz do céu é propagada (céu aberto = 8, cai 1 por bloco ao entrar por janelas e portas; lajes e paredes barram), então os cômodos têm gradiente a partir das janelas e ficam escuros no fundo; à noite, com as luzes apagadas, só resta o luar e o brilho das TVs. Luz dinâmica de lâmpada não atravessa parede. Tecla **`L`** apaga/acende todas as luzes ao redor (raio 40); **`K`** alterna só as luzes diretas (spots, plafons, pendentes), deixando as indiretas (sancas de LED, abajures, arandelas, luminárias de piso).
- **Luz**: spot embutido, plafon, pendente (2 blocos), abajur, arandela, luminária de piso: iluminam de verdade (luz branco-quente).
- **Portas e vidros**: portas de carvalho, branca e de vidro com esquadria preta (2 blocos, abrem com clique); janela, vidro fixo (base/meio/topo) e montante.
- **Usar (js/interact.js)**: clique direito ou esquerdo, inclusive no modo criativo, na **frente** do móvel (`Shift`+clique quebra ou coloca ao lado). Portas abrem em qualquer face; **portas novas são duplas, 2 de largura × 3 de altura**. Spots, plafons, pendentes, abajures e arandelas ligam/desligam; TVs ligam; fogão e cooktop acendem as bocas (emissivas) e **assam carne crua** na mão (forno e micro-ondas também); armários, gaveteiros, geladeira, guarda-roupa, rack, estante e criado-mudo **guardam itens** (27 slots, salvos com o mundo; o conteúdo cai ao quebrar); sofás, poltronas, cadeiras e banquetas **sentam** (qualquer tecla de movimento levanta); cama **pula a noite**; torneira enche o balde; vaso e máquina de lavar têm som. Mesas e balcões valem como **bancada**; fogão, cooktop, forno e micro-ondas valem como **fornalha** para as receitas.
- **Como colocar**: a frente do móvel gira para você; itens de parede (quadros, espelho, TV de parede, arandela) grudam na face clicada; peças altas ocupam 2 blocos e saem inteiras ao quebrar. No modo criativo (`E`) a paleta tem abas por categoria.
- **Dados**: ids 200+ (os blocos usam `Uint16Array`); texturas novas em `js/textures-modern.js` (camadas 51+, ordem definida em `models.js`); cubos em oitavos de bloco (8 bytes/vértice) e móveis em 64avos (16 bytes/vértice). Os ids dos móveis são **congelados** (`FROZEN` em `models.js`): nunca reordene nem apague chaves; itens novos entram no fim e mundos salvos continuam válidos.

## Mundo "Mansão Moderna" (no banco, não no código)

A mansão **não é gerada pelo jogo**. Ela é um save comum (`worlds/mansao-moderna-v3.json`: seed + edições de blocos) montado por `node tools/build-mansion-world.js [seed]`
(projeto em `tools/mansion-gen.js`). No primeiro acesso o jogo importa o arquivo para o IndexedDB (`importBundledWorlds`, uma vez por navegador) e abre esse mundo; depois ele é editável e salvo como qualquer outro.

Casa moderna de 2 andares com paredes de vidro, concreto branco/grafite e madeira: sala (sofá, TV, mesa de centro), jantar (mesa e cadeiras), cozinha (balcões, ilha, fogão, geladeira), escritório, banheiro (banheira), despensa,
2 quartos com cama/guarda-roupa/escrivaninha, biblioteca/lounge, terraço com braseiro, **piscina**, garagem, jardim com muro e portão, e um **porão** com cinema, adega, sala de jogos e o **COFRE**
(sala de blocos de ferro com ouro e diamante; porta no fundo do porão, à direita de quem desce a escada da despensa). Todas as portas abrem e fecham ao clicar.

## Mundo "Apartamento Moderno"

Segundo mundo embutido (`worlds/apartamento-moderno-v2.json`, gerado por `node tools/build-mansion-world.js 2024 apartamento` a partir de `tools/apartment-gen.js`): apartamento de ~160 m² num andar elevado de um prédio, com corredor de acesso (você nasce diante da porta de entrada), hall com aparador e espelhos, sala com TV na parede ripada, sofá, tapete e mesa de centro, jantar com pendentes, cozinha em linha (geladeira, fogão com coifa, pia, micro-ondas), quarto casal com cama, criados, arandelas e guarda-roupa, escritório com estante, banheiro com box, lavanderia e varanda com sofá e mesa. Portas duplas 2×3 e fachada de vidro piso a teto. Tudo funciona como na mansão (clique usa os móveis).

## Mundo "Apartamento Aconchegante"

Terceiro mundo embutido (`worlds/apartamento-aconchegante.json`, `node tools/build-mansion-world.js 2024 aconchegante`, gerador `tools/apartment2-gen.js`), estilo japandi: piso de carvalho, travertino no hall e banheiro, terrazzo na cozinha, parede da TV canelada, sofá bouclé de 4 módulos, poltronas cognac, cortinas de linho, tapetes, plantas e luz quente (pendentes, abajures, arandelas). Cozinha com armários canelados, ilha verde-sálvia e banquetas; jantar com cadeiras de palhinha; quarto king com banco e guarda-roupa; banheiro com banheira de 2 m sob a janela; varanda com poltronas e plantas. Abra com `?mundo=aconchegante`. Começa só com luz indireta (sancas de LED, abajures, arandelas e luminárias de piso); `K` acende as diretas. Em **Mundos**, o botão **Restaurar** (clique duas vezes) devolve um mundo embutido ao projeto original.

## Mundo "Loft de Tijolos"

Quarto mundo embutido (`worlds/loft-de-tijolos-v2.json`, `node tools/build-mansion-world.js 1337 loft`, gerador `tools/loft-gen.js`), feito a partir de imagens de referência: tijolo aparente vermelho, forro de madeira com vigas escuras, piso de nogueira, **lanternas penduradas por corrente** (e de mesa) que emitem luz e brilham com o bloom, tapete persa 3×3, cama king e sofá de veludo verde, estantes de 3 m com livros e hera, computador antigo, gato, banheiro de azulejo azul com banheira sob a janela, cozinha de carvalho com ilha e a **cidade ao pôr do sol** vista pelas janelas (prédios claros com janelas, ruas e antenas). Abra com `?mundo=loft`; começa às 17h30. Use `V` para alternar o visual cinematográfico (bloom, raios de luz, tons quentes) e `Y` para mudar a hora.

Peças novas em `js/models.js` (ids no fim da lista): `tijolo_r`, `azulejo`, `forro_c`, `forro_n`, `lanterna_p` (2 blocos), `lanterna_m`, `lanterna_c` (sobre criado-mudo), `cama_c_v`/`cama_p_v`, `tapete_p00`..`tapete_p22` (as 9 fatias do tapete: `I` = coluna, `J` = fileira), `gato`, `computador`, `hera`. Texturas em `js/textures-modern.js` (`tijolo_r`, `azulejo`, `lant` emissiva, `rg00`..`rg22`).

## Mundo "Loft Industrial"

Quinto mundo embutido (`worlds/loft-industrial-v6.json`, `node tools/build-mansion-world.js 1337 industrial`, gerador `tools/loft2-gen.js`), reprodução de uma imagem de referência em proporção: sala de pé-direito duplo (8 blocos), piso de concreto polido, forro de tábuas com vigas escuras e spots, parede de concreto escuro com prateleiras flutuantes de nogueira e fita de LED (livros, plantas, hera), TV de 2,4 m e rack baixo com nichos, janelas altas (6 blocos) de esquadria preta com montantes e bandeira sobre peitoril de tijolo, coluna de tijolo cinza com lareira acesa elevada, pilares de tijolo vermelho, sofá grafite em L com almofadas e manta, pufe, tapete creme com losangos, mesa de centro de nogueira e aço, mesa lateral, gato, duas lanternas de gaiola em correntes longas, mezanino com guarda-corpo de vidro e escada de aço, cozinha escura com ilha de mármore preto e LED, banquetas e pendente linear. As janelas ficam a leste e o mundo abre às 6h30 (relógio parado, tempo bom): o sol baixo entra de frente e desenha sombras longas no tapete. Abra com `?mundo=industrial`.

Peças novas: `conc_pol`, `conc_esc`, `tijolo_g`, `jl_{b,m,t}{,L,R,LR}` (janela de loft), `lareira_e`/`lareira_d`, `prat_led`, `prat_livros1/2`, `prat_planta`, `prat_vaso`, `prat_hera`, `tv_xl`, `rack2_f`/`rack2_n`, `sofa2_*`, `pufe2_t`, `pufe2_manta_t`, `tapete_losango`, `mesa2_a`/`mesa2_b`, `mesa_lat2`, `gato_t`, `lanterna_g`, `corrente`, `degrau_aco`, `guarda_vidro`, `ilha_m`, `banqueta2`, `pendente_lin`, `cafeteira`. Peças com "_t" já trazem o tapete embaixo (um bloco só comporta uma peça). Peças grandes (TV, mesa) usam caixas que saem do bloco, como permite o formato dos móveis.

## Metrópole Retomada (mundo "Chalé na Neve + Praia + Cidade + Metrópole", `worlds/chale-na-neve-v11.json`)
Gerada por `node tools/build-metro.js`, que lê o v10 e grava o v11 (mundo novo: quem já tinha o v10 salvo continua com ele).
Fica na área plana a oeste da Cidade Abandonada (x -60..49, z -80..69; marcador "Metrópole Retomada" no mapa). É um centro de
cidade grande tomado pela natureza: avenida-cânion norte-sul com asfalto rachado, canal de água e mato alto; árvores crescendo na
rua e nos telhados; carros e ônibus enferrujados; barricada com arame farpado; dois viadutos de concreto (um quebrado no meio)
com hera pendurada; cortiços de tijolo com escadas de incêndio de ferro, torres de concreto de até 14 andares com a fachada vazada,
prédio clássico de pedra e estacionamento de andares abertos (com carros). Cada prédio tem escada interna em ziguezague, pisos
velhos com mato e hera no teto, entulho e armários com loot; a área é zona de zumbis.

## Cidade Abandonada (mundo "Chalé na Neve + Praia + Cidade", `worlds/chale-na-neve-v10.json`)
Gerada por `node tools/build-city.js`, que lê o `chale-na-neve-v8.json` e grava o v10 (mundo novo: quem já tinha o v9 salvo continua com ele, e o v10 entra como outro mundo). Fica na planície plana a leste da praia (x 290..469, z −545..−416), e o mundo começa na entrada da avenida.
- **Ruas:** avenida leste-oeste e duas ruas, com calçadas, faixa amarela e faixas de pedestre. Parte do asfalto virou *Asfalto rachado*, parte da calçada *Calçada quebrada*, e há mato e cascalho rompendo o piso.
- **Prédios, todos mobiliados:** supermercado, prédio de 5 andares (10 apartamentos), lanchonete, oficina, delegacia com arsenal, posto de gasolina, praça, igreja, hospital de 2 andares e 7 casas.
- **Abandono feito com itens e blocos próprios (não com cubos comuns):**
  - **Veículos** (objetos de vários blocos): engarrafamento parado na avenida e nas ruas com carros de cinco cores, queimados, sem rodas, de capô aberto, táxis, vans, picapes e ambulâncias; ônibus largado com o para-brisa trincado; caminhão militar tombado na barricada.
  - **Mobiliário urbano:** postes de luz (alguns caídos), postes de madeira com fios e transformador, semáforos apagados, placas de PARE / de rua / de risco / VENDE-SE, hidrantes, lixeiras (de pé e tombadas), caçambas, cones, barreiras de concreto, cavaletes com fita, orelhões, abrigo de ônibus quebrado, alambrados (inteiros e rasgados) em volta do estacionamento, outdoors rasgados e carrinhos de supermercado.
  - **Sujeira:** pilhas de pneus, sacos de lixo, entulho, colchões velhos, cercas quebradas e manchas de óleo espalhados pela cidade e dentro das casas.
  - **Paredes envelhecidas:** o gerador troca todo material novo pelo mesmo material já gasto (concreto sujo com escorrido de água, reboco manchado, tijolo encardido, tinta desbotada, trechos queimados, algas na base), em manchas grandes e não em blocos soltos; também há hera, pichações ("FUJA", "SOS", X vermelho de casa marcada), cartazes de procura-se rasgados, rachaduras, manchas de infiltração e tábuas pregadas nas janelas.
- **Loot:** armários, geladeiras e estantes com comida, munição, granadas, molotovs e armas. As melhores armas estão no arsenal da delegacia e na guarita militar.
- **Zumbis:** dentro da cidade (`world.zones`) nascem até 14, de dia e de noite, no nível do jogador.

## Objetos urbanos de vários blocos (`prop()` em `js/models.js`)
Carros, ônibus, postes, semáforos etc. são **um item só** na paleta (categoria **Cidade**) que ocupa vários blocos:
- O objeto é desenhado inteiro em centímetros (`x` leste, `y` cima, `z` sul; frente em `+z`) e `prop()` o corta em peças de 1 bloco, uma por célula ocupada, nas 4 rotações. Cada peça é um modelo comum, então colisão, mira, luz e desenho funcionam bloco a bloco (dá até para subir no capô de um carro baixo).
- Um clique coloca todas as peças, girando a frente para o jogador (precisa de espaço livre; senão avisa); quebrar qualquer peça remove o conjunto e solta 1 item (`placeProp` / `removeProp` em `js/input.js`). O ícone mostra o conjunto inteiro (`modelIcon` em `js/items.js`).
- No mapa, o gerador põe o conjunto com `propBox` / `propAt` (`tools/build-city.js`) e o teste confere que nenhum objeto fica cortado ao meio.
- **Blocos e adesivos novos da categoria Cidade:** Asfalto rachado, Calçada quebrada, Concreto sujo, Concreto com musgo, Reboco manchado, Tijolo encardido, Tintas desbotadas (vermelha, amarela, azul), Parede queimada, Azulejo sujo, Reboco caído, Parede mofada, Entulho, Tapume; adesivos de parede (pichações, cartaz, rachadura, infiltração, teia) e de chão (óleo).
- **Texturas** (`js/textures-urban.js`): tinta descascada e ferrugem em cinco cores, carro queimado, pneu, vidro trincado (furado, com teia de rachaduras), placas com letras, asfalto rachado, reboco caído, mofo, entulho, tela de arame, outdoor rasgado e os adesivos. São 35 camadas novas; o shader descarta pixels com alfa baixo, e é assim que o vidro quebrado e os adesivos ficam vazados.
- O limite de ids de modelos no worker subiu de 4096 para 8192 (`NID` em `js/worker.js`).

## Energia (estilo redstone) — `js/power.js`

Sistema construível de energia. **Condutores**: fio (no chão, acende quando energizado), interruptor de parede (clique liga/desliga), bateria (fonte sempre ligada), conduítes embutidos (concreto, forro, piso e tijolo com a mesma aparência dos blocos normais, para fiação escondida), corrente das lanternas, cabo do pendente, laje do mezanino com conduíte e a borda com LED. Condutores encostados (6 vizinhos) formam uma **rede**; ela está energizada se tiver interruptor ligado ou bateria. **Luminárias** (lâmpadas com versão ligada/desligada e peças com fita de LED — prateleiras, rack, armários, ilha, borda do mezanino) encostadas numa rede com interruptor ou bateria seguem a rede; redes sem interruptor nem bateria não mexem nas luzes (o clique manual continua valendo). O recálculo acontece quando um condutor ou uma luminária é colocado, quebrado ou alternado (`setBlock` → `powerChanged`). Peças na categoria **Energia** da paleta.

No **Loft Industrial** há 4 interruptores com fiação embutida, cada luz da casa em exatamente uma rede (há teste): **sala** (spots e lanternas, ao lado da porta), **prateleiras** (LED da estante e do rack, junto da parede da TV), **cozinha** (pendente, armários, ilha e LED da borda do mezanino, sobre a bancada) e **mezanino** (abajur, arandela e luminária de piso, na parede do quarto).

## Armas de fogo, arremessáveis e lanterna — `js/weapons.js`

Tudo sai da **bancada** (aba Armas), inclusive a munição:

| Item | Receita | Como funciona |
|---|---|---|
| Pólvora ×2 | carvão, areia, cascalho | ingrediente da munição e da granada |
| **Pistola** | 4 ferro, 1 tábua | semiautomática, pente de 15, dano 5, munição de pistola (12 = 1 ferro + 1 pólvora) |
| **Metralhadora** (fuzil automático) | 10 ferro, 3 tábuas, 1 ouro | automática (segure), pente de 30, ~10 tiros/s, munição de fuzil (10 = 1 ferro + 2 pólvora) |
| **Sniper** | 8 ferro, 2 vidros, 2 diamantes, 3 tábuas | pente de 5, dano 40, atravessa até 3 animais, **luneta 6×**, munição de sniper (4 = 1 ferro + 1 ouro + 2 pólvora) |
| **Escopeta calibre 12** | 6 ferro, 4 tábuas | 9 bagos por tiro, empurra o alvo, perde força com a distância, cartucho 12 (6 = 1 ferro + 1 pólvora + 2 fibras) |
| **Granada** ×2 | 2 ferro, 3 pólvora | quica, explode em 2,8 s (cratera menor que a da bazuca) |
| **Coquetel molotov** ×2 | 2 vidros, 2 fibras, 2 carvões | quebra ao bater, fogo de raio ~2,6 m por 8 s: queima capim e folhas, põe fogo nos animais (água apaga) e ilumina em volta. As chamas usam a mesma fórmula em pixels da fogueira e da lareira (32 px por metro, 9 quadros/s, 4 tons), 1–2 por bloco no chão, acendendo da borda para dentro e diminuindo ao apagar, com brasas e fumaça; animais em chamas e o chão depois de explosões grandes também pegam fogo assim |
| **Lanterna tática** | 2 ferro, 1 vidro, 1 ouro | clique liga/desliga um facho em cone (holofote no shader do mundo) |

- **Mira:** clique direito leva a arma ao centro da tela (alça e massa alinhadas), aproxima a imagem e reduz a dispersão; na sniper aparece a luneta (retículo, resto da tela preto). Sem mirar, a mira da tela abre conforme a dispersão (andar, pular e rajadas aumentam).
- **Coice:** cada tiro levanta a mira e a desvia um pouco para o lado (menos quando mirando).
- **Pente e recarga:** o pente fica salvo na arma (a barrinha do slot mostra as balas). `R` recarrega com a munição da mochila; com o pente vazio, atirar recarrega sozinho. No criativo a reserva é infinita.
- **Balas:** tiro instantâneo com traçante; atravessam capim e flores, estilhaçam vidro e soltam lascas do bloco atingido. Clarões de tiro e explosão iluminam o cenário (luz dinâmica).
- **Lanterna acoplada:** `X` liga um facho em qualquer arma de fogo.
- **Arremessáveis:** segure o clique direito para ver a trajetória prevista; cada arremesso gasta 1 (pilhas de 16).
- Na mão, todas aparecem em tamanho real (pistola de 20 cm, fuzil de 90 cm, sniper de 1,25 m com luneta e bipé, escopeta de 1 m, garrafa e granada de verdade).

## Zumbis e vida do jogador — `js/zombies.js`

- **Skin em resolução dobrada** (rosto 16×16, corpo 16×24×8): manchas em placas de ruído suave, órbitas fundas, boca torta escura com sangue escorrendo no queixo, um lado da cabeça ensanguentado, camisa bege com mancha no peito e barra esfarrapada, braços nus com mãos sujas de sangue, calça azul-marinho com rasgo na coxa. Pose torta: tronco curvado, um braço esticado e o outro caído (lado sorteado), cabeça inclinada.
- **Relevo na skin** (só onde faz sentido): cada pixel da skin tem uma altura (camada de 1 texel). **Para dentro:** olhos e órbitas (em degraus), boca aberta, feridas abertas na cabeça e nos braços, furos rasgados na camisa e os rasgos da calça (coxa direita e joelho esquerdo, com a borda desfiada); **para fora:** a camisa, que fica por cima da pele e da calça (a barra esfarrapada forma um degrau), e o toco da manga. O resto é liso. Iluminado de verdade (normal de cada face + sol/lua + facho da lanterna vindo da câmera), então os afundados fazem sombra. Os trechos lisos viram retângulos grandes (~9 mil vértices por zumbi); a mais de 16 m usa a malha lisa.
- **Três estilos** (sorteados ao nascer: 45% / 30% / 25%):
  - **Homem** — pele pálida se decompondo, camisa bege encardida, calça jeans clara.
  - **Mulher** — cabelo comprido escuro e embaraçado com sangue (caixas de cabelo com relevo nas mechas: topo, franja, laterais até o ombro e comprido nas costas), blusa vinho rasgada com decote, saia escura esfarrapada (barra recortada), pernas nuas com joelhos ralados, sapatilha vermelho-escura, lábios escuros.
  - **Podre** — crânio aberto com borda de osso e o **cérebro para fora** (caixa com relevo: giros saltados e sulcos fundos), um olho vazado (só um aceso), bochecha rasgada com os dentes à mostra, **costelas expostas** no peito aberto, osso do antebraço com músculo, farrapos verde-musgo, calça marrom toda rasgada, pele cinza-arroxeada.
- **Cada um ocupa o seu espaço:** colisão entre todos os bichos (círculos com o raio de cada tipo, só quando as alturas se cruzam): quem se sobrepõe é empurrado pela metade cada um, deslizando nas paredes sem entrar nelas; ninguém entra no jogador (o zumbi para a ~0,95 m, porque vem curvado com a cabeça para a frente).
- **Galeria "Bichos"** (botão no menu principal, `js/bestiary.js`): cada criatura em 3D girando (arraste para girar, roda para aproximar, botão Dia/Noite), com a skin aberta ao lado — zumbi, personagem, ovelha, porco e galinha.
- **Zumbis** nascem de dia e de noite, a 20–42 blocos, longe de lanternas e fogo (até 8 por vez à noite, 4 de dia e bem mais devagar; às vezes em dupla). Skin pixelada no esqueleto do personagem: pele podre verde-oliva com hematomas e sangue, órbitas escuras com **olhos brancos que brilham** (no escuro só se veem os olhos), boca aberta, camisa encardida e rasgada, calça escura com o joelho rasgado. Andam arrastando com os braços esticados e gemem.
- Perseguem o jogador até 30 blocos (mais rápidos de perto), pulam degraus e entram na água; batem com os dois braços (3 de dano, empurra).
- **Vivem de dia também:** o sol não queima. Só fogo de verdade (molotov, explosão) os incendeia; a água apaga.
- 20 de vida; **tiro na cabeça dá dano dobrado**. Soltam pólvora e às vezes munição.
- São iluminados por zumbi: luz ambiente + lanternas/fogo da célula + **facho da lanterna tática** + clarões de tiro/explosão.
- **Vida do jogador** (sobrevivência): 10 corações acima da barra; dano de zumbi, explosão perto, fogo do molotov e queda no vazio; borda vermelha ao apanhar e com pouca vida; regenera 1/2 coração a cada 3 s depois de 7 s sem dano. Ao morrer: tela "Você morreu!" e **Renascer** no ponto onde o mundo abriu (o inventário fica). No criativo não há dano.
- **Lanterna na chuva:** as gotas e flocos dentro do facho acendem (mesma regra das lanternas e do fogo), fora dele continuam quase invisíveis no escuro.

## Armas absurdas — `js/weapons.js`

Cinco armas (ids 140–144, aba **Armas** na paleta criativa e na fabricação; na bancada no modo sobrevivência). Não têm munição nem durabilidade: segure o clique esquerdo (ou o dedo) para disparar. O jogador não tem vida, então explosões só empurram.

- **Bazuca de foguetes** (6 ferro, 4 carvão, 1 diamante): foguete com rastro de fumaça que abre uma cratera de raio ~3 e arremessa animais. Atire no chão aos seus pés para dar um **rocket jump** de ~15 blocos.
- **Metralhadora de galinhas** (4 ferro, 8 penas, 2 ouro): 14 galinhas vivas por segundo. Quem é atingido sai voando; cada galinha, ao bater, vira uma galinha de verdade (até 100 animais no mundo).
- **Gancho de escalada** (3 ferro, 8 fibras, 2 gravetos): prende no bloco e puxa você enquanto o botão está apertado. Chegando lá, você fica pendurado; soltando, voa no embalo (estilingue). Num animal, puxa o animal até você.
- **Martelo do trovão** (1 bloco de ferro, 2 diamantes, 2 gravetos): raio do céu onde você mira (até 90 m), com explosão pequena, que salta para até 5 animais próximos e os lança para o alto.
- **Canhão de buraco negro** (4 diamantes, 1 bloco de ouro, 8 carvões): orbe lento que vira um buraco negro por 6 s. Ele cresce, devora blocos, suga animais em espiral (e puxa você; correndo dá para escapar) e termina numa explosão que devolve o que comeu.

Na mão, cada arma é um **modelo 3D em tamanho real** (caixas em metros, `GUN_MODELS` em `weapons.js`): bazuca de ~1,2 m no ombro, metralhadora de ~0,9 m com funil de milho e a galinha no cano, lançador de gancho de ~45 cm com carretel, martelo com cabo de 45 cm e cabeça de 30 cm, canhão de ~95 cm com bobinas e orbe. Em primeira pessoa a mão segura a empunhadura e o disparo dá coice; em terceira pessoa os dois braços apontam a arma para onde a cabeça olha (o martelo vai numa mão só). No chão e no inventário continuam os ícones.

Animais arremessados voam girando e quicam (`stepFlyingMob` em `mobs.js`); quem cai rápido demais (~7 blocos) se espatifa e solta o item, e a água amortece. Explosões quebram portas e móveis altos inteiros, derrubam o conteúdo dos armários e, no modo sobrevivência, ~18% dos blocos caem como item.

## Personagem — `js/avatar.js`

O jogador tem um personagem definido: cabelo castanho-escuro bagunçado com franja sobre os olhos, olhos grandes escuros, moletom preto com capuz, cordões e logo brancos e duas listras brancas no antebraço, calça cargo preta larga com bolsos laterais e tênis pretos de sola branca. A skin segue a disposição do Minecraft com o dobro de resolução (rosto de 16×16) numa textura de 128×192 pintada no código; a camada externa (cabelo, moletom, calça larga) é uma caixa um pouco maior com pixels transparentes, e o cabelo tem mechas 3D por cima. Aparece em terceira pessoa (`P` / `F5`), com o corpo acompanhando a cabeça com atraso, respiração, braços e pernas ao andar, golpe e pose sentada; em primeira pessoa, o braço é a manga do moletom.

## Publicar

Depois de mudar qualquer arquivo de `js/` ou `css/`, rode **`npm run stamp`** (ou `node tools/stamp.js`) antes de commitar:
ele atualiza os carimbos `?v=` do `index.html`, e o `npm test` falha se estiverem desatualizados. O GitHub Pages cacheia por ~10 min;
sem os carimbos, um visitante poderia receber o HTML novo com um script antigo.

## Testes

```
npm test        # ou: node tests/run.js
```

Verificam que todos os módulos carregam na ordem certa, que a geração de terreno é determinística e usa
apenas blocos conhecidos, e que os buffers de malha são consistentes (índices dentro do limite, vértices de 8 bytes).

## Saves

Se o navegador bloquear o IndexedDB (ex.: Safari em aba privada) ou ele não responder em 2,5 s, o jogo abre mesmo assim
com o mundo só em memória e avisa que o progresso vale apenas naquela sessão. Para testar: `?nodb=1` (falha) ou `?nodb=hang` (não responde).

Os mundos ficam no IndexedDB do navegador (várias seeds/mundos). Há autosave periódico e ao fechar/ocultar a aba.
O formato tem campo de versão (`v`); o inventário é salvo como lista de slots (v3) e saves antigos
(`{order, n}`) são migrados automaticamente.
