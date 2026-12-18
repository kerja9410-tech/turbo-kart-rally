// Roadside motifs use the same instanced, vertex-painted meshes as the bay.
import * as T from 'three';

export function village(root, L, keep, height, { paint, box, roof, batch }) {
  const huts = [],
    stalls = [],
    rice = [],
    harvest = [],
    flags = [];
  const wood = 0x773e25,
    cream = 0xffedbf,
    leaf = 0x2f8554,
    red = 0xe73b28;
  // Local +Z faces the road. Check the nearest section again on the inside of bends.
  const step = Math.round(24 / L.ds);
  for (let i = step * 4; i < L.N - step * 7; i += step) {
    if (L.bridge[i] > 0.02) continue;
    for (const side of [-1, 1]) {
      const base = side > 0 ? L.wallR[i] : L.wallL[i];
      const at = (d) => {
        const x = L.px[i] + L.rx[i] * side * (base + d),
          z = L.pz[i] + L.rz[i] * side * (base + d);
        return [x, height(x, z), z, L.head[i] + (side * Math.PI) / 2, 1];
      };
      const n = i / step + (side === 1 ? 5 : 0);
      if (n % 3 === 0) flags.push(at(2));
      if (Math.abs(L.kS[i]) > 0.012) continue;
      if (n % 17 < 5) {
        const a = at(9);
        if (a[1] > 0 && L.nearest(a[0], a[2]).d2 > (base + 7) ** 2) (n % 17 === 2 ? stalls : huts).push(a);
      } else {
        const a = at(20);
        if (a[1] < 0 || L.nearest(a[0], a[2]).d2 < (base + 18) ** 2) continue;
        a[1] = L.py[i];
        (n % 4 < 2 ? rice : harvest).push(a);
      }
    }
  }

  for (const [positions, crop, name] of [
    [rice, 0xb4db37, 'sawah'],
    [harvest, 0xffcb39, 'panen'],
  ]) {
    for (let level = 0; level < 3; level++) {
      const y = 1.5 + level * 2.15,
        z = 10 - 10 * level;
      box(0x8c6637, 0, y - 4, z, 22, 8, 10);
      box(leaf, 0, y, z, 22, 0.65, 10);
      box(0x67c9b5, 0, y + 0.36, z, 21, 0.12, 9);
      // Tufts along the visible edge of the terrace share one instanced geometry.
      const blades = [];
      for (let stalk = 0; stalk < 55; stalk++) {
        const x = (stalk - 27) * 0.36;
        const h = 0.76 + 0.45 * Math.sin(stalk * 6.81);
        for (const sign of [-1, 1]) {
          blades.push(x - 0.14, 0, 0, x + 0.15, 0, 0, x + sign * 0.35, h, 0.17);
        }
      }
      const grain = new T.BufferGeometry();
      grain.setAttribute('position', new T.Float32BufferAttribute(blades, 3));
      grain.computeVertexNormals();
      paint(grain, crop, 0, y + 0.48, z + 4.25);
      for (let row = 0; row < 6; row++) {
        box(crop, 0, y + 0.74, z - 3.7 + row * 1.45, 20, 0.73, 1.03);
        box(level === 2 ? 0xffed63 : 0xd9f35b, 0, y + 1.14, z - 3.7 + row * 1.45, 20, 0.095, 0.46);
      }
    }
    batch(name, positions);
  }
  box(wood, 0, 3.6, 0, 0.16, 8, 0.16);
  for (const sign of [-1, 1]) box(sign > 0 ? red : 0xffffff, 1.4, 6.5 + sign * 0.46, 0, 2.8, 0.92, 0.08);
  batch('merah-putih', flags);

  // Terracotta roofs, veranda and shuttered windows.
  box(0x6d5946, 0, -1.5, 0, 12, 4, 10);
  box(cream, 0, 3, 0, 11, 5, 8);
  box(wood, 0, 2.4, 4.05, 2.1, 4, 0.15);
  for (const s of [-1, 1]) {
    box(wood, s * 3.45, 3, 4.07, 2.55, 2.8, 0.2);
    box(0x2f908a, s * 3.45, 3, 4.2, 2.1, 2.3, 0.1);
    box(cream, s * 3.45, 3, 4.3, 0.12, 2.4, 0.12);
    box(wood, s * 5, 2.6, 5.1, 0.26, 5, 0.26);
  }
  box(0xd3562f, 0, 5.15, 4.7, 12, 0.5, 2.4);
  roof(0xb9321f, 6.9, 9.6, 3.5, 3.4);
  roof(0xfb8342, 8.7, 3.7, 2.8, 0.5);
  for (const side of [-1, 1]) {
    box(wood, side * 3.8, 1.55, 5, 3.6, 0.18, 0.16);
    for (let n = 0; n < 6; n++) box(wood, side * (2.3 + n * 0.5), 1, 5, 0.12, 1, 0.12);
  }
  batch('rumah', huts);

  box(wood, 0, -0.5, 0, 10, 2, 6);
  box(leaf, 0, 2.9, -2.8, 10, 5, 0.3);
  for (const x of [-4.7, 4.7]) box(wood, x, 2.9, 2, 0.35, 5, 0.35);
  box(0xffaf22, 0, 1.4, 2, 9, 1.9, 1.3);
  for (let j = 0; j < 11; j++) {
    box(j % 2 ? cream : red, j - 5, 5.4, 0, 1, 0.48, 7);
    box(j % 2 ? cream : red, j - 5, 4.92, 3.4, 1, 0.6, 0.2);
    paint(new T.IcosahedronGeometry(0.39), [red, 0x94db55, 0xff8e25][j % 3], (j - 5) * 0.75, 2.63, 2);
  }
  batch('warung', stalls);
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#087068';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#fff1bc';
  ctx.font = '900 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WARUNG  •  ES', 256, 69);
  const tex = keep(new T.CanvasTexture(canvas));
  tex.colorSpace = T.SRGBColorSpace;
  const signs = new T.InstancedMesh(
    keep(new T.PlaneGeometry(9, 1.7)),
    keep(new T.MeshBasicMaterial({ map: tex })),
    stalls.length,
  );
  stalls.forEach(([x, y, z, a], i) =>
    signs.setMatrixAt(i, new T.Matrix4().makeRotationY(a).setPosition(x, y + 6.4, z)),
  );
  root.add(signs);
}
