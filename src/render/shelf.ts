import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Backdrop } from './stage';

/** Display cabinet layout: 3 shelves of 2 buddies. */
export const SHELF = {
  cols: 2,
  rows: 3,
  slotW: 1.25,
  slotH: 1.45,
  board: 0.08,
  depth: 0.75,
  /** Buddy height inside a slot. */
  buddyH: 1.08,
  get width(): number {
    return this.cols * this.slotW + 2 * this.board;
  },
  get height(): number {
    return this.rows * this.slotH + (this.rows + 1) * this.board;
  },
  /** Where a buddy stands (feet position) in slot `i` (0 = top left). */
  slot(i: number): THREE.Vector3 {
    const r = Math.floor(i / this.cols);
    const c = i % this.cols;
    const fromBottom = this.rows - 1 - r;
    return new THREE.Vector3(
      (c - (this.cols - 1) / 2) * this.slotW,
      this.board + fromBottom * (this.slotH + this.board),
      0.02,
    );
  },
};

/** A cozy wooden display cabinet on a pastel wall, with a string of twinkling lights. */
export function buildShelfBackdrop(): Backdrop {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const W = SHELF.width;
  const H = SHELF.height;
  const D = SHELF.depth;
  const T = SHELF.board;
  const wood = new THREE.MeshStandardMaterial({ color: '#e6b88a', roughness: 0.62 });
  const woodDark = new THREE.MeshStandardMaterial({ color: '#cf9a6a', roughness: 0.7 });
  const back = new THREE.MeshStandardMaterial({ color: '#ffe4ec', roughness: 0.9 });
  const wall = new THREE.MeshStandardMaterial({ color: '#fbe9dc', roughness: 1 });
  mats.push(wood, woodDark, back, wall);
  const box = (
    w: number,
    h: number,
    d: number,
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
  ) => {
    const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.35);
    geos.push(g);
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const zc = -D / 2 + 0.05;
  // Back panel, sides, top and the shelf boards.
  box(W, H, 0.05, back, 0, H / 2, zc - D / 2 + 0.02);
  box(T, H + 0.04, D, wood, -W / 2 + T / 2, H / 2, zc);
  box(T, H + 0.04, D, wood, W / 2 - T / 2, H / 2, zc);
  for (let r = 0; r <= SHELF.rows; r++) {
    const y = r * (SHELF.slotH + T) + T / 2;
    box(W, T, D, wood, 0, y, zc);
    // A slightly darker lip on the front edge of each board.
    box(W - 0.02, T * 0.7, 0.04, woodDark, 0, y - T * 0.1, zc + D / 2);
  }
  // Crown on top and a plinth below.
  box(W + 0.16, 0.12, D + 0.1, woodDark, 0, H + 0.06, zc);
  box(W + 0.06, 0.16, D + 0.02, woodDark, 0, -0.06, zc);
  // Wall and floor.
  const wallG = new THREE.PlaneGeometry(30, 20);
  geos.push(wallG);
  const wallM = new THREE.Mesh(wallG, wall);
  wallM.position.set(0, 8, zc - D / 2 - 0.05);
  wallM.receiveShadow = true;
  group.add(wallM);
  const floorG = new THREE.PlaneGeometry(30, 12);
  geos.push(floorG);
  const floorMat = new THREE.MeshStandardMaterial({ color: '#f1d2bd', roughness: 0.95 });
  mats.push(floorMat);
  const floor = new THREE.Mesh(floorG, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.14;
  floor.receiveShadow = true;
  group.add(floor);

  // Fairy lights along the crown.
  const N = 14;
  const bulbG = new THREE.SphereGeometry(0.035, 10, 8);
  geos.push(bulbG);
  const bulbM = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
  mats.push(bulbM);
  const bulbs = new THREE.InstancedMesh(bulbG, bulbM, N);
  const cols = ['#ffd36b', '#ff9fb8', '#9fe3ff', '#b8ffb0', '#e0b3ff'].map(
    (c) => new THREE.Color(c),
  );
  const base: THREE.Color[] = [];
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1);
    const x = (k - 0.5) * (W + 0.1);
    const sag = Math.sin(k * Math.PI * 3) ** 2 * 0.05;
    m4.makeTranslation(x, H - 0.02 - sag, zc + D / 2 + 0.06);
    bulbs.setMatrixAt(i, m4);
    base.push(cols[i % cols.length]!);
    bulbs.setColorAt(i, base[i]!);
  }
  group.add(bulbs);
  const tmp = new THREE.Color();

  return {
    group,
    skyTop: '#fde3d4',
    skyBottom: '#fff4ec',
    light: { ambient: 1.25, keyIntensity: 1.9, hemiGround: '#e8c4ad' },
    update(t) {
      for (let i = 0; i < N; i++) {
        const tw = 0.65 + 0.35 * Math.sin(t * 2.2 + i * 1.7);
        bulbs.setColorAt(i, tmp.copy(base[i]!).multiplyScalar(tw * 1.4));
      }
      bulbs.instanceColor!.needsUpdate = true;
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      bulbs.dispose();
    },
  };
}

/** A little name plaque in the rarity colour at the front of a slot. */
export function plaque(color: string): THREE.Mesh {
  const g = new RoundedBoxGeometry(0.46, 0.07, 0.03, 2, 0.012);
  const m = new THREE.MeshStandardMaterial({
    color: color === 'rainbow' ? '#ff7ad9' : color,
    roughness: 0.35,
    metalness: 0.2,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.userData.dispose = () => {
    g.dispose();
    m.dispose();
  };
  return mesh;
}

/** A small closed gift box for empty slots ("more to find!"). */
export function mysteryBox(): THREE.Group {
  const g = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const add = (geo: THREE.BufferGeometry, color: string, y: number, sx = 1, sz = 1): void => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
    geos.push(geo);
    mats.push(m);
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.y = y;
    mesh.scale.set(sx, 1, sz);
    g.add(mesh);
  };
  add(new RoundedBoxGeometry(0.42, 0.36, 0.42, 2, 0.04), '#ffffff', 0.18);
  add(new RoundedBoxGeometry(0.46, 0.09, 0.46, 2, 0.03), '#ffc2d4', 0.4);
  add(new THREE.BoxGeometry(0.07, 0.37, 0.43), '#ff8fb1', 0.185);
  add(new THREE.BoxGeometry(0.43, 0.37, 0.07), '#ff8fb1', 0.185);
  add(new THREE.TorusGeometry(0.06, 0.022, 8, 16), '#ff8fb1', 0.48, 1.2, 1);
  g.rotation.y = 0.5;
  g.userData.dispose = () => {
    geos.forEach((x) => x.dispose());
    mats.forEach((x) => x.dispose());
  };
  return g;
}
