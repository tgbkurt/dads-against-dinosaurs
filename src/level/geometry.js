import * as THREE from 'three';

// Merges many boxes into one geometry per material (few draw calls).
const FACES = {
  px: { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], u: 'z', v: 'y' },
  nx: { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], u: 'z', v: 'y' },
  py: { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], u: 'x', v: 'z' },
  pz: { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], u: 'x', v: 'y' },
  nz: { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], u: 'x', v: 'y' },
};
const DEFAULT_FACES = ['px', 'nx', 'py', 'pz', 'nz']; // the bottom face is never seen
const color = new THREE.Color();

export class Batch {
  constructor(uvMeters = 1) {
    this.uvMeters = uvMeters;
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.col = [];
    this.idx = [];
  }

  quad(points, normal, uvs, tint = '#fff', gain = 1) {
    const base = this.pos.length / 3;
    color.set(tint);
    points.forEach((p, i) => {
      this.pos.push(...p);
      this.nor.push(...normal);
      this.uv.push(...uvs[i]);
      this.col.push(color.r * gain, color.g * gain, color.b * gain);
    });
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /** Centre (x, z), base y, size (w, h, d). */
  box(x, y, z, w, h, d, tint, faces = DEFAULT_FACES) {
    for (const name of faces) {
      const f = FACES[name];
      const pts = f.c.map(([i, j, k]) => [x + (i - 0.5) * w, y + j * h, z + (k - 0.5) * d]);
      const axis = { x: 0, y: 1, z: 2 };
      const uvs = pts.map((p) => [p[axis[f.u]] / this.uvMeters, p[axis[f.v]] / this.uvMeters]);
      this.quad(pts, f.n, uvs, tint);
    }
  }

  get empty() {
    return this.idx.length === 0;
  }

  toGeometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}
