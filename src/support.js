import { group, part, ring, light, sparks, frozen, portal, hit, ease } from './props.js';
function boost({ w, e, k, root }) {
  const superMode = e.id === 'S02',
    c = superMode ? 0x27efff : 0xff8b13;
  k.superNitro = superMode;
  k.applyBoost(e.duration / 1000, (superMode ? 1.7 : 0.88) * Math.min(1.45, e.power), 'live');
  const jets = [-1, 1].map((s) => {
    const g = group(root, 0.22 * s, 0.63, -1.37);
    for (const [r, col, l] of [
      [0.135, c, 1],
      [0.088, 0xfff8ce, 0.74],
    ]) {
      const f = part(g, 'spike', col, 0, 0, -l / 2, r, l, r, 3, 0.85);
      f.rotation.x = -Math.PI / 2;
    }
    return g;
  });
  const glow = light(root, c, 7, 4);
  glow.position.set(0, 0.65, -1.65);
  return {
    tick(t) {
      root.position.copy(k.position);
      root.rotation.y = k.heading;
      for (const j of jets) j.scale.z = (superMode ? 1.38 : 0.76) + Math.sin(t * 114) * 0.19;
      sparks(w, k.position, c, 2, 1, 0.25);
    },
    stop() {
      k.superNitro = false;
      if (k.boostSource === 'live') {
        k.boostTimer = 0;
        k.boostStrength = 1;
      }
    },
  };
}
function guard({ w, k, e, q, root, audio }) {
  const star = e.id === 'S04',
    ghost = e.id === 'S10',
    c = star ? 0xffc126 : ghost ? 0xa765ff : 0x00eafe;
  q.cancel((x) => x.fx.k === k && ['D03', 'D04', 'D05', 'D06', 'S06'].includes(x.e.id));
  const restore = [];
  if (ghost) {
    k.ghost = true;
    const mats = new Map();
    k.model.root.traverse((o) => {
      if (!o.isMesh) return;
      const original = o.material;
      if (!mats.has(original)) {
        const m = original.clone();
        m.transparent = true;
        m.opacity = 0.28;
        m.depthWrite = false;
        mats.set(original, m);
      }
      o.material = mats.get(original);
      restore.push(() => {
        o.material = original;
      });
    });
    restore.push(() => mats.forEach((m) => m.dispose()));
  } else if (star) k.startStar(e.duration / 1000);
  else {
    k.guarded = true;
    part(root, 'orb', c, 0, 1, 0, 1.74, 1.74, 1.74, 0.7, 0.19);
  }
  const arcs = [0, 1, 2].map((i) => ring(root, c, 0, 1, 0, 1.69 - i * 0.12, 0.62));
  audio.chime();
  return {
    tick(t) {
      root.position.copy(k.position);
      arcs.forEach((o, i) => o.rotation.set(t * 7 + i, t * 5 - i, t * 6));
      sparks(w, k.position, c, star ? 5 : 2, 1.4, 0.55);
    },
    stop() {
      restore.forEach((fn) => fn());
      k.ghost = false;
      k.guarded = false;
      if (star) k.starTimer = 0;
    },
  };
}
function repair({ w, k, q, root, audio }) {
  q.cancel((x) => x.fx.k === k && ['D03', 'D04', 'D05', 'D06', 'S06'].includes(x.e.id));
  k.spinTimer = k.stallTimer = k.squashTimer = 0;
  k._endShrink();
  k.hitKind = null;
  audio.chime();
  const scan = ring(root, 0x1affa1, 0, 0, 0, 1.5);
  for (const a of [0, Math.PI / 2])
    part(root, 'box', 0x38ff90, 0, 2.54, 0, 0.22, 0.8, 0.18, 1.4).rotation.z = a;
  return {
    tick(t) {
      root.position.copy(k.position);
      root.rotation.y = k.heading;
      scan.position.y = t * 2.3;
      sparks(w, k.position, 0x32ff91, 3, 1.4);
    },
  };
}
function rocket({ w, k, root, audio, source }) {
  const p = (source || w.player).position.clone();
  p.y += 1.25;
  part(root, 'tube', 0xffedbc, 0, 0, 0, 0.28, 1.25, 0.28).rotation.x = Math.PI / 2;
  part(root, 'spike', 0xff2b3f, 0, 0, 0.82, 0.29, 0.54, 0.29).rotation.x = Math.PI / 2;
  for (const s of [-1, 1])
    part(root, 'box', 0xf73851, s * 0.32, 0, -0.46, 0.3, 0.09, 0.44).rotation.y = s * -0.5;
  part(root, 'spike', 0xff7f00, 0, 0, -0.97, 0.22, 0.93, 0.22, 2).rotation.x = -Math.PI / 2;
  audio.whoosh();
  let done = false;
  return {
    tick(t) {
      if (done) return;
      const u = Math.min(1, t / 0.68),
        end = k.position.clone();
      end.y += 0.74;
      root.position.lerpVectors(p, end, u);
      root.position.y += Math.sin(u * Math.PI) * 3;
      root.lookAt(end);
      sparks(w, root.position, 0xff7115, 5, 0.7, 0.25);
      if (u >= 1) {
        root.visible = false;
        hit(w, k, 'tumble');
        w.effects.burst('explosion', end);
        audio.explosion(0.72);
        done = true;
      }
    },
  };
}
function giant({ w, k, e, root, audio }) {
  const wave = ring(root, 0xffd735, 0, 0.14, 0, 2);
  audio.whoosh();
  return {
    tick(t) {
      k.giant = 1 + Math.min(1.25, e.power * 0.86) * ease(Math.min(t, 1 - t) * 6);
      root.position.copy(k.position);
      wave.scale.setScalar(k.giant * 1.15);
      sparks(w, k.position, 0xffc12b, 2, 1.8);
    },
    stop() {
      k.giant = 1;
    },
  };
}
export const support = {
  S01: boost,
  S02: boost,
  S03: guard,
  S04: guard,
  S05: repair,
  S06: frozen,
  S07: rocket,
  S08: portal,
  S09: giant,
  S10: guard,
};
