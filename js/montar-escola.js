// montar-escola.js — lê os dados (salas.js) e monta a escola na cena:
// as salas (o glTF + objetos interativos), o laboratório e o corredor.
// Vai na <a-scene>.

AFRAME.registerComponent('montar-escola', {
  init() {
    for (const id in ESCOLA.salas) this.montarSala(id, ESCOLA.salas[id]);
    this.montarCorredor();
  },

  // Cria uma entidade com um componente, numa posição e rotação.
  // "pai" é onde ela entra: posições dentro de uma sala são LOCAIS.
  criar(pai, componente, dados, [x, y, z], rotacao = '0 0 0') {
    const el = document.createElement('a-entity');
    el.setAttribute('position', { x, y, z });
    el.setAttribute('rotation', rotacao);
    if (componente) el.setAttribute(componente, dados);
    pai.appendChild(el);
    return el;
  },

  // ----------------------------------------------------------------
  // SALA: uma entidade-raiz posicionada e girada no mundo; dentro dela,
  // o modelo e todos os objetos, em coordenadas locais da sala.
  // ----------------------------------------------------------------
  montarSala(id, s) {
    const raiz = this.criar(this.el, null, null, [s.centro[0], 0, s.centro[1]], `0 ${s.giro} 0`);
    raiz.id = 'sala-' + id;

    const modelo = this.criar(raiz, null, null, [0, 0, 0]);
    modelo.classList.add('modelo');
    modelo.addEventListener('model-loaded', () => this.ajustarModelo(raiz, modelo, s), { once: true });

    if (s.copiaDe) {
      // Não carrega o arquivo de novo: CLONA a sala que já foi carregada.
      // O clone reaproveita malhas, materiais e texturas (menos memória).
      const original = document.querySelector(`#sala-${s.copiaDe} .modelo`);
      original.addEventListener('model-loaded', () => {
        const copia = original.getObject3D('mesh').clone(true);
        for (const nome of s.esconder || []) {        // tira pessoas e carteiras
          const o = copia.getObjectByName(nomeNoThree(nome));
          if (o) o.parent.remove(o);
        }
        modelo.setObject3D('mesh', copia);
        modelo.emit('model-loaded', { format: 'gltf', model: copia });
      }, { once: true });
    } else {
      modelo.setAttribute('gltf-model', '#sala');
      if (s.animar) modelo.setAttribute('animation-mixer', 'clip: *; loop: repeat');
    }

    // O plano do quadro olha para +Z; o quadro do modelo olha para -Z: gira 180°
    this.criar(raiz, 'quadro', { sala: id }, s.quadro.centro, '0 180 0');
    this.criar(raiz, 'porta', { sala: id }, s.porta.dobradica);

    for (const l of s.livros || []) {
      this.criar(raiz, 'livro', { titulo: l.titulo, texto: l.texto, cor: l.cor }, l.posicao, `0 ${l.giro} 0`);
    }
    for (const nome in s.personagens || {}) {
      const [x, z] = s.personagens[nome].posicao;
      this.criar(raiz, 'personagem', { sala: id, nome }, [x, 0.9, z]);
    }
    // O interruptor fica na parede esquerda (x = -3,65) e olha para +X
    if (s.interruptor) this.criar(raiz, 'interruptor', {}, s.interruptor.posicao, '0 90 0');

    if (s.bancadas) this.montarBancadas(raiz, s);
  },

  // Depois que o glTF carrega: esconde peças e reposiciona cadeiras
  ajustarModelo(raiz, modelo, s) {
    const cena3d = modelo.getObject3D('mesh');
    for (const nome of s.esconder || []) {
      const o = cena3d.getObjectByName(nomeNoThree(nome));
      if (o) o.visible = false;
    }
    if (!s.bancadas) return;

    // Laboratório: uma cadeira atrás de cada computador; as que sobram somem
    const lugares = [];
    for (const zc of s.bancadas.zCentros) for (const x of s.computadores) lugares.push([x, zc - 0.45]);

    const sala3d = raiz.object3D;
    sala3d.updateMatrixWorld(true);
    CADEIRAS.forEach((nome, i) => {
      const cadeira = cena3d.getObjectByName(nomeNoThree(nome));
      if (!cadeira) return;
      if (i >= lugares.length) { cadeira.visible = false; return; }
      sala3d.attach(cadeira);                       // agora a posição dela é local da sala
      const centro = new THREE.Box3().setFromObject(cadeira).getCenter(new THREE.Vector3());
      sala3d.worldToLocal(centro);
      cadeira.position.x += lugares[i][0] - centro.x;
      cadeira.position.z += lugares[i][1] - centro.z;
    });
  },

  // Bancadas: tampo comprido + três pés, e os computadores em cima
  montarBancadas(raiz, s) {
    const b = s.bancadas;
    const largura = b.xMax - b.xMin;
    const xMeio = (b.xMin + b.xMax) / 2;
    for (const [n, zc] of b.zCentros.entries()) {
      const tampo = document.createElement('a-box');
      tampo.setAttribute('position', { x: xMeio, y: b.altura - 0.02, z: zc });
      tampo.setAttribute('width', largura);
      tampo.setAttribute('height', 0.04);
      tampo.setAttribute('depth', b.profundidade);
      tampo.setAttribute('material', 'color: #9b6b43; roughness: 0.8');
      raiz.appendChild(tampo);

      for (const x of [b.xMin + 0.05, xMeio, b.xMax - 0.05]) {
        const pe = document.createElement('a-box');
        pe.setAttribute('position', { x, y: (b.altura - 0.04) / 2, z: zc });
        pe.setAttribute('width', 0.04);
        pe.setAttribute('height', b.altura - 0.04);
        pe.setAttribute('depth', b.profundidade - 0.06);
        pe.setAttribute('material', 'color: #3a3a3d; roughness: 0.6');
        raiz.appendChild(pe);
      }

      s.computadores.forEach((x, i) => {
        this.criar(raiz, 'computador', { tela: n + i }, [x, b.altura, zc]);
      });
    }
  },

  // ----------------------------------------------------------------
  // CORREDOR: piso, teto e paredes com as texturas da própria sala,
  // com os vãos das duas portas, lâmpadas, mural, placas e um banco.
  // ----------------------------------------------------------------
  montarCorredor() {
    const C = ESCOLA.corredor;
    const H = C.altura;
    const tex = nome => `src: url(modelos/textures/${nome}_baseColor.png)`;
    // As salas ficam 9,5 cm além das paredes do corredor (espessura da parede)
    const x0 = -6.345, x1 = -3.655;
    const zMeio = (C.zMin + C.zMax) / 2, comprimento = C.zMax - C.zMin;

    // Plano genérico com textura repetida a cada "passo" metros
    const plano = (larg, alt, pos, rot, nomeTex, passo) => {
      const p = document.createElement('a-plane');
      p.setAttribute('width', larg);
      p.setAttribute('height', alt);
      p.setAttribute('position', pos);
      p.setAttribute('rotation', rot);
      p.setAttribute('material', `${tex(nomeTex)}; repeat: ${larg / passo} ${alt / passo}; roughness: 0.9`);
      this.el.appendChild(p);
    };

    plano(x1 - x0, comprimento, { x: (x0 + x1) / 2, y: 0, z: zMeio }, '-90 0 0', 'ground', 0.92);   // piso
    plano(x1 - x0, comprimento, { x: (x0 + x1) / 2, y: H, z: zMeio }, '90 0 0', 'ceilling', 1.7);  // teto

    // Parede com um vão de porta (de z0 a z1, 2 m de altura)
    const parede = (x, rotY, z0, z1) => {
      const trecho = (za, zb, ya, yb) =>
        plano(zb - za, yb - ya, { x, y: (ya + yb) / 2, z: (za + zb) / 2 }, `0 ${rotY} 0`, 'wallConcrete', 0.84);
      trecho(C.zMin, z0, 0, H);
      trecho(z1, C.zMax, 0, H);
      trecho(z0, z1, 2.0, H);       // acima da porta
    };
    parede(C.xMax, -90, 2.52, 3.52);    // leste: porta da sala de aula (olha para -X)
    parede(C.xMin, 90, -3.52, -2.52);   // oeste: porta do laboratório (olha para +X)

    // Paredes do fundo, cada uma com uma janela
    const largura = C.xMax - C.xMin, xMeio = (C.xMin + C.xMax) / 2;
    for (const [z, rotY] of [[C.zMin, 0], [C.zMax, 180]]) {
      plano(largura, H, { x: xMeio, y: H / 2, z }, `0 ${rotY} 0`, 'wallConcrete', 0.84);
      const dz = rotY === 0 ? 0.01 : -0.01;
      const moldura = document.createElement('a-plane');
      moldura.setAttribute('width', 1.36); moldura.setAttribute('height', 1.46);
      moldura.setAttribute('position', { x: xMeio, y: 1.65, z: z + dz });
      moldura.setAttribute('rotation', `0 ${rotY} 0`);
      moldura.setAttribute('material', 'color: #e9e4d8; roughness: 0.7');
      this.el.appendChild(moldura);
      const vidro = document.createElement('a-plane');
      vidro.setAttribute('width', 1.2); vidro.setAttribute('height', 1.3);
      vidro.setAttribute('position', { x: xMeio, y: 1.65, z: z + 2 * dz });
      vidro.setAttribute('rotation', `0 ${rotY} 0`);
      vidro.setAttribute('material', 'shader: flat; color: #cfe8f7');   // "céu" sempre claro
      this.el.appendChild(vidro);
    }

    // Batentes: fecham o vãozinho entre a parede da sala e a do corredor
    const batente = (xa, xb, z0, z1) => {
      const caixa = (pos, l, a, p) => {
        const b = document.createElement('a-box');
        b.setAttribute('position', pos);
        b.setAttribute('width', l); b.setAttribute('height', a); b.setAttribute('depth', p);
        b.setAttribute('material', 'color: #e9e4d8; roughness: 0.7');
        this.el.appendChild(b);
      };
      const xm = (xa + xb) / 2, esp = Math.abs(xb - xa);
      caixa({ x: xm, y: 1.0, z: z0 - 0.015 }, esp, 2.0, 0.03);
      caixa({ x: xm, y: 1.0, z: z1 + 0.015 }, esp, 2.0, 0.03);
      caixa({ x: xm, y: 2.015, z: (z0 + z1) / 2 }, esp, 0.03, z1 - z0 + 0.06);
    };
    batente(C.xMax, x1, 2.52, 3.52);
    batente(x0, C.xMin, -3.52, -2.52);

    // Lâmpadas do teto (o interruptor apaga estas também)
    for (const z of [-4, 0, 4]) {
      const l = document.createElement('a-plane');
      l.classList.add('lampada');
      l.setAttribute('width', 0.3); l.setAttribute('height', 1.2);
      l.setAttribute('position', { x: xMeio, y: H - 0.01, z });
      l.setAttribute('rotation', '90 0 0');
      l.setAttribute('material', 'shader: flat; color: #fffbe8');
      this.el.appendChild(l);
    }

    // Banco encostado na parede oeste
    const banco = document.createElement('a-box');
    const bm = C.banco;
    banco.setAttribute('position', { x: (bm.min[0] + bm.max[0]) / 2, y: 0.225, z: (bm.min[1] + bm.max[1]) / 2 });
    banco.setAttribute('width', bm.max[0] - bm.min[0]);
    banco.setAttribute('height', 0.45);
    banco.setAttribute('depth', bm.max[1] - bm.min[1]);
    banco.setAttribute('material', 'color: #9b6b43; roughness: 0.8');
    this.el.appendChild(banco);

    // Mural e placas: textos desenhados em canvas
    this.painel(1.6, 1.0, { x: C.xMax - 0.01, y: 1.55, z: -2.0 }, -90, desenharMural);
    this.painel(0.6, 0.26, { x: C.xMax - 0.01, y: 1.7, z: 2.1 }, -90,
      (g, c) => desenharPlaca(g, c, 'Sala 1', 'Ambientes Mistos'));
    this.painel(0.6, 0.26, { x: C.xMin + 0.01, y: 1.7, z: -2.1 }, 90,
      (g, c) => desenharPlaca(g, c, 'Laboratório', 'de Informática'));
  },

  painel(largura, altura, pos, rotY, desenhar) {
    const p = planoDeCanvas(largura, altura, 1024);
    desenhar(p.canvas.getContext('2d'), p.canvas);
    const el = this.criar(this.el, null, null, [pos.x, pos.y, pos.z], `0 ${rotY} 0`);
    el.setObject3D('mesh', p.malha);
  }
});

