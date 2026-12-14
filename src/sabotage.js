import { V, group, part, light, ring, sparks, route, hit, portal, frozen, tau, clamp } from './props.js';
import { createItemModel } from './models.js';
const all = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const blocked = (k) => k.guarded || k.ghost || k.starTimer > 0 || k.lift > 0;
function zombie(p, i) {
  const g = group(p),
    skin = 0x79c851,
    shirt = [0x8c4195, 0x2e5999, 0xbb5329][i % 3];
  part(g, 'box', shirt, 0, 1.1, 0, 0.82, 0.93, 0.57);
  part(g, 'box', skin, 0, 1.96, 0, 1.05, 0.95, 0.94);
  part(g, 'box', 0x1e3734, 0, 2.42, -0.05, 1.14, 0.24, 0.88).rotation.z = 0.08;
  part(g, 'box', 0x3f2730, 0.03, 1.74, 0.485, 0.49, 0.16, 0.06);
  const legs = [];
  for (const s of [-1, 1]) {
    part(g, 'orb', 0xffffcb, s * 0.225, 2.07, 0.433, 0.19, 0.205, 0.12);
    part(g, 'orb', 0x172632, s * 0.23, 2.06, 0.54, 0.081);
    part(g, 'box', 0xffffe1, s * 0.1, 1.77, 0.53, 0.085, 0.12, 0.08);
    const a = group(g, s * 0.47, 1.43, 0);
    part(a, 'box', shirt, 0, 0, 0.21, 0.27, 0.26, 0.53);
    part(a, 'box', skin, 0, 0, 0.66, 0.23, 0.22, 0.52);
    a.rotation.x = s * 0.25;
    const leg = group(g, s * 0.225, 0.79, 0);
    part(leg, 'box', 0x34455d, 0, -0.3, 0, 0.36, 0.71, 0.39);
    part(leg, 'box', 0x231b33, 0, -0.64, 0.07, 0.43, 0.24, 0.58);
    legs.push(leg);
  }
  return { g, legs };
}
function obstacles({ w, k, e, root, audio }) {
  const banana = e.id === 'D01',
    oil = e.id === 'D02',
    boulder = e.id === 'D07';
  const time = e.duration / 1000,
    speed = Math.max(12, Math.min(55, k.speed)),
    spacing = Math.min(45, speed * time * 0.43);
  const lane = Math.max(-8, Math.min(8, k.lateral || 0));
  const props = all(boulder ? 1 : oil ? 2 : Math.min(11, Math.ceil((banana ? 5 : 3) * e.power)), (i) => {
    const side = lane + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (banana ? 1.85 : 2.6);
    const p = route(w, k, spacing + i * 2, Math.max(-10, Math.min(10, side)));
    const obj = group(root);
    obj.position.copy(p);
    let actor;
    if (banana) {
      const peel = createItemModel('banana');
      peel.scale.setScalar(1.7);
      obj.add(peel);
    } else if (oil) {
      for (let j = 0; j < 8; j++) {
        const disk = part(
          obj,
          'orb',
          j % 2 ? 0x151126 : 0x24204b,
          Math.sin(j) * 1.5,
          0.055,
          Math.cos(j) * 1.7,
          1.97,
          0.055,
          2.2,
          0.04,
          0.94,
        );
        disk.rotation.y = j;
      }
      ring(obj, 0x7382fc, 0, 0.093, 0, 2.1, 0.35);
    } else if (boulder) {
      part(obj, 'stone', 0x695849, 0, 0, 0, 3.36);
      for (let j = 0; j < 22; j++)
        part(
          obj,
          'stone',
          j % 2 ? 0x936550 : 0x473b39,
          Math.cos(j) * 2.68,
          Math.sin(j * 2),
          Math.sin(j) * 2.68,
          0.81,
          0.99,
          0.8,
        );
    } else actor = zombie(obj, i);
    return { i, obj, p, actor, side, seen: new Set() };
  });
  const start = k.trackT;
  return {
    tick(t, dt) {
      const timeS = t * time;
      for (const { obj, p, actor, i, side, seen } of props) {
        if (!obj.visible) continue;
        if (banana) {
          const u = clamp((timeS - i * 0.055) / Math.min(0.66, time * 0.31));
          obj.position.y = p.y + 0.46 + 12 * (1 - u * u);
          obj.rotation.y = i + u * 5;
          obj.rotation.z = (1 - u) * 5;
        } else if (boulder) {
          obj.position.copy(route(w, { trackT: start }, spacing + 12 - timeS * 13, side));
          obj.position.y += 3.18;
          obj.rotation.x -= dt * 4;
          if (Math.random() < 0.25) w.effects.burst('landingDust', obj.position.clone().add(V(0, -3, 0)));
        } else if (actor) {
          const a = timeS * 6 + i;
          actor.g.rotation.y = k.heading + Math.PI + 0.4 * Math.cos(a * 0.26);
          actor.g.position.set(Math.sin(a * 0.27) * 2, 0.12 * Math.abs(Math.cos(a)), Math.cos(a * 0.27) * 1.3);
          actor.legs[0].rotation.x = Math.sin(a) * 0.62;
          actor.legs[1].rotation.x = -Math.sin(a) * 0.62;
          actor.g.rotation.z = 0.12 * Math.cos(a);
        }
        const pos = actor ? obj.position.clone().add(actor.g.position) : obj.position;
        const radius = boulder ? 4.5 : oil ? 3.6 : 1.94;
        for (const car of w.karts) {
          if (
            seen.has(car) ||
            blocked(car) ||
            Math.hypot(pos.x - car.position.x, pos.z - car.position.z) > radius ||
            Math.abs(pos.y - car.position.y) > (boulder ? 5 : 2.2)
          )
            continue;
          seen.add(car);
          if (hit(w, car, boulder ? 'tumble' : 'spin')) {
            if (oil) {
              car.velocity.x += Math.cos(car.heading) * 10;
              car.velocity.z -= Math.sin(car.heading) * 10;
            }
            if (banana || actor) {
              obj.visible = false;
              w.effects.burst('itemBox', pos);
              break;
            }
            if (boulder) audio.explosion(0.5);
          }
        }
      }
    },
  };
}
function fault({ w, k, root, e }) {
  const tire = e.id === 'D03',
    reverse = e.id === 'D04';
  const wheel = k.model.parts.wheels[0];
  if (reverse) {
    for (const s of [-1, 1]) {
      part(root, 'spike', 0xff4561, s * 0.88, 2.57, 0, 0.28, 0.6, 0.26, 1).rotation.z = (-s * Math.PI) / 2;
      part(root, 'box', 0xff4561, s * 0.35, 2.57, 0, 0.66, 0.12, 0.14, 1);
    }
  } else if (tire) {
    k.flat = true;
    part(root, 'ring', 0xff402a, 0.66, 0.34, -0.85, 0.37, 0.22, 0.37, 1).rotation.y = Math.PI / 2;
  } else {
    k.failed = true;
    light(root, 0xff4600, 8, 3).position.y = 0.84;
  }
  return {
    tick(t, dt) {
      root.position.copy(k.position);
      root.rotation.y = k.heading;
      if (reverse) {
        k.input.steer *= -1;
        root.position.y += Math.sin(t * 17) * 0.1;
      } else if (tire) {
        wheel.scale.y = 0.47;
        wheel.position.y = 0.16;
        k.input.steer += Math.sin(t * 53) * Math.min(0.34, e.power * 0.19);
        sparks(w, route(w, k, -1, 0.65), 0xffad22, 1, 1.4, 0.23);
      } else {
        k.input.throttle = 0;
        k.boostTimer = 0;
        k.velocity.multiplyScalar(Math.exp(-dt * 2.2 * e.power));
        const p = k.position.clone().addScaledVector(k.forward, -1);
        p.y += 0.8;
        if (Math.random() < 0.24) w.effects.burst('smoke', p);
        sparks(w, p, 0xff5e00, 3, 1.4, 0.35);
      }
    },
    stop() {
      if (tire) {
        wheel.scale.y = 1;
        wheel.position.y = 0.33;
        k.flat = false;
      } else if (!reverse) k.failed = false;
    },
  };
}
function patrol({ w, k, e, root, audio }) {
  const white = 0xe9f0f6,
    dark = 0x0b1d38,
    lamps = [];
  part(root, 'box', white, 0, 0.67, 0, 2.2, 0.86, 3.76);
  part(root, 'box', dark, 0, 1.24, -0.15, 1.92, 0.89, 2.29);
  part(root, 'box', white, 0, 1.72, -0.15, 1.94, 0.165, 2.22);
  part(root, 'box', dark, 0, 0.91, 1.4, 2.14, 0.26, 0.98);
  for (const s of [-1, 1]) {
    const c = s > 0 ? 0xff0924 : 0x166aff;
    part(root, 'box', c, s * 0.45, 1.89, -0.15, 0.86, 0.24, 0.43, 2);
    const l = light(root, c, 24, 7);
    l.position.set(s * 0.7, 2, -0.15);
    lamps.push(l);
    part(root, 'box', 0xffda60, s * 1.1, 0.82, 0, 0.06, 0.45, 0.58, 0.3).rotation.x = 0.785;
    part(root, 'box', 0xfff6d1, s * 0.69, 0.76, 1.9, 0.52, 0.21, 0.08, 2);
    for (const z of [-1.15, 1.15]) {
      part(root, 'tube', 0x121527, s * 1.03, 0.42, z, 0.42, 0.32, 0.42).rotation.z = Math.PI / 2;
      part(root, 'tube', 0xbacbde, s * 1.2, 0.42, z, 0.22, 0.05, 0.22).rotation.z = Math.PI / 2;
    }
  }
  let beep = -1,
    caught = false;
  return {
    tick(t, dt) {
      const a = t * e.duration * 0.001;
      const side = (k.lateral || 0) + Math.sin(t * 6.28) * 3.9;
      const p = route(w, k, Math.min(16, -8 + t * 18), side);
      if (t === 0) root.position.copy(p);
      else root.position.lerp(p, 1 - Math.exp(-dt * 22));
      root.rotation.y = k.heading;
      lamps.forEach((l, i) => (l.intensity = Math.sin(a * 18 + i * Math.PI) > 0 ? 49 : 0));
      if (Math.floor(a * 3) !== beep) {
        beep = Math.floor(a * 3);
        audio.beep(beep % 2 ? 580 : 840, 0.29, 'sine', 0.105);
      }
      if (!caught && root.position.distanceTo(k.position) < 2.6 && !blocked(k)) {
        caught = hit(w, k);
      }
    },
  };
}
export const sabotage = {
  D01: obstacles,
  D02: obstacles,
  D03: fault,
  D04: fault,
  D05: fault,
  D06: frozen,
  D07: obstacles,
  D08: obstacles,
  D09: patrol,
  D10: portal,
};
