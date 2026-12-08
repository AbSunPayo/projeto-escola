# Escola em Realidade Virtual com A-Frame

Ambiente universitário navegável e interativo, com sala de aula, corredor e laboratório de informática. Roda no navegador do PC, no celular e no Meta Quest (WebXR), com o mesmo código.

---

## 1. Visão geral em uma frase

A escola é **montada a partir de dados**: um arquivo descreve *o que existe e onde* (`salas.js`), outro *monta* isso na cena (`montar-escola.js`), e cada tipo de objeto interativo é um **componente do A-Frame** (`interacao.js`). Colisão e navegação ficam em arquivos próprios.

```
index.html ──► carrega as bibliotecas e os 5 scripts, define luz e usuário
   │
   ├─ js/salas.js          DADOS: salas, móveis, livros, slides, falas, pontos
   ├─ js/montar-escola.js  lê os dados e cria tudo na cena
   ├─ js/interacao.js      componentes: livro, porta, interruptor, quadro,
   │                       personagem, computador
   ├─ js/colisao.js        impede atravessar paredes e móveis
   └─ js/navegacao.js      teletransporte (discos) e menu na tela
css/estilo.css             visual do menu
modelos/sala.gltf          a sala de aula (modelo 3D, já tratado)
```

**Por que separar assim?** Cada arquivo tem uma responsabilidade. Para mudar o conteúdo (um slide, a fala da professora, um livro novo), edita-se só `salas.js`, sem mexer na lógica. É a mesma ideia da lista `ACERVO` do projeto final do curso.

---

## 2. Tecnologias

| Tecnologia | Papel |
|---|---|
| **A-Frame 1.8.0** | Cena 3D escrita em HTML; entidades + componentes; WebXR |
| **aframe-extras 7.7.0** | `movement-controls` (andar com teclado, toque e analógico) e `animation-mixer` (tocar animações do glTF) |
| **three.js** (vem dentro do A-Frame) | Usado direto quando o A-Frame não basta: `attach()`, `clone()`, `CanvasTexture`, `Box3` |
| **glTF** | Formato do modelo 3D da sala |
| **Canvas 2D** | Desenha textos (slides, livros, balões, telas, placas) com acentos |

---

## 3. O modelo 3D e o que foi feito nele

**Origem:** "French Classroom" (dragonmaster33, Sketchfab, licença **CC BY 4.0**), que por sua vez usa a "Classroom" de titi_156 (CC BY). A licença exige crédito, e os créditos estão no `index.html`.

**Por que esse modelo:** é grátis, a sala vem **em metros** (7,4 × 9,1 m, pé-direito 3,1 m) e os objetos vêm **separados e com nome** (porta, cadeiras, armários, quadro), o que permite interagir com cada um.

**Tratamento feito no arquivo** (por script Python, gerando `sala.gltf` + `sala.bin`; o original `scene.gltf` foi mantido):

| Problema | O que foi feito |
|---|---|
| Vinha com uma Torre Eiffel (148 mil triângulos) e uma baguete (14,5 MB de textura) | Removidas |
| Balões de fala em francês atravessavam as paredes | Removidos, junto com as animações deles |
| Título "La Classe de Français!" no quadro | Removido; o quadro agora mostra os nossos slides |
| **A parede atrás da porta era inteira** (porta só decorativa) | O vão (1,0 × 2,0 m) foi **recortado na geometria**, recalculando as coordenadas de textura para o concreto continuar alinhado |
| Dados de vários objetos misturados nos mesmos blocos do `.bin` | Reempacotados, para o arquivo encolher de verdade |

**Resultado:** de 264 mil para **103 mil triângulos**, e de ~40 MB para ~20 MB.

---

## 4. Cada arquivo

### 4.1 `index.html`, a cena e o usuário

- Carrega o modelo uma vez em `<a-assets>`, antes de a cena aparecer.
- Duas luzes: **ambiente** (clareia tudo por igual) e **direcional** (imita o sol pelas janelas). **Sem sombras**, que custam caro no Quest.
- **O usuário (rig):** quem anda é a entidade `#rig`; dentro dela ficam a câmera e os dois controles do Quest. É o padrão do exemplo 07 do curso.
- **Três formas de clicar, um evento só:**
  - PC: `cursor="rayOrigin: mouse"`
  - Celular: cursor no centro com `fuse` (olhar fixo por 1,5 s = clique)
  - Quest: `laser-controls` + gatilho

  Os três geram o mesmo evento `click`, e só em objetos com a classe `.clicavel`. Por isso **o código de interação é um só** para os três aparelhos.

### 4.2 `salas.js`, os dados

