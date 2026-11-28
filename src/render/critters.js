// The room stirring as a round begins, drawn only: now and then a few bats burst out of a
// corner and flap away up into the dark, dust and grit sift down from the ceiling, or a spider
// scuttles across a wall and into a crack. Only where the heroes can see (an unseen room keeps
// its secrets), never under reduced motion.

import * as THREE from 'three';
import { tween, wait, calm, linear, keepAwake } from './tween.js';

const SEEN = 0.7; // a tile's fog level the heroes see now (board.js)
const DARK = new THREE.MeshStandardMaterial({ color: 0x15110f, roughness: 0.9 });
const WING = new THREE.MeshStandardMaterial({ color: 0x3a2c28, roughness: 0.8 }); // one-sided: both faces are in the geometry
const BODY = new THREE.SphereGeometry(0.035, 6, 5);
// A bat's wing: a triangle from the body out to its tip, flapped about the body's long axis.
const WING_GEO = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.03, 0.13, 0.01, 0.0, 0, 0, 0.04, 0.09, 0, 0.05], 3));
  g.setIndex([0, 1, 2, 2, 1, 3, 2, 1, 0, 3, 1, 2]);
  g.computeVertexNormals();
  return g;
})();
const LEG = new THREE.CylinderGeometry(0.004, 0.004, 0.07, 3).rotateZ(Math.PI / 2);

const pick = (list) => list[Math.floor(Math.random() * list.length)];

function bat() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(BODY, DARK));
  const wings = [1, -1].map((side) => {
    const pivot = new THREE.Group();
    const w = new THREE.Mesh(WING_GEO, WING);
    w.scale.x = side;
    pivot.add(w);
    g.add(pivot);
    return pivot;
  });
  g.userData.wings = wings;
  g.scale.setScalar(2);
  return g;
}

function spider() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(BODY, DARK);
  body.scale.set(0.8, 0.5, 1.1);
  g.add(body);
  const legs = [];
  for (const side of [1, -1]) {
    for (let i = 0; i < 4; i++) {
      const l = new THREE.Mesh(LEG, DARK);
      l.position.set(side * 0.04, 0, -0.03 + i * 0.02);
      l.rotation.y = side * (0.5 - i * 0.33);
      g.add(l);
      legs.push(l);
    }
  }
  g.userData.legs = legs;
  g.scale.setScalar(1.8);
  return g;
}

export class Critters {
  constructor(board, lift) {
    this.board = board;
    this.lift = lift;
    this.group = new THREE.Group();
    board.group.add(this.group);
    this.busy = false;
  }

  /** Floor tiles the heroes see now. */
  seenFloor() {
    const out = [];
    for (const [k, cell] of this.board.cells) {
      if ((cell.f ?? 0) < SEEN) continue;
      const [x, z] = k.split(',').map(Number);
      if (!this.board.grid.isWall(x, z) && !this.board.grid.chasms.has(k)) out.push({ x, z });
    }
    return out;
  }

  /** A round begins: now and then something stirs (one thing a round at most). */
  round(n) {
    if (calm() || this.busy || n < 2) return;
    const roll = Math.random();
    const floor = this.seenFloor();
    if (floor.length < 6) return;
    if (roll < 0.22) this.bats(floor);
    else if (roll < 0.4) this.dust(floor);
    else if (roll < 0.55) this.spider(floor);
  }

