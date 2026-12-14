import { support } from './support.js';
import { group } from './props.js';
import { sabotage } from './sabotage.js';
import { cinema } from './cinema.js';
const silent = { chime() {}, explosion() {}, beep() {}, whoosh() {} };
const programs = { ...support, ...sabotage, ...cinema };
export function playEffect(w, e, q, audio) {
  const rivals = w.race.standings.filter((k) => k !== w.player && !k.finished);
  const rival = rivals.filter((x) => x.place < w.player.place).at(-1) || rivals[0];
  const k = e.target === 'player' ? w.player : e.target === 'leader' ? w.race.standings[0] : rival;
  if (!k || k.finished) return;
  const play = programs[e.id];
  if (!play) return;
  if ((e.category === 'Sabotage' || e.id === 'S06') && (k.guarded || k.ghost || k.starTimer > 0)) return;
  const root = group(w.scene);
  root.name = 'live-' + e.id;
  try {
    const fx = play({ w, e, q, k, root, audio: audio.ctx ? audio : silent });
    if (!fx) {
      root.removeFromParent();
      return;
    }
    if (audio.ctx) audio.beep(250 + parseInt(e.id.slice(1)) * 44, 0.1, 'triangle', 0.085);
    return {
      root,
      k,
      tick: fx.tick,
      stop() {
        try {
          fx.stop?.();
        } finally {
          root.removeFromParent();
        }
      },
    };
  } catch (err) {
    root.removeFromParent();
    throw err;
  }
}
