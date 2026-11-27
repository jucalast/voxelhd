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

## Mundo "Mansão Moderna" (no banco, não no código)

A mansão **não é gerada pelo jogo**. Ela é um save comum (`worlds/mansao-moderna.json`: seed + edições de blocos) montado por `node tools/build-mansion-world.js [seed]`
(projeto em `tools/mansion-gen.js`). No primeiro acesso o jogo importa o arquivo para o IndexedDB (`importBundledWorlds`, uma vez por navegador) e abre esse mundo; depois ele é editável e salvo como qualquer outro.

Casa moderna de 2 andares com paredes de vidro, concreto branco/grafite e madeira: sala (sofá, TV, mesa de centro), jantar (mesa e cadeiras), cozinha (balcões, ilha, fogão, geladeira), escritório, banheiro (banheira), despensa,
2 quartos com cama/guarda-roupa/escrivaninha, biblioteca/lounge, terraço com braseiro, **piscina**, garagem, jardim com muro e portão, e um **porão** com cinema, adega, sala de jogos e o **COFRE**
(sala de blocos de ferro com ouro e diamante; porta no fundo do porão, à direita de quem desce a escada da despensa). Todas as portas abrem e fecham ao clicar.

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