  /** Tiles beside a wall (x, z), with the way out of the wall (dx, dz). */
  byWalls(floor) {
    const grid = this.board.grid;
    const out = [];
    for (const t of floor) {
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (grid.isWall(t.x - dx, t.z - dz)) out.push({ ...t, dx, dz });
      }
    }
    return out;
  }

  /** A few bats out of a corner, flapping up and away across the room into the dark above. */
  async bats(floor) {
    const walls = this.byWalls(floor);
    if (!walls.length) return;
    this.busy = true;
    const from = pick(walls);
    const far = floor.reduce((best, t) => (Math.hypot(t.x - from.x, t.z - from.z) > Math.hypot(best.x - from.x, best.z - from.z) ? t : best), from);
    const n = 3 + Math.floor(Math.random() * 3);
    keepAwake(2600);
    await Promise.all(Array.from({ length: n }, async (_, i) => {
      const b = bat();
      const y0 = this.lift(from.x, from.z) + 0.7;
      const start = new THREE.Vector3(from.x - from.dx * 0.4, y0, from.z - from.dz * 0.4);
      const end = new THREE.Vector3(far.x + (Math.random() - 0.5) * 2, y0 + 3.2, far.z + (Math.random() - 0.5) * 2);
      const wob = new THREE.Vector3((Math.random() - 0.5) * 1.2, 0, (Math.random() - 0.5) * 1.2);
      const rate = 26 + Math.random() * 10;
      b.position.copy(start);
      this.group.add(b);
      await wait(i * 110);
      const last = b.position.clone();
      await tween(1700 + Math.random() * 500, (t) => {
        b.position.lerpVectors(start, end, t).addScaledVector(wob, Math.sin(t * Math.PI * 2));
        b.position.y += Math.sin(t * Math.PI) * -0.4 + Math.sin(t * 40) * 0.04; // dips low, then climbs, fluttering
        const dir = b.position.clone().sub(last);
        if (dir.lengthSq() > 1e-6) b.rotation.y = Math.atan2(dir.x, dir.z);
        last.copy(b.position);
        const flap = Math.sin(t * rate) * 0.9;
        b.userData.wings[0].rotation.z = flap;
        b.userData.wings[1].rotation.z = -flap;
      }, linear);
      b.removeFromParent();
    }));
    this.busy = false;
  }

  /** Dust and grit sifting down from the ceiling over a tile or two. */
  dust(floor) {
    const n = 1 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const t = pick(floor);
      wait(i * 380).then(() => this.board.sift(t.x, t.z, 1.6));
    }
    keepAwake(1500);
  }

  /** A spider scuttling across a wall face the camera sees, then into a crack. */
  async spider(floor) {
    const view = this.board.stage?.view?.() ?? { x: 1, z: 1 };
    const faces = this.byWalls(floor).filter((w) => w.dx * view.x + w.dz * view.z > 0);
    if (!faces.length) return;
    this.busy = true;
    const w = pick(faces);
    const s = spider();
    // On the wall's face: across it (along the face) from one side, climbing as it goes.
    const along = new THREE.Vector3(-w.dz, 0, w.dx);
    const face = new THREE.Vector3(w.x - w.dx * 0.49, 0, w.z - w.dz * 0.49);
    const floorY = this.lift(w.x, w.z);
    const a = face.clone().addScaledVector(along, -0.4).setY(floorY + 0.15 + Math.random() * 0.2);
    const b = face.clone().addScaledVector(along, 0.35).setY(floorY + 0.55 + Math.random() * 0.25);
    s.lookAt(new THREE.Vector3(w.dx, 0, w.dz)); // belly to the wall
    s.rotateX(Math.PI / 2);
    s.position.copy(a);
    this.group.add(s);
    keepAwake(2400);
    // Scuttles in bursts with stops, then shrinks into a crack.
    const legs = s.userData.legs;
    await tween(2200, (t) => {
      const burst = t < 0.85 ? (Math.floor(t * 6) + Math.min(1, (t * 6 % 1) * 1.6)) / 5.1 : 1;
      s.position.lerpVectors(a, b, Math.min(1, burst));
      const moving = t < 0.85 && (t * 6 % 1) < 0.62;
      legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(t * 90 + i * 1.7) * 0.5 : 0; });
      s.scale.setScalar(t > 0.88 ? 1 - (t - 0.88) / 0.12 : 1);
    }, linear);
    s.removeFromParent();
    this.busy = false;
  }
}
