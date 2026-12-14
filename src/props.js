import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export const V = (...a) => new T.Vector3(...a),
  tau = Math.PI * 2,
  clamp = (t) => Math.max(0, Math.min(t, 1));
export const ease = (t) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};
const library = new Map();
const cached = (key, fn) => {
  if (!library.has(key)) library.set(key, fn());
  return library.get(key);
};
const shapes = {
  orb: () => new T.SphereGeometry(1, 24, 16),
  stone: () => new T.DodecahedronGeometry(1, 1),
  ice: () => new T.OctahedronGeometry(1),
  spike: () => new T.ConeGeometry(1, 1, 12),
  tube: () => new T.CylinderGeometry(1, 1, 1, 24),
  beam: () => new T.CylinderGeometry(0.18, 1, 1, 40, 1, true),
  box: () => new RoundedBoxGeometry(1, 1, 1, 2, 0.15),
  ring: () => new T.TorusGeometry(1, 0.046, 8, 56),
  disc: () => new T.CircleGeometry(1, 36),
};
export function group(p, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  p.add(g);
  return g;
}
export function part(p, shape, col, x, y, z, sx, sy = sx, sz = sx, glow = 0, alpha = 1) {
  const m = cached(
    [col, glow, alpha].join(':'),
    () =>
      new T.MeshStandardMaterial({
        color: col,
        metalness: 0.26,
        roughness: 0.38,
        emissive: col,
        emissiveIntensity: glow,
        transparent: alpha < 1,
        opacity: alpha,
        depthWrite: alpha === 1,
        side: T.DoubleSide,
      }),
  );
  const o = new T.Mesh(cached(shape, shapes[shape]), m);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  o.castShadow = alpha === 1;
  o.receiveShadow = true;
  p.add(o);
  return o;
}
export function ring(p, c, x, y, z, r, a = 0.9) {
  const o = part(p, 'ring', c, x, y, z, r, r, r, 2, a);
  o.rotation.x = Math.PI / 2;
  return o;
}
export function light(p, col, power = 45, range = 12) {
  const l = group(p);
  l.userData.emitter = col;
  l.intensity = power;
  l.distance = range;
  return l;
}
export function route(w, k, d, side = 0) {
  const t = (((k.trackT + d / w.track.length) % 1) + 1) % 1,
    p = w.track.getPointAt(t),
    v = w.track.getTangentAt(t);
  p.x -= v.z * side;
  p.z += v.x * side;
  const h = w.track.getSurfaceInfo(p, t);
  p.y = h.height;
  return p;
}
export function sparks(w, p, c, n = 6, r = 3, life = 0.55, size = 0.5) {
  const color = cached('c' + c, () => new T.Color(c));
  for (let i = 0; i < n; i++) {
    const a = Math.random() * tau;
    w.effects.add.spawn(
      p.x,
      p.y,
      p.z,
      Math.sin(a) * r,
      Math.random() * r * 2,
      Math.cos(a) * r,
      life,
      size,
      0.04,
      color,
      color,
      0.93,
      5,
      1,
      i % 2,
    );
  }
}
export function hit(w, k, kind = 'spin') {
  if (k.ghost || k.guarded || k.starTimer > 0 || k.finished) return false;
  const ok = k.applyHit(kind);
  if (ok) {
    w.effects.burst('hitStars', k.position);
    if (k.isPlayer) w.chase.addShake(0.44);
  }
  return ok;
}
export function portal({ w, k, e, root, audio }) {
  const dir = e.id === 'S08' ? 1 : -1,
    c = dir > 0 ? 0x18ffff : 0xfe2e91;
  const gate = group(root);
  gate.position.copy(k.position);
  gate.position.y += 1.22;
  for (let i = 0; i < 5; i++) {
    const r = ring(gate, c, 0, 0, i * 0.24, 1.8 - i * 0.16);
    r.rotation.x = 0;
  }
  let done = false;
  return {
    tick(t) {
      gate.rotation.y = k.heading;
      gate.rotation.z = t * 8;
      gate.scale.setScalar(Math.sin(t * Math.PI) ** 0.4);
      if (t < 0.27) {
        gate.position.copy(k.position).addScaledVector(k.forward, 1.5);
        gate.position.y += 1.2;
      }
      if (!done && t >= 0.27) {
        done = true;
        sparks(w, k.position, c, 32, 4);
        const delta = (dir * Math.min(110, 46 * e.power)) / w.track.length;
        // Don't let backward jumps cross the timing line or forward jumps skip an entire checkpoint.
        let next = k.trackT + delta;
        if (dir < 0) next = Math.max(0.003, next);
        if (next >= 1 && k._lapCount > 0) next = 0.998;
        next %= 1;
        const speed = Math.max(14, k.speed);
        k.respawn(next + 0.003);
        k.respawnTimer = 0;
        k.respawnInvuln = 0;
        k.airborne = false;
        k.position.copy(w.track.getPointAt(next));
        k.position.y = w.track.getSurfaceInfo(k.position, next).height;
        k.speed = speed;
        k.velocity.copy(k.forward).multiplyScalar(speed);
        k.invulnTimer = 1.35;
        if (k.isPlayer) w.chase.snap(k);
        gate.position.copy(k.position);
        gate.position.y += 1.2;
        w.effects.burst('itemBox', k.position);
        audio.whoosh();
      }
    },
  };
}
export function frozen({ w, k, root, e }) {
  const ice = group(root);
  part(ice, 'orb', 0x6bcfff, 0, 0.92, 0, 1.3, 1.45, 1.6, 0.32, 0.36);
  for (let i = 0; i < 11; i++) {
    const a = (i * tau) / 11;
    const shard = part(
      ice,
      'ice',
      0x90f6ff,
      Math.sin(a) * 1.04,
      0.94,
      Math.cos(a) * 1.21,
      0.49,
      1 + Math.random() * 0.79,
      0.48,
      0.46,
      0.61,
    );
    shard.rotation.z = -Math.sin(a) * 0.25;
    shard.rotation.x = Math.cos(a) * 0.22;
  }
  return {
    tick(t) {
      k.frozen = true;
      k.input.item = false;
      ice.position.copy(k.position);
      ice.rotation.y = k.heading;
      ice.scale.setScalar(Math.min(1, t * 11, (1 - t) * 10));
      if (Math.random() < 0.15) w.effects.burst('smoke', k.position);
      sparks(w, k.position, 0xbdffff, 2, 1.8);
    },
    stop() {
      k.frozen = false;
      sparks(w, k.position, 0x81eaff, 24, 4);
    },
  };
}
