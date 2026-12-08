// interacao.js — os objetos com que o usuário interage.
// Um componente por tipo de objeto: livro, porta, interruptor,
// quadro, personagem e computador. Todos reagem ao mesmo evento
// "click" (mouse, olhar fixo ou laser do Quest).

// ==================================================================
// Ajudantes
// ==================================================================

// O carregador do three.js tira pontos e alguns símbolos dos nomes
// ("Door.001_259" vira "Door001_259"). Aplicamos a mesma regra.
function nomeNoThree(nome) {
  return nome.replace(/\s/g, '_').replace(/[\[\]\.:\/]/g, '');
}

// Roda "fn(modelo3D)" quando o glTF da sala "id" terminar de carregar.
// O setTimeout espera o montar-escola terminar de criar TODAS as salas
// (um objeto da sala de aula pode precisar do modelo do laboratório).
function quandoModeloCarregar(id, fn) {
  setTimeout(() => {
    const el = document.querySelector(`#sala-${id} .modelo`);
    if (!el) { console.warn('sala não encontrada:', id); return; }
    const modelo = el.getObject3D('mesh');
    if (modelo) fn(modelo);
    else el.addEventListener('model-loaded', () => fn(el.getObject3D('mesh')), { once: true });
  }, 0);
}

// Cria um plano com uma textura de canvas (para textos com acento)
function planoDeCanvas(largura, altura, pxLargura, transparente = false) {
  const canvas = document.createElement('canvas');
  canvas.width = pxLargura;
  canvas.height = Math.round(pxLargura * altura / largura);  // mesma proporção do plano
  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.SRGBColorSpace;
  const malha = new THREE.Mesh(
    new THREE.PlaneGeometry(largura, altura),
    new THREE.MeshBasicMaterial({ map: textura, transparent: transparente })  // Basic: legível com qualquer luz
  );
  return { canvas, textura, malha };
}

// O canvas não quebra linha sozinho: vamos palavra por palavra.
function quebrarEmLinhas(g, texto, largura) {
  const linhas = [];
  let linha = '';
  for (const palavra of texto.split(' ')) {
    const teste = linha ? linha + ' ' + palavra : palavra;
    if (g.measureText(teste).width > largura && linha) {
      linhas.push(linha);
      linha = palavra;
    } else {
      linha = teste;
    }
  }
  linhas.push(linha);
  return linhas;
}

// Escreve o texto quebrado em linhas e devolve onde parou (y)
function escreverComQuebra(g, texto, x, y, largura, alturaLinha) {
  for (const linha of quebrarEmLinhas(g, texto, largura)) {
    g.fillText(linha, x, y);
    y += alturaLinha;
  }
  return y;
}

// ==================================================================
// LIVRO: clique pega (voa até a frente dos olhos e abre);
// clique de novo devolve ao lugar. Só um livro na mão por vez.
// ==================================================================
let livroNaMao = null;

// Onde o livro aberto fica, em relação à câmera: um pouco abaixo
// do centro (para o cursor de olhar não "clicar" nele sozinho).
const NA_MAO_POSICAO = new THREE.Vector3(0, -0.17, -0.5);
const NA_MAO_GIRO = new THREE.Quaternion();

