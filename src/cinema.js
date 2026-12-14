import * as THREE from 'three';
import { V, group, part, ring, light, route, sparks, hit, tau, clamp, ease } from './props.js';
import { naga, guardian } from './beasts.js';
const list = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const hot = 0xff5317,
  blue = 0x34ffe2,
  navy = 0x243256;
function sound(a, type, hz, end, dur, vol = 0.15, noise = 0) {
  if (!a.ctx) return;
  const t = a.ctx.currentTime;
  const { o } = a._osc(type, hz, t, dur, vol);
  o.frequency.exponentialRampToValueAtTime(end, t + dur);
  if (noise) a._noise(t, Math.min(1.8, dur), 0.45, 'lowpass', noise);
}
function area(w, p, r) {
  let n = 0;
  for (const k of w.karts) if (p.distanceTo(k.position) < r && hit(w, k, 'tumble')) n++;
  return n;
}
// Animated plume around the breath axis. The UV runs from the jaw to the impact.
const plumeGeometry = new THREE.CylinderGeometry(0.16, 1.38, 1, 40, 12, true);
const plumeMaterial = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  uniforms: { clock: { value: 0 } },
  vertexShader: `varying vec2 st;uniform float clock;
 void main(){
  st=uv;vec3 p=position;
  float z=sin(uv.x*37.699+clock*7.+uv.y*25.);
  p.xz*=1.+z*.14;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
  fragmentShader: `varying vec2 st;uniform float clock;
 void main(){
  float x=st.x*6.283185, y=st.y*17.+clock*12.;
  float w=sin(x*6.+sin(x*4.-y)*2.+y)+.65*sin(x*13.-y*1.44);
  float heat=clamp(.55+.32*w,0.,1.);
  vec3 col=mix(vec3(1.15,.046,.004),vec3(2.9,1.23,.05),heat);
  gl_FragColor=vec4(col,(.31+.5*heat)*smoothstep(0.,.19,st.y+w*.086));
 }`,
});

function dragon({ w, k, e, root, audio }) {
  const model = naga(root),
    fire = group(root),
    lamp = light(root, hot, 0, 21);
  const plume = new THREE.Mesh(plumeGeometry, plumeMaterial);
  fire.add(plume);
  sound(audio, 'sawtooth', 137, 39, 1.76, 0.22, 550);
  sound(audio, 'triangle', 78, 30, 1.4, 0.31);
  let roar = false,
    attack = false;
  return {
    tick(t, dt, a) {
      const f = ease((t - 0.32) * 9) * ease((0.72 - t) * 8),
        out = ease((t - 0.72) * 4);
      const p = route(w, k, 21 + 44 * (1 - ease(t * 3.6)) + out * 18, Math.sin(a * 1.1) * 5.6);
      p.y += 6.6 + Math.cos(a * 2) * 0.75 + out * 38;
      const g = model.g;
      g.position.copy(p);
      g.lookAt(k.position.x, k.position.y + 4, k.position.z);
      model.pose(a, f);
      fire.visible = f > 0;
      if (!fire.visible) {
        lamp.intensity = 0;
        return;
      }
      if (!roar) {
        roar = true;
        sound(audio, 'sawtooth', 110, 54, 1.24, 0.18, 1400);
      }
      const from = model.mouth.getWorldPosition(V()),
        to = route(w, k, (0.53 - t) * 48, Math.sin(t * 17) * 1.25);
      const end = from.clone().lerp(to, f),
        axis = from.clone().sub(end);
      plumeMaterial.uniforms.clock.value = a;
      plume.position.lerpVectors(from, end, 0.5);
      plume.scale.set(f, axis.length(), f);
      plume.quaternion.setFromUnitVectors(V(0, 1, 0), axis.normalize());
      for (let i = 0; i < 9; i++)
        sparks(w, from.clone().lerp(end, Math.random()), i % 2 ? hot : 0xffb121, 2, 1.6, 0.3, 0.75);
      lamp.position.copy(to);
      lamp.position.y += 2;
      lamp.intensity = 210 * f;
      sparks(w, to, hot, 12, 5, 0.62, 1.4);
      if (!attack && t >= 0.51) {
        attack = true;
        area(w, to, 3.3 + e.power);
        audio.explosion(0.56);
        w.effects.burst('explosion', to);
      }
    },
  };
}
function meteors({ w, k, root, audio, e }) {
  const lamp = light(root, hot, 0, 24);
  const rocks = list(Math.min(11, 5 + Math.floor(e.power * 2)), (i) => {
    const g = group(root),
      rock = part(g, 'stone', 0x58282b, 0, 0, 0, 1.67);
    for (let j = 0; j < 14; j++) {
      const b = j * 2.4;
      part(
        rock,
        'stone',
        j % 3 ? 0xb02b15 : 0xff9b26,
        Math.cos(b) * 0.84,
        Math.sin(b * 4) * 0.43,
        Math.sin(b) * 0.84,
        0.34,
        0.36,
        0.38,
        j % 3 ? 0.6 : 2,
      );
    }
    part(g, 'spike', hot, 0, 4, 0, 1.64, 9, 1.58, 1.5, 0.66).rotation.z = -0.32;
    const target = ring(root, hot, 0, 0, 0, 3.8);
    return { g, rock, target, start: 0.024 + i * 0.069, side: [-6, 5, 0, 3, -3, 0, 6, -6, 0, 2, 0][i] };
  });
  sound(audio, 'sawtooth', 96, 26, 1.8, 0.12, 290);
  return {
    tick(t, dt, a) {
      lamp.intensity *= Math.exp(-dt * 6);
      for (const r of rocks) {
        const u = (t - r.start) / 0.25;
        r.g.visible = r.target.visible = u >= 0 && u < 1;
        if (!r.g.visible) {
          if (!r.done && u >= 1 && r.p) {
            r.done = true;
            lamp.position.copy(r.p);
            lamp.position.y += 2;
            lamp.intensity = 360;
            w.effects.burst('explosion', r.p, { radius: 5 });
            w.effects.burst('landingDust', r.p);
            audio.explosion(0.52);
            area(w, r.p, 4.2 + e.power);
            w.chase.addShake(0.31);
          }
          continue;
        }
        if (!r.p || u < 0.72) {
          const dist = Math.max(0, k.speed) * e.duration * 0.00025 * (1 - u);
          r.p = route(w, k, dist, r.side === 0 ? k.lateral || 0 : r.side);
        }
        r.target.position.copy(r.p);
        r.target.position.y += 0.12;
        r.target.scale.setScalar(2.5 + u * 2);
        r.g.position.copy(r.p).add(V((1 - u) * 14, (1 - u) * 36 + 1.1, (1 - u) * 4));
        r.rock.rotation.set(a * 4, a * 2, 0);
        sparks(w, r.g.position, hot, 5, 2, 0.6, 1.5);
        if (Math.random() < 0.18) w.effects.burst('smoke', r.g.position);
      }
    },
  };
}
function tornado({ w, k, root, e, audio }) {
  const funnel = group(root);
  part(funnel, 'beam', 0x546076, 0, 10, 0, 9, 20, 9, 0.17, 0.62).rotation.x = Math.PI;
  const rings = list(26, (i) => {
    const r = 2 + Math.pow(i / 25, 1.54) * 9;
    const band = part(funnel, 'ring', i % 3 ? 0x96a5b8 : 0xf8edde, 0, i * 0.78, 0, r, r, r, 0.15, 0.52);
    band.rotation.x = Math.PI / 2;
    band.scale.z *= 4;
    return band;
  });
  const debris = list(78, (i) =>
    part(
      funnel,
      i % 3 ? 'box' : 'stone',
      [0xd8b776, 0x75a328, 0x307344, 0x594535][i % 4],
      0,
      0,
      0,
      0.19 + (i % 4) * 0.07,
      0.098,
      0.28,
    ),
  );
  let noise = -1;
  return {
    tick(t, dt, a) {
      const f = ease(t * 5) * ease((1 - t) * 5);
      const p = route(w, k, 13 + 19 * (1 - f), Math.sin(a * 1.3) * 5);
      funnel.position.copy(p);
      funnel.scale.setScalar(f);
      if (Math.floor(a) !== noise) {
        noise = Math.floor(a);
        sound(audio, 'sine', 79, 43, 1.14, 0.11, 930);
      }
      rings.forEach((r, i) => {
        r.position.x = Math.sin(i * 0.26 + a * 3) * 1.07;
        r.position.z = Math.cos(i * 0.26 + a * 3) * 1.07;
        r.rotation.y = Math.sin(i + a * 4) * 0.14;
        r.rotation.z = a * 5;
      });
      debris.forEach((b, i) => {
        const h = (i * 2.38 + a * 6) % 19,
          angle = i * 4.41 + a * ((i % 3) + 3),
          d = 3 + h * 0.4;
        b.position.set(Math.cos(angle) * d, h, Math.sin(angle) * d);
        b.rotation.set(a * 7, angle, h);
      });
      if (Math.random() < 0.31) w.effects.burst('landingDust', p);
      for (const car of w.karts)
        if (!car.ghost && !car.guarded && car.starTimer <= 0 && !car.finished) {
          const d = p.clone().sub(car.position);
          d.y = 0;
          if (d.length() < 29) {
            car.velocity.addScaledVector(d.normalize(), dt * 36 * f * e.power);
            car.input.steer += Math.cos(a * 3) * 0.44 * f;
          }
        }
    },
  };
}
function abduction({ w, k, root, audio }) {
  const ship = group(root),
    rim = group(ship);
  part(ship, 'orb', navy, 0, 0, 0, 4.3, 0.88, 4.3);
  part(ship, 'orb', 0x4b8fb3, 0, 0.39, 0, 2.47, 1.87, 2.47, 0.51, 0.68);
  part(ship, 'orb', 0x91ffd3, 0, 0.97, 0, 1.37, 1.27, 1.37, 0.69);
  for (let i = 0; i < 20; i++) {
    const a = (tau * i) / 20;
    part(
      rim,
      'orb',
      i % 2 ? blue : 0xee73fb,
      Math.sin(a) * 4.08,
      -0.04,
      Math.cos(a) * 4.08,
      0.23,
      0.18,
      0.23,
      2,
    );
  }
  for (const [r, y] of [
    [4.28, 0],
    [2.6, 0.62],
    [2.6, -0.66],
    [1.73, -0.82],
  ])
    ring(ship, blue, 0, y, 0, r);
  const beam = part(root, 'beam', blue, 0, 3.5, 0, 2.65, 7, 2.65, 1, 0.19);
  const circles = list(6, () => ring(root, blue, 0, 0, 0, 2, 0.6));
  const l = light(root, blue, 86, 10);
  sound(audio, 'sine', 97, 860, 1.8, 0.2);
  let picked = false;
  return {
    tick(t, dt, a) {
      const f = ease((t - 0.15) * 5) * ease((0.88 - t) * 5);
      const p = k.position;
      ship.position.copy(p).addScaledVector(k.forward, 2 + 19 * (1 - f));
      ship.position.y += 6 + 17 * (1 - f) + Math.sin(a * 4) * 0.24;
      rim.rotation.y = a * 3;
      ship.rotation.z = Math.cos(a * 2) * 0.08;
      beam.position.copy(p).addScaledVector(k.forward, 0.92);
      beam.position.y += 2.83;
      beam.rotation.x = k.forward.z * 0.34;
      beam.rotation.z = -k.forward.x * 0.34;
      beam.visible = f > 0.42;
      beam.scale.x = beam.scale.z = 2.65 * f;
      l.position.copy(p);
      l.position.y += 3;
      l.intensity = 114 * f;
      circles.forEach((o, i) => {
        const h = (i + a * 2.7) % 6;
        o.position.copy(p).addScaledVector(k.forward, h * 0.33);
        o.position.y += h;
        o.scale.setScalar((2.63 - h * 0.26) * f);
      });
      if (f > 0.64 && !k.ghost && !k.guarded && k.starTimer <= 0) {
        if (!picked) {
          picked = true;
          sound(audio, 'triangle', 222, 1150, 1.62, 0.25);
        }
        k.lift = 2.15 * ease((t - 0.31) * 6) * ease((0.73 - t) * 6);
        sparks(w, p, blue, 4, 1, 0.72);
      } else k.lift = 0;
      if (t > 0.75 && picked) {
        picked = false;
        w.effects.burst('landingDust', p);
        sound(audio, 'sine', 470, 67, 0.73);
      }
    },
    stop() {
      k.lift = 0;
      k.invulnTimer = Math.max(k.invulnTimer, 0.9);
    },
  };
}
function monster({ w, k, root, e, audio }) {
  const model = guardian(root);
  let beat = -1,
    slam = false;
  const wave = ring(root, 0xfcc535, 0, 0, 0, 1, 0.62);
  return {
    tick(t, dt, a) {
      const f = ease(t * 5) * ease((1 - t) * 5),
        swing = ease((t - 0.27) * 4) * ease((0.57 - t) * 16);
      const p = route(w, k, 17 + 24 * (1 - f) + Math.cos(a) * 1.8, Math.sin(a) * 2.4);
      const g = model.g;
      g.position.copy(p);
      g.position.y -= 14 * (1 - f);
      g.lookAt(k.position.x, g.position.y, k.position.z);
      model.pose(a, swing);
      if (beat !== Math.floor(a * 1.27)) {
        beat = Math.floor(a * 1.27);
        sound(audio, 'sine', 98, 24, 0.51, 0.32, 215);
        w.chase.addShake(0.19 * f);
        w.effects.burst('landingDust', p);
      }
      if (!slam && t >= 0.57) {
        slam = true;
        wave.position.copy(p);
        wave.position.y += 0.18;
        w.chase.addShake(0.87);
        sound(audio, 'sawtooth', 84, 24, 1.3, 0.24, 540);
        w.effects.burst('explosion', p, { radius: 5 });
        sparks(w, p, 0xfbaa21, 60, 13, 1, 1.4);
      }
      wave.visible = slam && t < 0.78;
      if (wave.visible) {
        const r = (t - 0.57) * 162;
        wave.scale.setScalar(r);
        for (const car of w.karts)
          if (Math.abs(wave.position.distanceTo(car.position) - r) < 2.3) hit(w, car, 'spin');
      }
    },
  };
}
function direct(make, storm) {
  return (ctx) => {
    const { w, k, e } = ctx,
      fx = make(ctx);
    return {
      tick(t, dt) {
        const f = ease(t * 6) * ease((1 - t) * 6);
        w.track.atmosphere.storm = storm * f;
        w.chase.cinema = (e.id === 'C04' ? 2.8 : 1.2) * f;
        fx.tick(t, dt, (t * e.duration) / 1000);
      },
      stop() {
        w.track.atmosphere.storm = 0;
        w.chase.cinema = 0;
        fx.stop?.();
      },
    };
  };
}
export const cinema = {
  C01: direct(dragon, 0.38),
  C02: direct(meteors, 0.91),
  C03: direct(tornado, 0.75),
  C04: direct(abduction, 0.53),
  C05: direct(monster, 0.35),
};