- Cada sala é descrita em **coordenadas locais**, como se estivesse na origem, mais `centro` e `giro` (onde ela fica no mundo).
- O **laboratório é a mesma sala girada 180°**, com `centro: [-10, 0]`.
- Guarda: limites andáveis, móveis sólidos, porta, quadro (slides), livros, personagens (falas), bancadas e computadores, corredor e pontos de teletransporte.
- As 20 carteiras não são listadas uma a uma: duas listas (4 colunas × 5 fileiras) e um laço geram as caixas.
- No fim, tudo é convertido para **coordenadas do mundo** (`retanguloNoMundo`) para a colisão usar.

### 4.3 `montar-escola.js`, monta a escola

- Para cada sala, cria uma **entidade-raiz** posicionada e girada no mundo. Tudo da sala vira filho dela, com posições locais. Por isso o mesmo código monta a sala de aula e o laboratório.
- **Laboratório = clone da sala de aula.** O arquivo é carregado **uma vez só**; quando termina, a sala é clonada com `clone()`, e do clone tiramos os personagens e as carteiras. O clone **compartilha malhas, materiais e texturas**, então gasta menos memória. Na primeira tentativa, carregando o arquivo duas vezes, o laboratório ficou sem textura (tudo preto); clonar resolveu.
- No laboratório, as **cadeiras do próprio modelo são reposicionadas** atrás de cada computador, e as que sobram somem.
- **Bancadas e computadores** são feitos com caixas simples (primitivas).
- **Corredor:** piso, paredes e teto feitos por código com **as texturas da própria sala** (piso de madeira, concreto, forro), repetidas na mesma escala da sala para combinar. Tem os vãos das duas portas, batentes, janelas nas pontas, lâmpadas, um banco, placas nas portas e um mural com as instruções.

### 4.4 `interacao.js`, os componentes interativos

| Componente | O que faz | Técnica principal |
|---|---|---|
| `livro` | Clique: o livro voa até a frente dos olhos e abre; clique de novo: volta | `attach()` muda o "pai" para a câmera sem pular de lugar; animação de 0,4 s com interpolação suave |
| `porta` | Abre e fecha **para fora** (para o corredor) | A entidade fica **na dobradiça**, e a porta do glTF vira filha dela: girar a entidade = girar a porta no eixo certo |
| `interruptor` | Apaga e acende as luzes do prédio e as lâmpadas do teto | Muda a intensidade das luzes e a cor "emissiva" do material `neon` do modelo |
| `quadro` | Clique avança os slides, escritos "a giz" | Texto desenhado num **canvas** usado como textura |
| `personagem` | Clique: balão de fala em português, que vira de frente para o usuário | Caixa **invisível** do tamanho de uma pessoa (mais fácil de acertar que o corpo animado) + `lookAt` na câmera |
| `computador` | Clique liga e desliga; três telas diferentes (código A-Frame, terminal, cena 3D) | As 3 telas são desenhadas **uma vez** e compartilhadas por todos os computadores |

**Por que canvas para os textos?** A fonte padrão do A-Frame não tem acentos. Desenhando num canvas, qualquer caractere funciona, sem depender de fonte especial.

**Por que a porta abre para fora?** Abrindo para dentro, a folha da porta e a professora fechavam juntas o caminho até a saída (sobrava uma fresta de 2 cm). Para fora, o caminho fica livre, e é também o que a norma pede para portas de sala de aula (rota de fuga).

### 4.5 `colisao.js`, não atravessar paredes

- Roda no **`tock`**, que acontece **depois** do `tick` de todos os componentes. O `movement-controls` move o usuário no `tick`; a colisão confere no `tock` e, se o passo foi inválido, desfaz **antes** de o quadro ser desenhado. O usuário nunca vê o "atravessou e voltou".
- **Regra:** a cabeça precisa estar **dentro de alguma área andável** (sala, corredor ou passagem de porta) e **fora de todos os sólidos**. A passagem de uma porta só vale **com a porta aberta**.
- Tudo é feito com **retângulos vistos de cima** (2D), porque o usuário não pula nem sobe. Fica simples e leve.
- **Deslizar:** se o passo é inválido, tenta manter só o movimento em X, depois só em Z. Assim, andar na diagonal contra a parede escorrega rente a ela.
- Testa a posição da **cabeça**, não do centro do rig: no Quest a pessoa anda fisicamente pelo quarto.
- **Depuração:** abrir com `?caixas` na URL mostra as áreas em verde, as passagens em amarelo e os sólidos em vermelho.

### 4.6 `navegacao.js`, o teletransporte

- **Discos azuis no chão**: clique leva até eles (funciona nos três aparelhos).
- **Menu na tela** (PC e celular): Sala de aula / Corredor / Laboratório. Dentro dos óculos ele não aparece.
- O teletransporte é **instantâneo** porque, no Quest, deslizar a câmera sozinha causa enjoo; "piscar" de um ponto a outro não.