AFRAME.registerComponent('livro', {
  schema: {
    titulo: { default: '' },
    texto:  { default: '' },
    cor:    { default: '#8e2b2b' }
  },

  init() {
    this.el.classList.add('clicavel');  // o raycaster só enxerga .clicavel

    // Fechado: uma caixa da cor da capa (17 x 24 cm, 3 cm de grossura)
    this.capa = new THREE.Mesh(
      new THREE.BoxGeometry(0.17, 0.03, 0.24),
      new THREE.MeshStandardMaterial({ color: this.data.cor, roughness: 0.8 })
    );

    // Aberto: um plano com as duas páginas desenhadas num canvas
    const p = planoDeCanvas(0.36, 0.24, 1536);
    desenharPaginas(p.canvas, this.data.titulo, this.data.texto);
    this.paginas = p.malha;
    this.paginas.visible = false;

    const grupo = new THREE.Group();
    grupo.add(this.capa, this.paginas);
    this.el.setObject3D('mesh', grupo);

    this.camera = document.querySelector('[camera]').object3D;

    this.el.addEventListener('click', () => {
      if (this.voo) return;                 // ignora cliques no meio do voo
      if (livroNaMao === this) this.devolver();
      else this.pegar();
    });
  },

  pegar() {
    if (livroNaMao) livroNaMao.devolver();  // larga o outro primeiro

    // Guarda o lugar original (só na primeira vez)
    if (!this.lugar) {
      this.lugar = {
        pai: this.el.object3D.parent,
        posicao: this.el.object3D.position.clone(),
        giro: this.el.object3D.quaternion.clone()
      };
    }
    livroNaMao = this;

    // attach() troca o "pai" sem mudar a posição no mundo:
    // o livro passa a seguir a câmera, e voa até a frente dos olhos.
    this.camera.attach(this.el.object3D);
    this.voar(NA_MAO_POSICAO, NA_MAO_GIRO, () => this.abrir(true));
  },

  devolver() {
    this.abrir(false);
    livroNaMao = null;
    this.lugar.pai.attach(this.el.object3D);   // volta para a sala de onde veio
    this.voar(this.lugar.posicao, this.lugar.giro, null);
  },

  abrir(aberto) {
    this.capa.visible = !aberto;
    this.paginas.visible = aberto;
  },

  // Anima do ponto atual até o destino em 0,4 s
  voar(posicao, giro, aoChegar) {
    const o = this.el.object3D;
    this.voo = {
      dePos: o.position.clone(), deGiro: o.quaternion.clone(),
      paraPos: posicao.clone(),  paraGiro: giro.clone(),
      t: 0, aoChegar
    };
  },

  tick(tempo, dt) {
    if (!this.voo) return;
    const v = this.voo;
    v.t = Math.min(1, v.t + dt / 400);
    const k = v.t * v.t * (3 - 2 * v.t);    // suaviza o começo e o fim
    const o = this.el.object3D;
    o.position.lerpVectors(v.dePos, v.paraPos, k);
    o.quaternion.slerpQuaternions(v.deGiro, v.paraGiro, k);
    if (v.t === 1) {
      this.voo = null;
      if (v.aoChegar) v.aoChegar();
    }
  }
});

// Desenha as duas páginas: título à esquerda, texto à direita.
function desenharPaginas(c, titulo, texto) {
  const g = c.getContext('2d');
  g.fillStyle = '#fbf7ec'; g.fillRect(0, 0, c.width, c.height);          // papel
  g.fillStyle = '#d9d2bf'; g.fillRect(c.width / 2 - 3, 0, 6, c.height);  // meio

  g.fillStyle = '#222';
  g.textAlign = 'center';
  g.font = 'bold 76px Georgia, serif';
  escreverComQuebra(g, titulo, c.width / 4, 420, 600, 92);

  g.textAlign = 'left';
  g.font = '46px Georgia, serif';
  escreverComQuebra(g, texto, c.width / 2 + 70, 150, 630, 66);

  g.fillStyle = '#888';
  g.font = 'italic 34px Georgia, serif';
  g.fillText('clique no livro para devolver', c.width / 2 + 70, 960);
}

// ==================================================================
// PORTA: clique abre/fecha, girando em torno da dobradiça.
// A entidade fica NA dobradiça; o objeto da porta (do glTF) vira filho
// dela. Girar a entidade = girar a porta no eixo certo.
// ==================================================================
AFRAME.registerComponent('porta', {
  schema: { sala: { type: 'string' } },

  init() {
    this.sala = ESCOLA.salas[this.data.sala];
    this.angulo = 0;
    this.alvo = 0;
    this.solido = null;
    this.el.classList.add('clicavel');

    quandoModeloCarregar(this.data.sala, modelo => {
      const folha = modelo.getObjectByName(nomeNoThree(this.sala.porta.no));
      if (!folha) { console.warn('porta: não achei', this.sala.porta.no); return; }
      this.el.object3D.updateMatrixWorld(true);
      this.el.object3D.attach(folha);      // troca o pai sem sair do lugar
      this.el.setObject3D('mesh', folha);  // registra para o raycaster enxergar
    });

    this.el.addEventListener('click', () => this.alternar());
  },

  alternar() {
    const p = this.sala.porta;
    const aberta = !ESCOLA.portasAbertas[this.data.sala];
    ESCOLA.portasAbertas[this.data.sala] = aberta;   // a colisão consulta isto
    this.alvo = aberta ? THREE.MathUtils.degToRad(p.abertura) : 0;

    // Aberta, a folha ocupa espaço dentro da sala: vira um sólido
    if (aberta) {
      const [hx, , hz] = p.dobradica;
      const ex = hx + Math.sin(this.alvo) * p.largura;
      const ez = hz + Math.cos(this.alvo) * p.largura;
      this.solido = retanguloNoMundo(this.sala, { nome: 'porta aberta',
        min: [Math.min(hx, ex) - 0.03, Math.min(hz, ez) - 0.03],
        max: [Math.max(hx, ex) + 0.03, Math.max(hz, ez) + 0.03] });
      ESCOLA.solidos.push(this.solido);
    } else if (this.solido) {
      ESCOLA.solidos.splice(ESCOLA.solidos.indexOf(this.solido), 1);
      this.solido = null;
    }
  },

  tick(tempo, dt) {
    if (this.angulo === this.alvo) return;
    const passo = (dt / 1000) * 2.5;           // ~2,5 radianos por segundo
    const falta = this.alvo - this.angulo;
    this.angulo += Math.sign(falta) * Math.min(Math.abs(falta), passo);
    this.el.object3D.rotation.y = this.angulo;
  }
});

