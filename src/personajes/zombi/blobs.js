// Sombra de contacto de la horda: un único InstancedMesh de planos con degradado radial (una instancia por zombi vivo visible).
import * as THREE from 'three';

export class Blobs {
  constructor(escena, cap = 700) {
    const N = 64, c = document.createElement('canvas'); c.width = c.height = N;
    const x = c.getContext('2d'), g = x.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.85)'); g.addColorStop(0.45, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, N, N);
    this.tex = new THREE.CanvasTexture(c);
    this.geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 1; this.mesh.name = 'horda-blobs';
    this.cap = cap; this.n = 0; this.m = new THREE.Matrix4();
    escena.add(this.mesh);
  }
  inicio() { this.n = 0; }
  anadir(x, z, tam) {
    if (this.n >= this.cap) return;
    const e = this.mesh.instanceMatrix.array, o = this.n++ * 16;
    e[o] = tam; e[o + 1] = 0; e[o + 2] = 0; e[o + 3] = 0; e[o + 4] = 0; e[o + 5] = 1; e[o + 6] = 0; e[o + 7] = 0;
    e[o + 8] = 0; e[o + 9] = 0; e[o + 10] = tam; e[o + 11] = 0; e[o + 12] = x; e[o + 13] = 0.03; e[o + 14] = z; e[o + 15] = 1;
  }
  fin() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
  limpiar() { this.mesh.parent?.remove(this.mesh); this.mesh.dispose(); this.geo.dispose(); this.mat.dispose(); this.tex.dispose(); }
}
