// navegacao.js — mudar de lugar sem andar até lá.
// - Discos azuis no chão (um por ponto): clique = teletransporte.
//   Funciona igual no PC, no celular (olhar fixo) e no Quest (laser).
// - No PC e no celular, um menu na tela com os lugares principais.
// O teletransporte é instantâneo: no Quest, deslizar a câmera sozinha
// enjoa; "piscar" de um ponto a outro não.
// Vai na <a-scene>.

function teletransportar(ponto) {
  const rig = document.querySelector('#rig');
  rig.object3D.position.set(ponto.pos[0], 0, ponto.pos[1]);
  rig.object3D.rotation.y = THREE.MathUtils.degToRad(ponto.giro);

  // No PC, o giro do mouse fica na câmera: zera, para olhar na direção do ponto
  const olhar = document.querySelector('[camera]').components['look-controls'];
  if (olhar && olhar.yawObject) olhar.yawObject.rotation.y = 0;

  // Avisa a colisão de que o salto foi de propósito
  const colisao = rig.components.colisao;
  if (colisao) colisao.ultimaPosicao.copy(rig.object3D.position);
}

AFRAME.registerComponent('ponto-teleporte', {
  schema: { indice: { type: 'int' } },

  init() {
    this.el.classList.add('clicavel');
    this.el.setAttribute('geometry', 'primitive: cylinder; radius: 0.3; height: 0.02; segmentsRadial: 24');
    this.el.setAttribute('material', 'color: #4cc3d9; opacity: 0.55; transparent: true; shader: flat');
    this.el.addEventListener('click', () => teletransportar(ESCOLA.pontos[this.data.indice]));
  }
});

AFRAME.registerComponent('navegacao', {
  init() {
    // Um disco em cada ponto
    ESCOLA.pontos.forEach((p, i) => {
      const disco = document.createElement('a-entity');
      disco.setAttribute('position', { x: p.pos[0], y: 0.015, z: p.pos[1] });
      disco.setAttribute('ponto-teleporte', { indice: i });
      this.el.appendChild(disco);
    });

    // Menu HTML (não aparece dentro dos óculos, só na tela)
    const menu = document.createElement('nav');
    menu.id = 'menu';
    ESCOLA.pontos.filter(p => p.menu).forEach(p => {
      const botao = document.createElement('button');
      botao.textContent = p.nome;
      botao.addEventListener('click', e => {
        e.stopPropagation();          // não deixa o clique "vazar" para a cena
        teletransportar(p);
        botao.blur();                 // devolve o teclado (W A S D) para a cena
      });
      menu.appendChild(botao);
    });
    document.body.appendChild(menu);
  }
});
