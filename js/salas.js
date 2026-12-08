// salas.js — os DADOS da escola (o "mapa"). Medidas em metros.
//
// Cada sala é descrita em coordenadas LOCAIS, como se estivesse na origem:
// x = esquerda (-) / direita (+); z = fundo (-) / quadro (+).
// "centro" e "giro" dizem onde a sala fica no mundo. As duas salas usam
// o mesmo modelo glTF; o laboratório é a mesma sala girada 180°.

const ESCOLA = { salas: {}, portasAbertas: {} };

// ------------------------------------------------------------------
// Medidas que valem para as duas salas (vêm do mesmo modelo)
// ------------------------------------------------------------------
const LIMITES_SALA = { xMin: -3.58, xMax: 3.25, zMin: -4.56, zMax: 4.36 };

const MOVEIS_FIXOS = [
  { nome: 'mesa do professor', min: [-0.78,  2.64], max: [ 0.82,  3.60] },
  { nome: 'armários baixos',   min: [-0.61, -4.56], max: [ 1.58, -4.27] },
  { nome: 'estante',           min: [-2.89, -4.56], max: [-1.16, -4.03] },
  { nome: 'armário grande',    min: [ 1.99, -4.56], max: [ 3.12, -4.07] }
];

// Porta do modelo: gira na dobradiça (lado oposto à maçaneta).
// Abertura negativa = abre PARA FORA, para o corredor (como a norma pede
// em salas de aula: rota de fuga). Aberta para dentro, a folha fecharia
// o caminho entre a professora e a porta.
const PORTA_SALA = { no: 'Door.001_259', dobradica: [-3.64, 0, 2.52], abertura: -88, largura: 1.0 };

// Onde escrever no quadro-negro (na frente da superfície)
const QUADRO_SALA = { centro: [-0.28, 1.50, 4.47], largura: 3.6, altura: 1.3 };

// Nomes das 20 cadeiras dentro do glTF
const CADEIRAS = ['chair_181', 'chair.001_184', 'chair.002_187', 'chair.003_190', 'chair.004_193',
  'chair.005_196', 'chair.006_199', 'chair.007_202', 'chair.008_205', 'chair.009_208',
  'chair.010_211', 'chair.011_214', 'chair.012_217', 'chair.013_220', 'chair.014_223',
  'chair.015_226', 'chair.016_229', 'chair.017_232', 'chair.018_235', 'chair.019_238'];