// ==================================================================
// INTERRUPTOR: liga/desliga as luzes do prédio, as lâmpadas do teto
// das salas (material "neon" do glTF) e as do corredor (.lampada).
// ==================================================================
AFRAME.registerComponent('interruptor', {
  init() {
    this.ligado = true;
    this.el.classList.add('clicavel');
    this.el.setAttribute('geometry', 'primitive: box; width: 0.08; height: 0.12; depth: 0.02');
    this.el.setAttribute('material', 'color: #f4f4f0; roughness: 0.6');

    this.tecla = document.createElement('a-box');
    this.tecla.setAttribute('width', 0.03);
    this.tecla.setAttribute('height', 0.05);
    this.tecla.setAttribute('depth', 0.015);
    this.tecla.setAttribute('color', '#d8d8cf');
    this.el.appendChild(this.tecla);

    this.ambiente = document.querySelector('#luz-ambiente');
    this.sol = document.querySelector('#luz-sol');
    this.lampadas = [];

    for (const id in ESCOLA.salas) {
      quandoModeloCarregar(id, modelo => {
        modelo.traverse(o => {
          if (o.isMesh && o.material && o.material.name === 'neon') this.lampadas.push(o.material);
        });
        this.aplicar();
      });
    }

    this.el.addEventListener('click', () => {
      this.ligado = !this.ligado;
      this.aplicar();
    });
  },

  aplicar() {
    const on = this.ligado;
    this.ambiente.setAttribute('light', 'intensity', on ? 0.8 : 0.12);
    this.sol.setAttribute('light', 'intensity', on ? 1.2 : 0.5);  // as janelas continuam claras
    for (const m of this.lampadas) m.emissive.set(on ? '#fff6dd' : '#000000');
    for (const l of document.querySelectorAll('.lampada')) {
      l.setAttribute('material', 'color', on ? '#fffbe8' : '#5a5a55');
    }
    this.tecla.setAttribute('position', `0 ${on ? 0.012 : -0.012} 0.015`);
  }
});

// ==================================================================
// QUADRO: slides escritos "a giz". Clique avança.
// ==================================================================
AFRAME.registerComponent('quadro', {
  schema: { sala: { type: 'string' } },

  init() {
    this.q = ESCOLA.salas[this.data.sala].quadro;
    this.indice = 0;
    const p = planoDeCanvas(this.q.largura, this.q.altura, 2048, true);  // fundo transparente
    this.canvas = p.canvas;
    this.textura = p.textura;
    this.el.setObject3D('mesh', p.malha);
    this.el.classList.add('clicavel');
    this.desenhar();

    this.el.addEventListener('click', () => {
      this.indice = (this.indice + 1) % this.q.slides.length;
      this.desenhar();
    });
  },

  desenhar() {
    const slides = this.q.slides;
    const s = slides[this.indice];
    const c = this.canvas;
    const g = c.getContext('2d');
    const fonte = '"Trebuchet MS", "Segoe UI", sans-serif';

    g.clearRect(0, 0, c.width, c.height);         // transparente: aparece o quadro do modelo
    g.fillStyle = 'rgba(235, 235, 225, 0.92)';    // cor de giz
    g.textBaseline = 'middle';

    if (s.capa) {
      g.textAlign = 'center';
      g.font = `140px ${fonte}`;
      s.titulo.forEach((linha, i) => g.fillText(linha, c.width / 2, c.height * (0.22 + i * 0.21)));
      g.font = `52px ${fonte}`;
      g.fillText('clique no quadro para avançar', c.width / 2, c.height * 0.82);
    } else {
      g.textAlign = 'center';
      g.font = `bold 96px ${fonte}`;
      g.fillText(s.titulo, c.width / 2, c.height * 0.13);

      g.textAlign = 'left';
      g.font = `58px ${fonte}`;
      let y = c.height * 0.33;
      for (const item of s.itens) {
        y = escreverComQuebra(g, '•  ' + item, 150, y, c.width - 300, 70) + 45;
      }
      g.textAlign = 'right';
      g.font = `44px ${fonte}`;
      g.fillText(`${this.indice} / ${slides.length - 1}`, c.width - 90, c.height - 50);
    }
    this.textura.needsUpdate = true;  // avisa o three.js que o canvas mudou
  }
});

