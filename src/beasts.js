import * as T from 'three';
import { V, group, part, ring, tau, clamp, ease } from './props.js';

const gold = 0xff9826,
  cream = 0xffecad,
  ink = 0x101836,
  fire = 0xff490c;
const signs = [-1, 1];
// Mesh webs with independently pivoted spar and wrist.
const web = new T.BufferGeometry();
const pts = [
  [0, 0, 0],
  [2.8, 2.8, -0.1],
  [6.1, 3.9, -0.25],
  [10.2, 3.2, -0.7],
  [8, 1.35, -1.35],
  [7.85, -0.22, -2],
  [6, 0.22, -2.3],
  [4.9, -1.25, -2.6],
  [3.35, -0.4, -2.7],
  [2, -1.85, -2.75],
  [0, -0.45, -1.9],
];
web.setFromPoints(pts.map((a) => V(...a)));
web.setIndex([0, 1, 10, 1, 2, 8, 1, 8, 9, 1, 9, 10, 2, 3, 4, 2, 4, 5, 2, 5, 6, 2, 6, 7, 2, 7, 8]);
web.computeVertexNormals();
const membrane = new T.MeshStandardMaterial({
  color: 0x971d4a,
  roughness: 0.43,
  side: T.DoubleSide,
  emissive: 0x4b0918,
  emissiveIntensity: 0.7,
});
function bone(g, a, b, r, c) {
  const d = b.clone().sub(a),
    m = b.clone().add(a).multiplyScalar(0.5);
  const o = part(g, 'tube', c, m.x, m.y, m.z, r, d.length(), r);
  o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  return o;
}
function wing(g, s) {
  const pivot = group(g, s * 1.32, 0.32, 0.2);
  pivot.scale.x = s;
  const skin = new T.Mesh(web, membrane);
  skin.castShadow = true;
  pivot.add(skin);
  for (const [i, j] of [
    [0, 1],
    [1, 2],
    [2, 3],
    [2, 5],
    [2, 7],
    [1, 9],
    [0, 10],
  ]) {
    bone(pivot, V(...pts[i]), V(...pts[j]), j < 4 ? 0.163 : 0.083, j < 4 ? 0x30204a : gold);
  }
  for (const i of [1, 2, 3, 5, 7, 9]) {
    const p = pts[i];
    part(pivot, 'orb', gold, ...p, 0.214);
    part(pivot, 'spike', cream, p[0] + 0.16, p[1] + 0.31, p[2], 0.16, 1.04, 0.16).rotation.z = -0.56;
  }
  return pivot;
}
export function naga(parent) {
  const g = group(parent),
    plum = 0x472362,
    ruby = 0xae2037;
  const wings = signs.map((s) => wing(g, s));
  part(g, 'orb', plum, 0, 0, -0.65, 1.95, 1.75, 3.45);
  for (let j = 0; j < 6; j++) {
    part(g, 'orb', j % 2 ? gold : cream, 0, -1.13, 0.96 - j * 0.59, 1.38 - j * 0.055, 0.69, 0.72);
    part(g, 'spike', gold, 0, 1.77, 0.85 - j * 0.59, 0.33, 1, 0.32).rotation.x = -0.56;
  }
  const tail = Array.from({ length: 12 }, (_, i) => {
    const r = 1.42 - i * 0.108,
      b = group(g);
    part(b, 'orb', i % 2 ? plum : ruby, 0, 0, 0, r, r, r * 1.4 + 0.3);
    part(b, 'spike', gold, 0, r, 0, 0.28, r * 0.98 + 0.2, 0.3);
    return b;
  });
  const neck = group(g, 0, 0.26, 1.63);
  for (let i = 0; i < 4; i++) part(neck, 'orb', i % 2 ? ruby : plum, 0, 0.18 * i, 0.46 * i, 1.06, 0.98, 1.18);
  const skull = group(neck, 0, 0.73, 2.2);
  part(skull, 'orb', ruby, 0, 0.28, 0.14, 1.51, 1.2, 1.39);
  part(skull, 'box', ruby, 0, 0.14, 1.25, 2.32, 1.03, 2.25);
  part(skull, 'orb', gold, 0, 0.08, 2.15, 1.17, 0.51, 0.65);
  const jaw = group(skull, 0, -0.48, 0.14);
  part(jaw, 'box', ruby, 0, -0.18, 1.09, 2.11, 0.58, 2.42);
  part(jaw, 'orb', fire, 0, 0.09, 1.15, 0.91, 0.16, 1.09, 2.6);
  for (const s of signs) {
    part(skull, 'orb', ink, s * 0.55, 0.26, 2.67, 0.19, 0.14, 0.11);
    part(skull, 'orb', ink, s * 0.9, 0.62, 1.02, 0.57, 0.52, 0.38);
    part(skull, 'orb', 0xffd132, s * 0.9, 0.61, 1.21, 0.418, 0.39, 0.27, 2);
    part(skull, 'orb', ink, s * 0.9, 0.59, 1.48, 0.083, 0.32, 0.069);
    part(skull, 'box', plum, s * 0.96, 1.04, 1.29, 1.25, 0.32, 0.41).rotation.z = s * 0.4;
    for (let j = 0; j < 4; j++) {
      part(skull, 'spike', cream, s * 0.85, -0.51, 0.68 + j * 0.49, 0.19, 0.65, 0.19).rotation.x = Math.PI;
      part(jaw, 'spike', cream, s * 0.83, 0.21, 0.53 + j * 0.48, 0.14, 0.39, 0.14);
      part(
        skull,
        'spike',
        j % 2 ? ruby : gold,
        s * 1.38,
        0.52 - j * 0.38,
        -0.28,
        0.51,
        1.98,
        0.52,
      ).rotation.set(-0.94, 0, -s * 1.08);
    }
    part(skull, 'spike', cream, s * 1.04, 1.66, -0.44, 0.46, 2.38, 0.42).rotation.set(-0.78, 0, -s * 0.36);
    for (const z of [1.04, -2.11]) {
      const leg = group(g, s * 1.32, -0.82, z);
      part(leg, 'orb', ruby, s * 0.26, -0.44, 0, 0.53, 0.91, 0.56);
      part(leg, 'orb', plum, s * 0.38, -1.17, 0.22, 0.61, 0.46, 0.63);
      for (let i = -1; i <= 1; i++)
        part(leg, 'spike', cream, s * 0.42 + i * 0.34, -1.51, 0.62, 0.17, 0.82, 0.2).rotation.x = 2.38;
    }
  }
  const mouth = group(jaw, 0, 0.46, 2.23);
  return {
    g,
    mouth,
    pose(a, f) {
      wings.forEach((p, i) => {
        p.rotation.z = signs[i] * (Math.sin(a * 4.4) * 0.56 - 0.13);
        p.rotation.y = signs[i] * Math.cos(a * 4.4) * 0.24;
      });
      tail.forEach((b, j) =>
        b.position.set(
          Math.sin(a * 2 - j * 0.51) * j * 0.39,
          Math.cos(a * 2 - j * 0.45) * j * 0.25,
          -3 - j * 0.78,
        ),
      );
      neck.rotation.x = 0.18 + f * 0.26;
      skull.rotation.y = 0.17 * Math.sin(a * 2.1);
      jaw.rotation.x = 0.06 + f * 0.52;
      g.rotation.z = Math.sin(a * 2) * 0.08;
    },
  };
}
export function guardian(parent) {
  const g = group(parent),
    jade = 0x087565,
    rock = 0x244057,
    fern = 0x53a635,
    lit = 0x37ffe4;
  part(g, 'orb', jade, 0, 5.53, 0, 3.05, 3.48, 2.27);
  for (let i = 0; i < 4; i++) part(g, 'box', rock, 0, 4.14 + i * 0.89, 1.6, 3.9 + i * 0.26, 0.82, 1.2);
  const core = ring(g, lit, 0, 6.24, 2.34, 1.09);
  core.rotation.x = 0;
  part(g, 'ice', lit, 0, 6.24, 2.44, 0.78, 1.11, 0.51, 1.7);
  const head = group(g, 0, 8.98, 0),
    arms = [],
    feet = [];
  part(head, 'box', jade, 0, 0, 0, 4.57, 3.62, 3.42);
  part(head, 'box', ink, 0, -0.91, 1.82, 3.49, 1.03, 0.56);
  part(head, 'box', gold, 0, -1.57, 1.42, 3.86, 0.44, 1.57);
  for (let i = -3; i <= 3; i++)
    part(head, 'spike', cream, i * 0.43, -0.61, 2.08, 0.21, 0.56, 0.24).rotation.x = Math.PI;
  for (const s of signs) {
    part(head, 'orb', ink, s * 1.03, 0.39, 1.67, 0.97, 0.86, 0.47);
    part(head, 'orb', lit, s * 1.03, 0.36, 1.96, 0.63, 0.59, 0.31, 1.8);
    part(head, 'orb', ink, s * 1.03, 0.34, 2.26, 0.22, 0.38, 0.08);
    part(head, 'box', gold, s * 1.12, 1.01, 1.99, 2.47, 0.54, 0.74).rotation.z = s * 0.37;
    part(head, 'spike', cream, s * 1.75, -0.97, 2.32, 0.32, 1.53, 0.33).rotation.z = -s * 0.19;
    part(head, 'spike', gold, s * 2.26, 1.87, 0, 0.56, 2.94, 0.58).rotation.z = -s * 0.57;
    for (let j = 0; j < 6; j++)
      part(
        head,
        'spike',
        j % 2 ? jade : fern,
        s * j * 0.34,
        2.13,
        -0.42,
        0.5,
        2.3 - j * 0.21,
        0.68,
      ).rotation.z = -s * j * 0.17;
    const a = group(g, s * 3.04, 7, 0);
    arms.push(a);
    part(a, 'stone', rock, s * 0.26, -1, 0, 1.58, 2.17, 1.63);
    part(a, 'stone', fern, s * 0.27, 0.43, 0, 1.68, 0.88, 1.71);
    part(a, 'tube', gold, s * 0.38, -2.49, 0.2, 1.42, 0.74, 1.42);
    part(a, 'box', jade, s * 0.4, -3.93, 0.4, 3.28, 2.65, 3.1);
    for (let i = -1; i < 2; i++) part(a, 'box', rock, s * 0.4 + i * 0.94, -4.26, 1.91, 0.86, 1.78, 0.95);
    const foot = group(g, s * 1.56, 0, 0);
    feet.push(foot);
    part(foot, 'tube', rock, 0, 2.02, 0, 1.21, 3.02, 1.18);
    part(foot, 'tube', gold, 0, 1.6, 0, 1.32, 0.47, 1.32);
    part(foot, 'box', jade, 0, 0.78, 0.45, 2.91, 1.56, 3.59);
    for (let j = -1; j <= 1; j++) part(foot, 'orb', cream, j * 0.82, 0.43, 2.07, 0.35, 0.38, 0.54);
  }
  return {
    g,
    pose(a, f) {
      head.rotation.y = Math.sin(a * 2) * 0.17;
      head.rotation.x = 0.1 + f * 0.27;
      arms.forEach((arm, i) => {
        const cycle = Math.sin(a * 4) * signs[i];
        arm.rotation.x = -0.68 - 0.47 * cycle - f * 1.92;
        arm.rotation.z = signs[i] * (0.14 + f * 0.22);
        feet[i].position.y = Math.max(0, cycle) * 1.7;
        feet[i].position.z = Math.cos(a * 4) * signs[i] * 1.4;
      });
    },
  };
}