// ------------------------------------------------------------------
// SALA DE AULA
// ------------------------------------------------------------------
const aula = ESCOLA.salas.aula = {
  nome: 'Sala de aula',
  centro: [0, 0], giro: 0,
  animar: true,                       // toca a animação dos personagens
  limites: LIMITES_SALA,
  porta: PORTA_SALA,
  solidos: [...MOVEIS_FIXOS],
  interruptor: { posicao: [-3.635, 1.2, 2.2] },

  quadro: { ...QUADRO_SALA, slides: [
    { capa: true, titulo: ['Fundamentos e Tecnologias', 'para Ambientes Mistos'] },
    { titulo: 'O contínuo realidade–virtualidade',
      itens: ['Milgram e Kishino (1994): os ambientes numa linha contínua',
              'Real → Realidade Aumentada → Virtualidade Aumentada → Virtual',
              'Realidade Mista: tudo o que fica entre os dois extremos'] },
    { titulo: 'Realidade Virtual',
      itens: ['O usuário é envolvido por um mundo gerado por computador',
              'Imersão, interação e sensação de presença',
              'Óculos como o Meta Quest rastreiam a cabeça e as mãos'] },
    { titulo: 'Realidade Aumentada',
      itens: ['Elementos virtuais somados ao mundo real, em tempo real',
              'Registro: o virtual fica preso ao lugar certo do mundo',
              'Exemplos: celular, óculos de RA, passthrough do Quest'] },
    { titulo: 'WebXR e A-Frame',
      itens: ['WebXR: a API do navegador para sessões de RV e RA',
              'A-Frame: cenas 3D em HTML, com entidades e componentes',
              'Esta escola roda no PC, no celular e no Quest com o mesmo código'] }
  ] },

  livros: [
    { titulo: 'Realidade Virtual', cor: '#8e2b2b', posicao: [-0.45, 0.731, 3.05], giro: 20,
      texto: 'Realidade Virtual é um ambiente gerado por computador em que o usuário se sente presente. ' +
             'Três ideias sustentam a experiência: imersão, interação e envolvimento.' },
    { titulo: 'A-Frame', cor: '#2b4f8e', posicao: [0.35, 0.731, 3.20], giro: -10,
      texto: 'O A-Frame descreve cenas 3D com HTML. Cada objeto é uma entidade, e o comportamento vem ' +
             'de componentes. Por baixo, quem desenha é o three.js, e o WebXR leva a cena para os óculos.' },
    { titulo: 'Computação Gráfica', cor: '#2e7a3d', posicao: [2.645, 0.734, -1.80], giro: 75,
      texto: 'Cada objeto da cena é uma malha de triângulos. Cada material diferente custa uma chamada ' +
             'de desenho (draw call), e por isso juntar e reaproveitar malhas deixa a cena leve.' },
    { titulo: 'Interação 3D', cor: '#b07a1e', posicao: [-0.74, 0.734, 0.68], giro: -30,
      texto: 'Mouse, olhar fixo e controle do óculos são três formas de apontar. Aqui, todas geram o ' +
             'mesmo evento de clique, então o mesmo código funciona no PC, no celular e no Quest.' }
  ],

  personagens: {
    professora: {
      posicao: [-1.99, 3.27],
      falas: ['Bem-vindos à aula de Fundamentos e Tecnologias para Ambientes Mistos!',
              'Cliquem no quadro para acompanhar os slides.',
              'Os livros nas mesas podem ser pegos e lidos.',
              'Depois da aula, o laboratório fica do outro lado do corredor.']
    },
    aluno: {
      posicao: [1.44, 3.99],
      falas: ['Professora, esta sala é realidade virtual ou mista?',
              'Alguém apaga a luz? O interruptor fica ao lado da porta.',
              'Os computadores do laboratório ligam com um clique!']
    }
  }
};

// Carteiras: 4 colunas x 5 fileiras (cada caixa junta mesa e cadeira)
const COLUNAS  = [[-2.91, -1.97], [-1.22, -0.28], [0.48, 1.42], [2.17, 3.11]];
const FILEIRAS = [[-3.53, -2.71], [-2.28, -1.47], [-1.04, -0.23], [0.20, 1.01], [1.45, 2.25]];
COLUNAS.forEach(([x0, x1], c) => FILEIRAS.forEach(([z0, z1], f) =>
  aula.solidos.push({ nome: `carteira ${c + 1}-${f + 1}`, min: [x0, z0], max: [x1, z1] })));

for (const nome in aula.personagens) {
  const [x, z] = aula.personagens[nome].posicao;
  aula.solidos.push({ nome, min: [x - 0.25, z - 0.25], max: [x + 0.25, z + 0.25] });
}

// ------------------------------------------------------------------
// LABORATÓRIO DE INFORMÁTICA: a mesma sala, girada e reorganizada
// ------------------------------------------------------------------
const lab = ESCOLA.salas.lab = {
  nome: 'Laboratório de Informática',
  centro: [-10, 0], giro: 180,
  copiaDe: 'aula',                    // clona o modelo já carregado da sala de aula
  limites: LIMITES_SALA,
  porta: PORTA_SALA,
  solidos: [...MOVEIS_FIXOS],

  // Do clone, tiramos as pessoas e as carteiras (viram bancadas)
  esconder: ['Sketchfab_model.003_80', 'Sketchfab_model.004_156', 'Cube_246'],

  bancadas: { zCentros: [-2.6, -0.6, 1.4], xMin: -2.6, xMax: 2.9, profundidade: 0.7, altura: 0.75 },
  computadores: [-1.7, -0.4, 0.9, 2.2],   // x de cada computador, em toda bancada

  quadro: { ...QUADRO_SALA, slides: [
    { capa: true, titulo: ['Laboratório de', 'Informática'] },
    { titulo: 'Como esta escola foi feita',
      itens: ['Sala: modelo glTF pronto (CC BY), com objetos separados',
              'Corredor e bancadas: criados por código, com primitivas',
              'Cada tipo de objeto interativo é um componente do A-Frame'] },
    { titulo: 'Pensando no desempenho',
      itens: ['A sala é carregada uma vez e clonada: as duas dividem as texturas',
              'Sem sombras dinâmicas: só luz ambiente e uma luz direcional',
              'O corredor reaproveita as texturas da própria sala'] }
  ] },

  livros: [
    { titulo: 'Programação para RV', cor: '#5a3d8e', posicao: [0.3, 0.731, 3.1], giro: 15,
      texto: 'Em RV, o programa roda a cada quadro, de 72 a 90 vezes por segundo. Tudo o que é feito ' +
             'no tick precisa ser leve, para a imagem não travar dentro dos óculos.' }
  ]
};