// ==================================================================
// PERSONAGEM: clique mostra um balão de fala; cada clique, a próxima.
// ==================================================================
AFRAME.registerComponent('personagem', {
  schema: { sala: { type: 'string' }, nome: { type: 'string' } },

  init() {
    this.p = ESCOLA.salas[this.data.sala].personagens[this.data.nome];
    this.indice = -1;
    this.escondeEm = 0;

    // Caixa invisível do tamanho de uma pessoa: bem mais fácil de acertar
    // com o clique do que o corpo animado.
    this.el.classList.add('clicavel');
    this.el.setAttribute('geometry', 'primitive: box; width: 0.7; height: 1.8; depth: 0.6');
    this.el.setAttribute('material', 'opacity: 0; transparent: true; depthWrite: false');

    // Balão: um plano acima da cabeça (entidade a 0,9 m; balão a ~2,15 m)
    const b = planoDeCanvas(1.0, 0.39, 1024, true);
    this.canvas = b.canvas;
    this.textura = b.textura;
    this.balao = b.malha;
    this.balao.position.set(0, 1.25, 0);
    this.balao.visible = false;
    this.el.object3D.add(this.balao);

    this.camera = document.querySelector('[camera]').object3D;
    this.olho = new THREE.Vector3();
    this.el.addEventListener('click', () => this.falar());
  },

  falar() {
    this.indice = (this.indice + 1) % this.p.falas.length;
    desenharBalao(this.canvas, this.p.falas[this.indice]);
    this.textura.needsUpdate = true;
    this.balao.visible = true;
    this.escondeEm = performance.now() + 6000;  // some depois de 6 s
  },

  tick() {
    if (!this.balao.visible) return;
    if (performance.now() > this.escondeEm) { this.balao.visible = false; return; }
    // O balão sempre vira de frente para quem está olhando
    this.camera.getWorldPosition(this.olho);
    this.balao.lookAt(this.olho);
  }
});

function desenharBalao(c, texto) {
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#333333';
  g.lineWidth = 8;

  // corpo arredondado + "rabinho" apontando para baixo
  g.beginPath();
  g.roundRect(10, 10, c.width - 20, 300, 60);
  g.moveTo(c.width / 2 - 40, 306);
  g.lineTo(c.width / 2, 390);
  g.lineTo(c.width / 2 + 40, 306);
  g.fill();
  g.stroke();
  g.fillRect(c.width / 2 - 36, 300, 72, 12);  // apaga a borda entre corpo e rabinho

  g.fillStyle = '#222222';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '50px "Segoe UI", Arial, sans-serif';
  const linhas = quebrarEmLinhas(g, texto, c.width - 120);
  const alt = 60;
  let y = 160 - ((linhas.length - 1) * alt) / 2;
  for (const linha of linhas) { g.fillText(linha, c.width / 2, y); y += alt; }
}

// ==================================================================
// COMPUTADOR: monitor, teclado e gabinete feitos com caixas.
// Clique liga/desliga. Cada um mostra uma de três telas.
// A tela "olha" para -Z, ou seja, para a cadeira.
// ==================================================================
const MATERIAL_PLASTICO = new THREE.MeshStandardMaterial({ color: '#1f1f22', roughness: 0.55 });
const MATERIAL_DESLIGADA = new THREE.MeshBasicMaterial({ color: '#0b0c0e' });
let telasProntas = null;   // as 3 telas são desenhadas uma vez e compartilhadas