function desenharPlaca(g, c, linha1, linha2) {
  g.fillStyle = '#1f3b5c'; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#d8e2ec'; g.lineWidth = 10; g.strokeRect(14, 14, c.width - 28, c.height - 28);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 120px "Segoe UI", Arial, sans-serif';
  g.fillText(linha1, c.width / 2, c.height * 0.36);
  g.font = '80px "Segoe UI", Arial, sans-serif';
  g.fillText(linha2, c.width / 2, c.height * 0.72);
}

function desenharMural(g, c) {
  g.fillStyle = '#b98b5e'; g.fillRect(0, 0, c.width, c.height);          // cortiça
  g.strokeStyle = '#6e4d2e'; g.lineWidth = 24; g.strokeRect(0, 0, c.width, c.height);
  g.fillStyle = '#fffdf3'; g.fillRect(70, 60, c.width - 140, c.height - 120);  // folha
  g.fillStyle = '#c0392b'; g.beginPath(); g.arc(c.width / 2, 78, 12, 0, 7); g.fill(); // tachinha

  g.fillStyle = '#222'; g.textAlign = 'center';
  g.font = 'bold 50px "Segoe UI", Arial, sans-serif';
  g.fillText('Como explorar a escola', c.width / 2, 140);
  g.textAlign = 'left';
  g.font = '30px "Segoe UI", Arial, sans-serif';
  const itens = [
    'PC: W A S D para andar, arraste o mouse para olhar',
    'Celular: toque e segure para andar',
    'Quest: analógico para andar, laser + gatilho para clicar',
    'Discos azuis no chão: teletransporte',
    'Clique em portas, livros, quadros, computadores',
    'e nas pessoas da sala de aula'
  ];
  itens.forEach((t, i) => g.fillText('•  ' + t, 110, 220 + i * 56));
}