---

## 5. Desempenho (pensando no Quest)

- O modelo é carregado **uma vez** e clonado; as duas salas **dividem as texturas**.
- **Sem sombras dinâmicas**: só uma luz ambiente e uma direcional.
- O corredor **reaproveita as texturas** da sala, sem arquivo novo.
- As telas dos computadores e os materiais de plástico são **compartilhados** entre os 12 computadores.
- Componentes que não estão fazendo nada saem do `tick` logo na primeira linha (porta parada, balão escondido, livro parado).
- `foveationLevel: 1` reduz a resolução na periferia da visão no Quest.
- Estimativa de geometria: a sala de aula tem ~103 mil triângulos; o clone do laboratório sem personagens e carteiras tem ~46 mil. No total, **~150 mil triângulos**, mais as primitivas. Isso fica abaixo dos ~200 mil do projeto anterior do C3, que já era considerado carga moderada para o Quest.

---

## 6. Como foi testado

| Teste | Como | Resultado |
|---|---|---|
| Sintaxe dos 5 scripts | `node --check` | ok |
| Recorte da parede | Conferido ponto a ponto: meio do vão aberto, resto da parede inteiro | ok |
| Pontos de teletransporte | Os 6 caem em lugar livre | ok |
| Percursos (simulação da colisão em passos de 5 cm) | Sala → porta → corredor → laboratório | Bloqueia na porta fechada; passa com a porta aberta |
| Visual no navegador do PC | Testado manualmente, com ajustes a partir de prints | Em andamento |
| **Sessão imersiva no Meta Quest** | — | **Ainda não testado**: precisa de HTTPS (GitHub Pages) |

---

## 7. Como rodar

```powershell
cd "C:\Users\Bindo\OneDrive\Documentos\Workspace\projeto-escola"
npx.cmd serve .
```

Abrir o endereço mostrado (ex.: `http://localhost:3000`). Precisa de servidor: abrir o `index.html` com duplo clique não funciona, porque o navegador bloqueia carregar o glTF do disco.

- `?caixas` no fim do endereço mostra a colisão.
- **Para o Quest:** publicar no GitHub Pages (que dá HTTPS, exigido pelo WebXR) e abrir no navegador dos óculos, botão **VR**.

---

## 8. Perguntas que podem aparecer (e respostas curtas)

**Por que usar um modelo pronto em vez de modelar tudo?**
Qualidade visual e tempo. O modelo traz texturas pintadas à mão e objetos separados; o esforço foi para a interação, a navegação e a montagem por dados.

**O que foi feito por código e o que veio do modelo?**
Do modelo: a sala (paredes, móveis, porta, cadeiras, personagens animados). Por código: corredor, bancadas, computadores, livros, textos (slides, placas, mural, balões), interações, colisão e navegação.

**Como a mesma interação funciona no PC, no celular e no Quest?**
Mouse, olhar fixo e laser geram o mesmo evento `click` em objetos `.clicavel`. Cada componente só escuta `click`.

**Como o laboratório reaproveita a sala?**
Com `clone()` do three.js: mesma geometria e mesmas texturas, outra posição (girada 180°), sem os personagens e com as carteiras trocadas por bancadas.

**Como a colisão sabe que a porta está aberta?**
A porta grava o próprio estado em `ESCOLA.portasAbertas`. A área de passagem da porta só conta como andável quando esse valor é verdadeiro. Aberta, a folha da porta vira um obstáculo.

**Por que o `tock` e não o `tick`?**
Para conferir o passo depois que o `movement-controls` já moveu o usuário, e desfazer antes de desenhar.

**Limitações conhecidas:**
- As luzes são do prédio inteiro: o interruptor da sala também escurece o corredor e o laboratório.
- Não há movimento vertical (o usuário não sobe em nada).
- As bancadas do laboratório encostam na parede das janelas: circula-se pelo lado da porta.
- As medidas dos obstáculos vieram do modelo, mas a sala em si é fictícia (não é um prédio real da FURG).

---

## 9. Créditos

- "French Classroom" por **dragonmaster33**, CC BY 4.0: https://sketchfab.com/3d-models/french-classroom-08d3c43f605c4be685a7f76fcbbd867b
- Baseado em "Classroom" por **titi_156**, CC BY: https://sketchfab.com/3d-models/classroom-d4553cc2008242849214e4cbf8ad8551
- Modificações: remoção da Torre Eiffel, da baguete e dos balões; recorte do vão da porta; título do quadro substituído.
- A-Frame e aframe-extras: bibliotecas de código aberto (licença MIT).