AFRAME.registerComponent('computador', {
  schema: { tela: { type: 'int', default: 0 } },

  init() {
    if (!telasProntas) telasProntas = [telaCodigo(), telaTerminal(), telaCena()];
    this.ligado = false;

    const g = new THREE.Group();
    const caixa = (l, a, p, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(l, a, p), MATERIAL_PLASTICO);
      m.position.set(x, y, z);
      g.add(m);
    };
    caixa(0.56, 0.36, 0.04, 0, 0.32, 0.12);    // moldura do monitor
    caixa(0.05, 0.16, 0.04, 0, 0.09, 0.15);    // haste
    caixa(0.22, 0.015, 0.16, 0, 0.008, 0.15);  // base
    caixa(0.42, 0.02, 0.14, 0, 0.01, -0.14);   // teclado
    caixa(0.18, 0.40, 0.40, 0.36, -0.55, 0.05); // gabinete, no chão

    this.tela = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.32), MATERIAL_DESLIGADA);
    this.tela.position.set(0, 0.32, 0.099);
    this.tela.rotation.y = Math.PI;            // o plano olha p/ +Z; a tela olha p/ -Z
    g.add(this.tela);

    this.el.setObject3D('mesh', g);
    this.el.classList.add('clicavel');
    this.el.addEventListener('click', () => {
      this.ligado = !this.ligado;
      this.tela.material = this.ligado ? telasProntas[this.data.tela % 3] : MATERIAL_DESLIGADA;
    });
  }
});

// Cria um material de tela a partir de uma função que desenha no canvas
function materialDeTela(desenhar) {
  const c = document.createElement('canvas');
  c.width = 832; c.height = 512;               // proporção da tela (0,52 x 0,32)
  desenhar(c.getContext('2d'), c);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t });
}

function telaCodigo() {
  return materialDeTela((g, c) => {
    g.fillStyle = '#1e1e1e'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#333'; g.fillRect(0, 0, c.width, 34);
    g.fillStyle = '#ccc'; g.font = '20px monospace'; g.fillText('index.html', 16, 23);
    const linhas = [
      ['#808080', '<!-- uma cena em A-Frame -->'],
      ['#569cd6', '<a-scene>'],
      ['#4ec9b0', '  <a-box position="-1 0.5 -3"'],
      ['#ce9178', '         color="#4CC3D9"></a-box>'],
      ['#4ec9b0', '  <a-sphere position="0 1.25 -5"'],
      ['#ce9178', '            radius="1.25"></a-sphere>'],
      ['#4ec9b0', '  <a-plane rotation="-90 0 0"'],
      ['#ce9178', '           width="4" height="4"></a-plane>'],
      ['#569cd6', '</a-scene>']
    ];
    g.font = '26px monospace';
    linhas.forEach(([cor, txt], i) => {
      g.fillStyle = '#5a5a5a'; g.fillText(String(i + 1).padStart(2), 14, 80 + i * 44);
      g.fillStyle = cor; g.fillText(txt, 64, 80 + i * 44);
    });
  });
}

function telaTerminal() {
  return materialDeTela((g, c) => {
    g.fillStyle = '#0c0c0c'; g.fillRect(0, 0, c.width, c.height);
    g.font = '26px monospace';
    const linhas = ['$ cd projeto-escola', '$ npx serve .', '', '   Serving!', '',
                    '   - Local:  http://localhost:3000', '', '$ _'];
    linhas.forEach((txt, i) => {
      g.fillStyle = txt.startsWith('$') ? '#7ee787' : '#d0d0d0';
      g.fillText(txt, 24, 56 + i * 52);
    });
  });
}

function telaCena() {
  return materialDeTela((g, c) => {
    const ceu = g.createLinearGradient(0, 0, 0, c.height);
    ceu.addColorStop(0, '#7ec8f0'); ceu.addColorStop(1, '#e8f6ff');
    g.fillStyle = ceu; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#7bc47f'; g.fillRect(0, c.height * 0.68, c.width, c.height);   // chão
    g.fillStyle = '#4CC3D9'; g.fillRect(170, 220, 150, 150);                       // "caixa"
    g.fillStyle = '#EF2D5E'; g.beginPath(); g.arc(470, 230, 95, 0, Math.PI * 2); g.fill(); // "esfera"
    g.fillStyle = '#FFC65D'; g.fillRect(620, 250, 70, 130);                         // "cilindro"
    g.fillStyle = '#1b2a3a'; g.font = 'bold 40px sans-serif'; g.fillText('Olá, WebXR!', 28, 56);
  });
}
