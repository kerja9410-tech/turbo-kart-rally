import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import * as T from 'three';

const presets = {
  Low: [0.7, 1, 0, 0, 0.3, 0, 0, 0, 0],
  Medium: [0.85, 4, 1024, 0.5, 0.65, 1, 1, 0, 0],
  High: [1, 8, 2048, 1, 1, 2, 1, 0.4, 0.26],
  Ultra: [1.2, 16, 2048, 1.25, 1, 2, 1, 0.6, 0.34],
  Cinematic: [1.5, 16, 4096, 1.45, 1, 2, 1, 0.85, 0.38],
};
const keys = ['scale', 'texture', 'shadow', 'reflection', 'particles', 'detail', 'aa', 'blur', 'bloom'];
const preset = (n) => Object.fromEntries(keys.map((k, i) => [k, presets[n][i]]));
const opts = [
  ['resolution', 'Resolution', ['Native', 720, 900, 1080, 1440, 2160]],
  ['scale', 'Render scale', [0.5, 0.7, 0.85, 1, 1.2, 1.5]],
  ['texture', 'Texture filtering', [1, 4, 8, 16]],
  ['shadow', 'Shadow map', [0, 1024, 2048, 4096]],
  ['reflection', 'Reflections', [0, 0.5, 1, 1.25, 1.45]],
  ['particles', 'Particles', [0.3, 0.65, 1]],
  ['detail', 'Environment detail', [0, 1, 2]],
  ['aa', 'FXAA', [0, 1]],
  ['blur', 'Motion blur', [0, 0.4, 0.6, 0.85]],
  ['bloom', 'Bloom', [0, 0.26, 0.34, 0.38]],
  ['limit', 'FPS limit', [0, 30, 60, 90, 120]],
  ['shake', 'Camera shake', [0, 0.25, 0.5, 1]],
  ['weather', 'Rain', [0, 0.5, 1]],
  ['volume', 'Master volume', [0, 0.25, 0.5, 0.75, 1]],
];
export function Graphics(renderer, composer, bloom, camera, getWorld, audio) {
  let v = {
    name: 'High',
    ...preset('High'),
    resolution: 'Native',
    limit: 0,
    shake: 0.5,
    weather: 0,
    volume: 0.5,
  };
  try {
    const saved = JSON.parse(localStorage.bkrGraphics);
    for (const [k, , list] of opts) if (list.includes(saved[k])) v[k] = saved[k];
    if (saved.name in presets || saved.name === 'Custom') v.name = saved.name;
  } catch {}
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, motion: { value: 0 }, pulse: { value: 0 } },
    vertexShader: FXAAShader.vertexShader,
    fragmentShader: `varying vec2 vUv;uniform sampler2D tDiffuse;uniform float motion,pulse;
  void main(){
    vec2 uv=vUv, dir=uv-vec2(.5,.54);float edge=dot(dir,dir);
    uv+=sin(edge*65.-pulse*14.)*dir*.006*step(.001,pulse);
    vec3 c=texture2D(tDiffuse,uv).rgb;
    if(motion>.01){for(int i=1;i<6;i++) c+=texture2D(tDiffuse,uv-dir*edge*motion*.035*float(i)).rgb;c/=6.;}
    float l=dot(c,vec3(.2126,.7152,.0722));
    c=mix(vec3(l),c,1.08)*vec3(1.025,1.01,.99)+vec3(.002,.005,.012)*(1.-clamp(l,0.,1.));
    gl_FragColor=vec4(c*(1.-.46*edge),1.);
  }`,
  });
  composer.insertPass(grade, 2);
  const aa = new ShaderPass(FXAAShader);
  composer.addPass(aa);
  const pane = document.createElement('aside');
  pane.id = 'settings';
  pane.className = 'drawer';
  pane.hidden = true;
  document.body.append(pane);
  function draw() {
    pane.innerHTML =
      '<header>Graphics & audio<button id="closeSettings">×</button></header><small>WEBGL 2 &nbsp; / &nbsp; ' +
      renderer.domElement.width +
      ' × ' +
      renderer.domElement.height +
      ' &nbsp; / &nbsp; ' +
      v.name +
      '</small><nav>' +
      Object.keys(presets)
        .map(
          (n) =>
            '<button data-preset="' + n + '" class="' + (n === v.name ? 'on' : '') + '">' + n + '</button>',
        )
        .join('') +
      '</nav>' +
      opts
        .map(
          ([k, label, list]) =>
            '<label>' +
            label +
            '<select data-key="' +
            k +
            '">' +
            list
              .map(
                (x) =>
                  '<option ' +
                  (x === v[k] ? 'selected' : '') +
                  ' value="' +
                  x +
                  '">' +
                  (x === 0
                    ? k === 'limit'
                      ? 'Uncapped'
                      : k === 'detail'
                        ? 'Low'
                        : 'Off'
                    : k === 'detail'
                      ? ['Low', 'Medium', 'Full'][x]
                      : k === 'aa'
                        ? 'On'
                        : k === 'texture'
                          ? x + '×'
                          : k === 'resolution' && x !== 'Native'
                            ? x + 'p'
                            : x) +
                  '</option>',
              )
              .join('') +
            '</select></label>',
        )
        .join('');
    pane.querySelector('#closeSettings').onclick = () => (pane.hidden = true);
    pane.querySelectorAll('[data-preset]').forEach((b) => (b.onclick = () => choose(b.dataset.preset)));
    pane.querySelectorAll('select').forEach(
      (s) =>
        (s.onchange = () => {
          const k = s.dataset.key;
          v[k] = s.value === 'Native' ? s.value : +s.value;
          if (keys.includes(k)) v.name = 'Custom';
          apply();
        }),
    );
  }
  function resize() {
    const aspect = innerWidth / innerHeight;
    const h = Math.min(
      2160,
      Math.round(
        v.scale * (v.resolution === 'Native' ? innerHeight * Math.min(devicePixelRatio, 2) : v.resolution),
      ),
    );
    const w = Math.min(4096, Math.round(h * aspect));
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(1);
    composer.setPixelRatio(1);
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    aa.uniforms.resolution.value.set(1 / w, 1 / h);
    if (!pane.hidden) draw();
  }
  function tune(w) {
    if (!w) return;
    // Keep a constant shader light count while gifts arrive and expire.
    if (!w.stageLamps) {
      w.stageLamps = [new T.PointLight(0xffffff, 0, 12), new T.PointLight(0xffffff, 0, 12)];
      w.scene.add(...w.stageLamps);
    }
    w.chase.shakeScale = v.shake;
    const light = w.track.sunLight,
      sh = light.shadow;
    light.castShadow = v.shadow !== 0;
    if (v.shadow && sh.mapSize.x !== v.shadow) {
      sh.map?.dispose();
      sh.map = null;
      sh.mapSize.setScalar(v.shadow);
    }
    w.track.atmosphere.weather = v.weather;
    w.scene.environmentIntensity = v.reflection * 0.6;
    w.scene.traverse((o) => {
      if (o.name === 'grove') o.visible = v.detail === 2;
      if (o.name === 'penjor' || o.name === 'meru') o.visible = v.detail >= 1;
      const m = o.material;
      if (m?.map && m.map.anisotropy !== v.texture) {
        m.map.anisotropy = v.texture;
        m.map.needsUpdate = true;
      }
      if (m?.isMeshPhysicalMaterial) m.envMapIntensity = v.reflection;
    });
    for (const p of [w.effects?.add, w.effects?.smoke, w.effects?.chunks]) if (p) p.quality = v.particles;
  }
  function apply() {
    resize();
    tune(getWorld());
    bloom.enabled = v.bloom > 0;
    bloom.strength = v.bloom;
    aa.enabled = !!v.aa;
    audio.setVolume(v.volume);
    try {
      localStorage.bkrGraphics = JSON.stringify(v);
    } catch {}
  }
  function choose(name) {
    if (!Object.hasOwn(presets, name)) return;
    Object.assign(v, preset(name), { name });
    apply();
  }
  function step(w) {
    const p = w?.player;
    if (w?.queue) {
      const emitters = [];
      for (const x of w.online ? w.queue.active.concat(...w.karts.map(k=>k.relay?.active || [])) : w.queue.active)
        if (x.fx.root.visible)
          x.fx.root.traverseVisible((o) => {
            if (o.userData.emitter && o.intensity > 0) emitters.push(o);
          });
      emitters.sort((a, b) => b.intensity - a.intensity);
      w.stageLamps.forEach((l, i) => {
        const o = emitters[i];
        l.intensity = o?.intensity || 0;
        if (o) {
          o.getWorldPosition(l.position);
          l.color.setHex(o.userData.emitter);
          l.distance = o.distance;
        }
      });
    }
    grade.uniforms.motion.value = v.blur * Math.max(0, Math.min(1, ((p?.speed || 0) - 28) / 26));
    grade.uniforms.pulse.value = p?.superNitro ? w.ctx.time : 0;
    if (w)
      for (const k of w.karts) {
        if (k === p) continue;
        const d = k.position.distanceTo(camera.position);
        k.object3D.visible = !k.dnf && d < [135, 245, 460][v.detail];
        if (k.model.parts) k.model.parts.head.visible = d < 160;
      }
  }
  function toggle() {
    pane.hidden = !pane.hidden;
    if (!pane.hidden) {
      document.querySelector('#studio')?.setAttribute('hidden', '');
      draw();
    }
  }
  addEventListener('resize', resize);
  apply();
  return { v, tune, toggle, step, choose, apply, pane };
}