for (const zc of lab.bancadas.zCentros) {
  // A caixa cobre a bancada e as cadeiras atrás dela
  lab.solidos.push({ nome: 'bancada', min: [lab.bancadas.xMin, zc - 0.8], max: [lab.bancadas.xMax, zc + 0.35] });
}

// ------------------------------------------------------------------
// CORREDOR (já em coordenadas do mundo): entre as duas salas
// ------------------------------------------------------------------
ESCOLA.corredor = {
  xMin: -6.25, xMax: -3.75, zMin: -6, zMax: 6, altura: 3.09,
  banco: { min: [-6.25, 1.0], max: [-5.85, 2.4] }
};

// ------------------------------------------------------------------
// PONTOS DE TELEPORTE (mundo). giro = para onde a pessoa fica olhando.
// ------------------------------------------------------------------
ESCOLA.pontos = [
  { nome: 'Sala de aula',  pos: [0, -3.5],   giro: 180, menu: true },
  { nome: 'Porta da sala', pos: [-3.0, 3.0], giro: 90 },
  { nome: 'Corredor',      pos: [-5.0, 0],   giro: 180, menu: true },
  { nome: 'Porta do lab',  pos: [-5.0, -3.0], giro: 90 },
  { nome: 'Laboratório',   pos: [-6.9, 3.0], giro: 0, menu: true },
  { nome: 'Frente do lab', pos: [-6.9, -2.0], giro: -90 }
];

// ------------------------------------------------------------------
// Tudo em coordenadas do MUNDO, para a colisão.
// (Só giros de 0° e 180° são usados, então a conversão é simples.)
// ------------------------------------------------------------------
function noMundo(sala, [x, z]) {
  const s = sala.giro === 180 ? -1 : 1;
  return [sala.centro[0] + s * x, sala.centro[1] + s * z];
}

function retanguloNoMundo(sala, r) {
  const a = noMundo(sala, r.min), b = noMundo(sala, r.max);
  return { nome: r.nome,
           min: [Math.min(a[0], b[0]), Math.min(a[1], b[1])],
           max: [Math.max(a[0], b[0]), Math.max(a[1], b[1])] };
}

ESCOLA.areas = [];      // onde se pode andar
ESCOLA.solidos = [];    // onde não se pode entrar

for (const id in ESCOLA.salas) {
  const s = ESCOLA.salas[id];
  const L = s.limites;
  ESCOLA.areas.push(retanguloNoMundo(s, { nome: s.nome, min: [L.xMin, L.zMin], max: [L.xMax, L.zMax] }));

  // Passagem pela porta: um retângulo que atravessa a parede.
  // Só vale com a porta aberta (o campo "porta" diz qual).
  const [hx, , hz] = s.porta.dobradica;
  const passagem = retanguloNoMundo(s, { nome: 'porta: ' + s.nome,
    min: [hx - 0.7, hz], max: [hx + 0.7, hz + s.porta.largura] });
  passagem.porta = id;
  ESCOLA.areas.push(passagem);

  for (const r of s.solidos) ESCOLA.solidos.push(retanguloNoMundo(s, r));
}

const C = ESCOLA.corredor;
ESCOLA.areas.push({ nome: 'corredor', min: [C.xMin, C.zMin], max: [C.xMax, C.zMax] });
ESCOLA.solidos.push({ nome: 'banco do corredor', min: C.banco.min, max: C.banco.max });
