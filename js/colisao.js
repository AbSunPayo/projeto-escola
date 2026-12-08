// colisao.js — impede o usuário de atravessar paredes e móveis.
// Vai no #rig (quem anda). Roda no "tock", DEPOIS do movement-controls
// já ter movido o rig neste quadro: se o passo foi inválido, desfazemos.
//
// Regra: a cabeça precisa estar DENTRO de alguma área andável
// (sala, corredor ou porta aberta) e FORA de todos os sólidos.

AFRAME.registerComponent('colisao', {
  schema: {
    raio: { default: 0.15 }  // folga em volta da cabeça, em metros
  },

  init() {
    this.camera = this.el.querySelector('[camera]');
    this.cabeca = new THREE.Vector3();
    this.ultimaPosicao = this.el.object3D.position.clone();

    // Modo depuração: abrir com ?caixas na URL mostra áreas e sólidos
    if (location.search.includes('caixas')) this.mostrarCaixas();
  },

  livre(x, z) {
    const r = this.data.raio;

    const naArea = ESCOLA.areas.some(a =>
      (!a.porta || ESCOLA.portasAbertas[a.porta]) &&
      x > a.min[0] + r && x < a.max[0] - r &&
      z > a.min[1] + r && z < a.max[1] - r);
    if (!naArea) return false;

    for (const s of ESCOLA.solidos) {
      if (x > s.min[0] - r && x < s.max[0] + r &&
          z > s.min[1] - r && z < s.max[1] + r) return false;
    }
    return true;
  },

  tock() {
    const rig = this.el.object3D.position;
    const antes = this.ultimaPosicao;

    // Onde está a cabeça no mundo (no Quest ela pode estar
    // deslocada do centro do rig, porque a pessoa anda de verdade)
    this.camera.object3D.getWorldPosition(this.cabeca);
    const dx = this.cabeca.x - rig.x;
    const dz = this.cabeca.z - rig.z;

    if (!this.livre(this.cabeca.x, this.cabeca.z)) {
      // Deslizar: tenta manter só o movimento em X, depois só em Z.
      if (this.livre(rig.x + dx, antes.z + dz))      rig.z = antes.z;
      else if (this.livre(antes.x + dx, rig.z + dz)) rig.x = antes.x;
      else { rig.x = antes.x; rig.z = antes.z; }
    }
    this.ultimaPosicao.copy(rig);
  },

  // Áreas andáveis em verde, sólidos em vermelho (só com ?caixas)
  mostrarCaixas() {
    const desenhar = (r, cor, altura) => {
      const caixa = document.createElement('a-box');
      caixa.setAttribute('position', {
        x: (r.min[0] + r.max[0]) / 2, y: altura / 2, z: (r.min[1] + r.max[1]) / 2 });
      caixa.setAttribute('width', r.max[0] - r.min[0]);
      caixa.setAttribute('depth', r.max[1] - r.min[1]);
      caixa.setAttribute('height', altura);
      caixa.setAttribute('material', `color: ${cor}; opacity: 0.3; transparent: true; depthWrite: false`);
      this.el.sceneEl.appendChild(caixa);
    };
    ESCOLA.areas.forEach(a => desenhar(a, a.porta ? 'yellow' : 'lime', 0.02));
    ESCOLA.solidos.forEach(s => desenhar(s, 'red', 1));
  }
});
