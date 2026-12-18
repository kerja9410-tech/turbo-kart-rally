// Shared by the in-game queue and the local Blessfinity adapter.
const rows = [
  ['S01', 'Nitro Boost', 'Exhaust boost', 3, 'drive'],
  ['S02', 'Super Nitro', 'High thrust and air distortion', 4, 'drive'],
  ['S03', 'Energy Shield', 'Block hits and status effects', 6, 'guard'],
  ['S04', 'Invincible', 'Star power and contact attack', 6, 'guard'],
  ['S05', 'Repair Car', 'Clear damage, spin and engine faults', 2, 'repair'],
  ['S06', 'Freeze Enemy', 'Stop a rival in ice', 3, 'ice', 'rival'],
  ['S07', 'Rocket Attack', 'Homing rocket on a rival', 3, 'rocket', 'rival'],
  ['S08', 'Teleport Forward', 'Skip ahead safely', 2, 'warp'],
  ['S09', 'Giant Car', 'Grow and shove other karts', 6, 'size'],
  ['S10', 'Ghost Mode', 'Phase through hazards and racers', 6, 'guard'],
  ['D01', 'Banana Rain', 'Falling peels spin passing karts', 6, 'banana'],
  ['D02', 'Oil Spill', 'Slick road and loss of grip', 5, 'oil'],
  ['D03', 'Flat Tire', 'Limp with a punctured wheel', 6, 'tire'],
  ['D04', 'Reverse Control', 'Invert steering', 4, 'steer'],
  ['D05', 'Engine Failure', 'Cut power and coast', 3, 'drive'],
  ['D06', 'Freeze Player', 'Lock the wheels in ice', 3, 'drive'],
  ['D07', 'Giant Boulder', 'Dodge a rolling rock', 6, 'rock'],
  ['D08', 'Zombie Invasion', 'Walking roadblocks', 7, 'zombie'],
  ['D09', 'Police Chase', 'Evade a pursuing patrol car', 8, 'patrol'],
  ['D10', 'Teleport Backward', 'Return to an earlier section', 2, 'warp'],
  ['C01', 'Dragon Attack', 'Evade a diving fire dragon', 8, 'special'],
  ['C02', 'Meteor Apocalypse', 'Watch for impact circles', 9, 'special'],
  ['C03', 'Giant Tornado', 'Steer against the pull', 8, 'special'],
  ['C04', 'Alien Abduction', 'Beam lift and safe landing', 7, 'special'],
  ['C05', 'Giant Monster', 'Avoid the island guardian’s stomp', 9, 'special'],
];
export const catalog = new Map(
  rows.map(([id, name, description, sec, group, target = 'player']) => [
    id,
    Object.freeze({
      id,
      name,
      description,
      category: { S: 'Support', D: 'Sabotage', C: 'Special Cinematic' }[id[0]],
      duration: sec * 1000,
      intensity: 1,
      quantity: 1,
      cooldown: group === 'special' ? 8000 : 1200,
      priority: id === 'S05' ? 5 : group === 'special' ? 4 : id[0] === 'S' ? 3 : 2,
      stackLimit: 1,
      group,
      target,
      animation: id,
      sound: id,
      enabled: true,
      username: 'Viewer',
      avatar: '',
    }),
  ]),
);
function str(v, n) {
  return typeof v === 'string' && v.length <= n && !/[\u0000-\u001f\u007f]/.test(v);
}
export function validate(e) {
  if (!e || !catalog.has(e.triggerId) || !str(e.eventId, 96) || !e.eventId.trim()) return null;
  const def = catalog.get(e.triggerId);
  const {
    quantity = 1,
    duration = def.duration,
    intensity = 1,
    avatar = '',
    username = 'Viewer',
    target = def.target,
    giftName = '',
    giftId = null,
  } = e;
  if (
    !str(username, 48) ||
    !username.trim() ||
    !str(giftName, 90) ||
    !str(avatar, 1024) ||
    !['rival', 'player', 'leader'].includes(target)
  )
    return null;
  if (giftId !== null && !str(giftId, 80) && !Number.isSafeInteger(giftId)) return null;
  if (avatar) {
    try {
      const u = new URL(avatar);
      if (u.protocol !== 'https:' || u.username || u.password) return null;
    } catch {
      return null;
    }
  }
  if (
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > 100 ||
    !Number.isInteger(duration) ||
    duration < 1000 ||
    duration > 15000 ||
    !Number.isFinite(intensity) ||
    intensity < 0.25 ||
    intensity > 3
  )
    return null;
  return {
    ...def,
    eventId: e.eventId,
    triggerId: def.id,
    quantity,
    duration,
    intensity,
    avatar,
    username: username.trim(),
    target,
    giftName,
    giftId,
  };
}
export class Queue {
  constructor(start, settings = {}, notify = () => {}) {
    this.start = start;
    this.settings = settings;
    this.notify = notify;
    this.pending = [];
    this.active = [];
    this.seen = new Map();
    this.next = new Map();
    this.history = [];
    this.now = 0;
  }
  log(e, status) {
    this.history.unshift({
      id: e?.triggerId || '?',
      username: e?.username || '',
      status,
      at: Math.round(this.now),
      quantity: e?.quantity,
      eventId: e?.eventId,
    });
    if (this.history.length > 120) this.history.pop();
    return status;
  }
  push(raw, netTarget) {
    const e = validate(raw);
    if (!e) return this.log(null, 'invalid');
    if (this.settings[e.id]?.enabled === false) return this.log(e, 'disabled');
    if (this.seen.has(e.eventId)) return this.log(e, 'duplicate');
    if (this.pending.length >= 48) return this.log(e, 'full');
    this.seen.set(e.eventId, this.now);
    if (this.seen.size > 2048) this.seen.delete(this.seen.keys().next().value);
    e.netTarget = netTarget;
    e.at = this.now;
    e.team = e.id[0] === 'C' ? this.settings[e.id]?.team || 'Sabotage' : e.category;
    const combo = this.pending.find(
      (x) =>
        x.id === e.id &&
        x.username === e.username &&
        x.target === e.target && x.netTarget === netTarget &&
        this.now - x.at < 750 &&
        x.quantity + e.quantity <= 100,
    );
    if (combo) {
      combo.quantity += e.quantity;
      return this.log(e, 'combo');
    }
    this.pending.push(e);
    this.pending.sort((a, b) => b.priority - a.priority);
    return this.log(e, 'queued');
  }
  end(x, status) {
    const i = this.active.indexOf(x);
    if (i < 0) return;
    this.active.splice(i, 1);
    try {
      x.fx.stop?.();
    } catch (err) {
      console.error('cleanup', err);
    }
    this.log(x.e, status);
  }
  cancel(fn) {
    for (const x of [...this.active]) if (fn(x)) this.end(x, 'cleared');
  }
  tick(dt) {
    this.now += dt * 1000;
    for (const x of [...this.active]) if (this.now >= x.until) this.end(x, 'ended');
    for (let i = 0; i < this.pending.length; ) {
      const e = this.pending[i];
      if (this.now - e.at > 45000 || this.settings[e.id]?.enabled === false) {
        this.log(e, 'expired');
        this.pending.splice(i, 1);
        continue;
      }
      if (
        this.active.length >= 6 ||
        this.next.get(e.id) > this.now ||
        this.active.filter((a) => a.e.group === e.group && (e.group === 'special' || a.e.target === e.target))
          .length >= e.stackLimit ||
        this.active.some((a) => a.e.id === e.id)
      ) {
        i++;
        continue;
      }
      this.pending.splice(i, 1);
      e.power = Math.min(3, e.intensity * (1 + Math.log2(e.quantity) * 0.16));
      try {
        const fx = this.start(e, this);
        if (!fx) {
          this.log(e, 'blocked');
          continue;
        }
        this.active.push({ e, fx, until: this.now + e.duration });
        this.next.set(e.id, this.now + e.cooldown);
        this.log(e, 'active');
        this.notify(e);
      } catch (err) {
        this.log(e, 'failed');
        console.error('trigger ' + e.id, err);
      }
      break;
    }
    for (const x of [...this.active]) {
      try {
        x.fx.tick?.(1 - (x.until - this.now) / x.e.duration, dt);
      } catch (err) {
        console.error('effect ' + x.e.id, err);
        this.end(x, 'failed');
      }
    }
  }
  reset() {
    this.cancel(() => true);
    this.pending.length = 0;
    this.next.clear();
  }
}
