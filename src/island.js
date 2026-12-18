// Teluk Surya. Build reusable scenery once and batch the painted geometry by motif.
import { village } from './village.js';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const V = (...a) => new T.Vector3(...a),
  tau = Math.PI * 2;
export function island(root, L, keep, height, rnd) {
  const parts = [],
    o = new T.Object3D(),
    detail = new T.Group();
  root.add(detail);
  detail.name = 'grove';
  const stone = 0x344455,
    warm = 0xbd4629,
    gold = 0xffb527,
    timber = 0x68372b,
    ivory = 0xfff5d3;
  const mat = keep(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.74 }));
  function paint(src, c, x = 0, y = 0, z = 0, ry = 0, rz = 0) {
    const g = src.index ? src.toNonIndexed() : src;
    g.deleteAttribute('uv');
    g.rotateZ(rz);
    g.rotateY(ry);
    g.translate(x, y, z);
    const a = g.attributes.position,
      col = new T.Color(c),
      rgb = new Float32Array(3 * a.count);
    for (let i = 0; i < a.count; i++) col.toArray(rgb, 3 * i);
    g.setAttribute('color', new T.BufferAttribute(rgb, 3));
    parts.push(g);
  }
  function box(c, x, y, z, w, h, d, ry = 0, rz = 0) {
    paint(new T.BoxGeometry(w, h, d), c, x, y, z, ry, rz);
  }
  function roof(c, y, w, r, h) {
    paint(new T.CylinderGeometry(r, w, h, 4), c, 0, y, 0, Math.PI / 4);
  }
  function rod(points, r, c) {
    paint(new T.TubeGeometry(new T.CatmullRomCurve3(points), 14, r, 6), c);
  }
  function batch(name, positions, parent = root) {
    const geo = keep(mergeGeometries(parts));
    parts.splice(0).forEach((g) => g.dispose());
    const mesh = new T.InstancedMesh(geo, mat, positions.length);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = name;
    positions.forEach(([x, y, z, angle, size], i) => {
      o.position.set(x, y, z);
      o.rotation.y = angle;
      o.scale.setScalar(size);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    parent.add(mesh);
    return mesh;
  }
  if (L.village) village(root,L,keep,height,{paint,box,roof,batch});
  const palm = [],
    meru = [],
    penjor = [],
    gate = [],
    flowers = [];
  for (let i = 0; i < L.N; i += 13) {
    for (const side of [-1, 1]) {
      if (L.bridge[i] > 0.1) continue;
      const at = (d, s, r = 0) => {
        const l = side * ((side > 0 ? L.wallR[i] : L.wallL[i]) + d),
          x = L.px[i] + L.rx[i] * l,
          z = L.pz[i] + L.rz[i] * l;
        return [x, height(x, z) - 0.12, z, L.head[i] + (side * Math.PI) / 2 + r, s];
      };
      const j = i / 13,
        stand = i < 80 || i > 1930;
      if (!stand && rnd() < (L.village ? 0.12 : 0.78)) palm.push(at(4 + rnd() * 6, 1 + rnd() * 0.7, rnd() * tau));
      if (!stand && j % 3 === 0) penjor.push(at(1.8, 1 + rnd() * 0.3));
      if (!L.village && !stand && j % 11 === 0) meru.push(at(24 + rnd() * 13, 1.15 + rnd() * 0.95));
      if ([91, 351, 754, 1482, 1833].includes(i)) gate.push(at(4, 1.1));
      if (!stand)
        for (let f = 0; f < 3; f++) {
          const p = at(2 + rnd() * 2, 1 + rnd() * 1.5, rnd() * tau);
          p[0] += f * 3 * L.tx[i];
          p[2] += f * 3 * L.tz[i];
          flowers.push(p);
        }
    }
  }
  // Striated trunks, curved fronds split into narrow overlapping leaflets.
  for (let i = 0; i < 13; i++)
    paint(
      new T.CylinderGeometry(0.31 - i * 0.009, 0.4 - i * 0.009, 0.76, 8),
      i % 2 ? 0x996044 : 0xa96e48,
      0.007 * i * i,
      0.35 + i * 0.66,
      0,
    );
  for (let j = 0; j < 12; j++) {
    const a = j * 2.4,
      len = 4.3 + (j % 3) * 0.55,
      dy = ((j % 3) - 1) * 1.5;
    const pt = (t, w = 0) =>
      V(
        1 + Math.cos(a) * len * t - w * Math.sin(a),
        8.5 + 5 * t - (6 + dy) * t * t - 0.45 * Math.abs(w),
        Math.sin(a) * len * t + w * Math.cos(a),
      );
    rod([pt(0), pt(0.5), pt(1)], 0.054, 0x9db634);
    for (let k = 0; k < 10; k++)
      for (const sign of [1, -1]) {
        const t = k * 0.095,
          w = sign * (0.14 + Math.sin((t + 0.14) * 2.8) * 0.75);
        const g = new T.BufferGeometry().setFromPoints([
          pt(t),
          pt(t + 0.15, w),
          pt(t + 0.12),
          pt(t + 0.12),
          pt(t + 0.15, w),
          pt(t + 0.21, w * 0.8),
        ]);
        g.computeVertexNormals();
        paint(g, [0x168458, 0x31a747, 0x7cc73b, 0xb3da32][(k > 6 ? 1 : 0) + (j % 3)]);
      }
  }
  for (let i = 0; i < 4; i++)
    paint(
      new T.SphereGeometry(0.37, 8, 6),
      0xd29023,
      1 + Math.sin(i * 1.6) * 0.42,
      8.15,
      Math.cos(i * 1.6) * 0.42,
    );
  batch('kelapa', palm);
  // Tiered timber pavilions on volcanic stone terraces.
  for (let i = 0; i < 4; i++) box(i === 3 ? warm : stone, 0, i * 0.65, 0, 10 - i, 0.72, 10 - i);
  for (let k = 0; k < 4; k++) {
    const y = 2.8 + k * 3.5,
      s = 7 - k * 1.15;
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        box(timber, a * s * 0.33, y + 1, b * s * 0.33, 0.56, 3, 0.56);
        box(gold, a * s * 0.33, y + 1.65, b * s * 0.33, 0.7, 0.23, 0.7);
      }
    box(k ? warm : timber, 0, y + 0.9, 0, s * 0.56, 2.5, s * 0.56);
    roof(gold, y + 1.95, s + 0.05, s, 0.23);
    roof(0x263548, y + 2.68, s, s * 0.38, 1.4);
    roof(warm, y + 3.36, s * 0.52, s * 0.44, 0.28);
  }
  roof(gold, 17.7, 1, 0, 3);
  batch('meru', meru);
  // Split gateway and ceremonial bamboo.
  for (let i = 0; i < 6; i++) {
    const w = 5 - i * 0.6;
    box(stone, 0, 1 + i * 2, 0, w, 2.1, w);
    box(warm, 0, 1.5 + i * 2, 0, w + 0.25, 1.1, w + 0.25);
    box(gold, 0, 1.95 + i * 2, 0, w + 0.45, 0.18, w + 0.45);
    box(stone, 0, i * 2, 0, w + 0.65, 0.5, w + 0.65);
    box(gold, 0, i * 2 + 1.1, w * 0.52, 0.62, 0.62, 0.24, 0, 0.785);
  }
  roof(gold, 13, 1.8, 0.2, 2.2);
  batch('gapura', gate);
  rod([V(0, 0, 0), V(0, 6, 0), V(0, 9, 1.8), V(0, 8, 4), V(0, 6, 4.1)], 0.081, gold);
  for (let k = 0; k < 16; k++) box(k % 2 ? ivory : 0xed282f, 0, 0.4 * k, 0, 0.22, 0.41, 0.22);
  for (let k = 0; k < 6; k++)
    paint(
      new T.CylinderGeometry(0.08, 0.48 - k * 0.04, 0.48, 9),
      k % 2 ? 0xe42736 : gold,
      0,
      6.6 - k * 0.32,
      4.1,
    );
  batch('penjor', penjor);
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4;
    paint(
      new T.SphereGeometry(0.5, 5, 4).scale(0.44, 2, 0.45),
      i % 2 ? 0x278636 : 0x73b426,
      Math.sin(a) * 0.62,
      0.63,
      Math.cos(a) * 0.62,
      -a,
      0.8,
    );
    if (i % 3 === 0)
      paint(
        new T.IcosahedronGeometry(0.23, 0),
        i % 2 ? 0xff2743 : 0xffae00,
        Math.sin(a) * 0.65,
        1.26,
        Math.cos(a) * 0.65,
      );
  }
  batch('kembang', flowers, detail);
  // A river feeds the lagoon. Cut its valley in the terrain (environment.js).
  const { x, z } = L.lake;
  for (let j = 0; j < 33; j++)
    paint(
      new T.DodecahedronGeometry(9 + rnd() * 7, 0).scale(1, 1.8, 1),
      j % 3 ? 0x397460 : stone,
      rnd() * 26,
      2 + rnd() * 13,
      rnd() * 72 - 36,
    );
  batch('cliff', [[x + 81, 0, z, 0, 1]]);
  const falls = keep(
    new T.ShaderMaterial({
      transparent: true,
      side: T.DoubleSide,
      uniforms: { t: { value: 0 } },
      vertexShader: `
 varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;uniform float t;
 void main(){float f=sin(v.x*162.+sin(v.y*9.+t*5.))*sin(v.y*25.+t*13.+sin(v.x*88.));
 gl_FragColor=vec4(mix(vec3(.05,.66,.88),vec3(1.4),.37+.33*f+.6*pow(1.-v.y,4.)),.84+.15*f);}`,
    }),
  );
  for (let i = 0; i < 3; i++) {
    const sheet = new T.Mesh(keep(new T.PlaneGeometry(9, 31)), falls);
    sheet.rotation.y = -Math.PI / 2;
    sheet.position.set(x + 66 - i * 1.8, 14, z - 12 + i * 10);
    root.add(sheet);
  }
  for (let i = 0; i < 54; i++)
    paint(new T.IcosahedronGeometry(1 + rnd() * 1.8, 1), 0xc4fcff, rnd() * 8, 0, rnd() * 34 - 17);
  const foam = batch('foam', [[x + 54, 0, z, 0, 1]]);
  const fogBank = keep(
    new T.PointsMaterial({ color: 0xb2e2ff, size: 0.115, transparent: true, opacity: 0.68, depthWrite: false }),
  );
  const rain = new T.Points(
    keep(
      new T.BufferGeometry().setFromPoints(
        Array.from({ length: 2300 }, () => V(rnd() * 50 - 25, rnd() * 25, rnd() * 50 - 25)),
      ),
    ),
    fogBank,
  );
  root.add(rain);
  return (time, focus, storm) => {
    foam.position.y = Math.sin(time * 4) * 0.26 - 0.55;
    falls.uniforms.t.value = time;
    rain.visible = storm > 0.2;
    if (rain.visible) {
      rain.position.copy(focus);
      rain.position.y -= (time * 17) % 8;
      rain.rotation.y = time * 0.05;
    }
  };
}
