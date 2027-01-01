// Watches the game and plays the sound of whatever changed since the last frame, like the radio box does
// for its lines. It only reads: the game logic does not know about sound.
import { CAMERA, DAD, PLAYER } from '../config.js';
import { game } from '../game/state.js';
import { CHOICE, combat, DINOS, enemies, SURGE } from '../game/combat.js';
import { barricades, SIEGE, waves } from '../game/waves.js';
import { pickups, progress, stats, UPGRADES } from '../game/progress.js';
import { dads, partner } from '../game/dads.js';
import { gates, rewards } from '../game/gates.js';
import { skills } from '../game/skills.js';
import { footing, hazard, world } from '../game/world.js';
import { MAP } from '../level/maps/index.js';
import { hush, load, loop, play, running } from './engine.js';
import { BACKGROUND, MUSIC, SOUNDS } from './sounds.js';

const yaw = (CAMERA.yawDeg * Math.PI) / 180;
const HEAR = 30; // metres; nothing further away is heard
const LOW = 0.3; // share of full health below which the heart is heard
const STRIDE = 2.1; // metres between two footsteps

/** Where something is heard: further away is quieter, and left on the screen is left. */
function from(x, z, more) {
  const { position: p } = game.player, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
  return {
    level: d > HEAR ? 0 : 1 / (1 + (d / 11) ** 2),
    pan: Math.max(-0.7, Math.min(0.7, (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / 16)),
    ...more,
  };
}
const music = (name, fade) => loop('music', MUSIC[name].stem, MUSIC[name].level, fade);

// Dinosaurs without a sound of their own borrow one at another pitch.
const DIE = { compy: ['compy_die'], raptor: ['raptor_die'], pachy: ['pachy_die'], dilo: ['raptor_die', 1.3], caller: ['pachy_die', 0.8] }; // the bomber dies with its blast
const ATTACK = { compy: ['compy_chirp'], raptor: ['raptor_attack'], pachy: ['pachy_grunt'], bomber: ['boil'] }; // the spitter: when it spits; the caller: see watchMarks
const HEAVY = ['pachy', 'caller'];
const STEPS = { gary: 0.62, msrex: 0.55, kevin: 0.42, doug: 0.7, spino: 0.6, theri: 0.75 }; // seconds between two steps; Linda flies

const before = new Map(); // dinosaur -> what it was doing in the last frame
const seenBlasts = new WeakSet(), seenGlobs = new WeakSet(), seenArcs = new WeakSet(), seenWarnings = new WeakSet();
const was = {
  gates: new Set(), stashes: 0, volley: -1, hurt: -10, dead: false, won: false, grill: 0, joke: 0, dash: -10, ability: -10, cooler: null, boss: null,
  flags: {}, waves: 0, banked: 0, clearedAt: 0, flagAt: -10, overtime: null, escape: null, job: null, done: 0, xp: 0, level: 1, choices: null, locked: null, owned: 0, menu: false,
  x: null, z: null, walked: 0, shots: 0, caps: 0, capAt: 0, chirpAt: 0, stepAt: 0, ropeAt: 0, alarmAt: 0, beatAt: 0, inVan: false, atLocked: false, sandwiches: [],
};
const later = []; // sounds waiting for their moment in game time: {at, name, options}
const after = (seconds, name, options) => later.push({ at: game.time + seconds, name, options });

// A loop that belongs to the fight. Once it is lost or won, the game stops updating what set it off (a car alarm,
// say), so the loop has to end here or it would go on over the game-over screen.
const fightLoop = (slot, stem, level, fade) => loop(slot, combat.dead || combat.won ? null : stem, level, fade);

function watchDinos() {
  let woke = null;
  for (const e of enemies) {
    let b = before.get(e);
    if (!b) before.set(e, b = { state: 'off', hitAt: -1, smackAt: -1, struck: false });
    if (e.active || b.state !== 'off') {
      const { state } = e, spec = DINOS[e.type], here = () => from(e.x, e.z);
      if (e.hitAt !== b.hitAt && e.hitAt > 0 && state !== 'die') play(spec.boss || e.elite || HEAVY.includes(e.type) ? 'hit_heavy' : 'hit_small', here());
      if (e.smackAt !== b.smackAt && e.smackAt > 0) play('sandal_smack', here());
      if (e.type === 'dilo' && state === 'attack' && e.struck && !b.struck) play('spit', here());
      if (state !== b.state) {
        if (state === 'die') {
          const [name, rate = 1] = spec.boss ? [`${e.type}_die`] : DIE[e.type] ?? [];
          if (name) play(name, from(e.x, e.z, { rate: e.elite ? 0.6 : rate }));
        } else if (state === 'attack') {
          const [name] = spec.boss ? [`${e.type}_attack`] : e.elite ? ['elite'] : ATTACK[e.type] ?? [];
          if (name) play(name, here());
        } else if (state === 'charge') play('pachy_grunt', from(e.x, e.z, { rate: 0.75, level: 1 }));
        else if (state === 'chase' && b.state === 'wait') woke = e;
      }
    }
    b.state = e.active ? e.state : 'off';
    b.hitAt = e.hitAt; b.smackAt = e.smackAt; b.struck = e.struck;
  }
  if (woke) play('gang', from(woke.x, woke.z));

  if (game.time >= was.chirpAt) { // now and then one of the small ones chirps
    was.chirpAt = game.time + 0.5 + Math.random() * 1.1;
    const near = enemies.filter((e) => e.active && e.type === 'compy' && e.state === 'chase');
    const e = near[Math.floor(Math.random() * near.length)];
    if (e) play('compy_chirp', from(e.x, e.z));
  }
  const { boss } = combat;
  if (boss && boss !== was.boss) { was.boss = boss; play(`${boss.type}_roar`); }
  if (boss?.active && boss.speed > 0 && boss.state === 'chase' && STEPS[boss.type] && game.time >= was.stepAt) {
    was.stepAt = game.time + STEPS[boss.type];
    play('boss_step', from(boss.x, boss.z));
  }
}

function watchDad() {
  const { x, z } = game.player.position;
  if (combat.volley.at !== was.volley) {
    was.volley = combat.volley.at;
    if (DAD === 'hank') {
      play('alex_shotgun_fire', { rate: stats.back ? 0.88 : 1 });
      if (++was.shots % 2 === 0) after(0.4, 'shell_drop');
    } else play('murat_blast_fire');
  }
  for (const a of combat.arcs) {
    if (seenArcs.has(a)) continue;
    seenArcs.add(a);
    // the Porch Bug Zapper's bolts start at a dad, the jumps of the jumper cables at a dinosaur
    const porch = game.time < combat.zapUntil && dads.some((d) => Math.hypot(d.body.position.x - a.x0, d.body.position.z - a.z0) < 0.5);
    play(porch ? 'zapper' : 'zap', from(a.x, a.z));
  }
  if (combat.hurtAt !== was.hurt) { was.hurt = combat.hurtAt; if (!combat.dead) play('dad_hurt', { rate: DAD === 'hank' ? 0.94 : 1.04 }); }
  if (combat.dead && !was.dead) { was.dead = true; play('game_over'); }
  const health = combat.hp / stats.maxHp;
  if (health < LOW && !combat.dead && !combat.won && game.time >= was.beatAt) { // faster and louder the closer he is to losing
    was.beatAt = game.time + 0.6 + 1.2 * health;
    play('heartbeat', { level: 1 - health });
  }

  if (skills.dashAt !== was.dash) { was.dash = skills.dashAt; play('dash'); }
  if (skills.abilityAt !== was.ability) { was.ability = skills.abilityAt; play(DAD === 'hank' ? 'leaf_blower' : 'cooler_throw'); }
  if (combat.grillAt !== was.grill) { was.grill = combat.grillAt; play('grill_burst'); }
  if (combat.jokeAt !== was.joke) {
    was.joke = combat.jokeAt;
    play('joke_rimshot');
    if (stats.punchline) after(0.55, 'explosion', { level: 0.6 }); else after(1.3, 'joke_crickets');
  }

  // footsteps by the metre; a dash is not a step
  const moved = was.x === null ? 0 : Math.hypot(x - was.x, z - was.z);
  was.x = x; was.z = z;
  if (moved < 1 && skills.dashLeft <= 0 && !combat.dead) was.walked += moved;
  if (was.walked > STRIDE) {
    was.walked = 0;
    play(footing(x, z) < 1 ? 'step_mud' : DAD === 'hank' ? 'dad_step_alex' : 'dad_step_murat', { level: Math.min(1, Math.hypot(game.player.velocity.x, game.player.velocity.z) / PLAYER.speed) });
  }
}

// The dad who fights beside the player, and what happens to both: going down and being helped up.
const PARTNER = 0.6; // his skills compared with the player's
const mate = { volley: -1, hurt: -10, dash: -10, ability: -10, grill: 0, joke: 0, owned: 0, role: null };
const fallen = new Map(); // dad -> {down, revive, helpAt}
const since = (key, now) => { const is = now !== undefined && now !== mate[key]; if (is) mate[key] = now; return is; }; // true once per change
function watchPartner() {
  for (const d of dads) {
    const { down = false, revive = 0 } = d.self, { x, z } = d.body.position;
    let b = fallen.get(d);
    if (!b) fallen.set(d, b = { down: false, revive: 0, helpAt: 0 });
    const here = () => { const f = from(x, z); return { ...f, level: Math.max(0.6, f.level) }; }; // also heard from far away
    if (down && !b.down) { play('dad_down', here()); after(0.25, 'boss_step', here()); }
    if (!down && b.down && !combat.dead && !combat.won) play('dad_up', here());
    if (down && revive > b.revive && game.time >= b.helpAt) { b.helpAt = game.time + 3; play('dad_help', here()); }
    Object.assign(b, { down, revive });
  }
  if (!partner?.self.volley) return;
  const { self, skills: his, build, kind, body } = partner;
  const here = (more) => { const f = from(body.position.x, body.position.z, more); return { ...f, level: f.level * PARTNER }; };
  const alex = kind === 'hank';
  if (since('volley', self.volley.at)) play(alex ? 'partner_shotgun' : 'partner_blast', from(body.position.x, body.position.z));
  if (since('hurt', self.hurtAt) && !self.down) play('partner_hurt', from(body.position.x, body.position.z, { rate: alex ? 0.94 : 1.04 }));
  if (since('dash', his.dashAt)) play('dash', here());
  if (since('ability', his.abilityAt)) play(alex ? 'leaf_blower' : 'cooler_throw', here());
  if (since('grill', self.grillAt)) play('grill_burst', here());
  if (since('joke', self.jokeAt)) play('joke_rimshot', here());
  const owned = Object.values(build.owned ?? {}).reduce((sum, n) => sum + n, 0), role = build.subclass ?? null;
  if (role !== mate.role && role) play('level_up', { level: 0.5, rate: 0.9 });
  else if (owned > mate.owned) play('ui_select', { level: 0.5, rate: 1.15 });
  mate.role = role; mate.owned = owned;
}

// Kills: every one leaves a puff (combat.pops); the big ones are also named in combat.bigKill.
const seenPops = new WeakSet();
let bigAt = null;
function watchKills() {
  const big = combat.bigKill;
  if (big && big.at !== bigAt) {
    bigAt = big.at;
    const f = from(big.x, big.z);
    play('kill_big', { ...f, level: Math.max(0.6, f.level) });
  }
  for (const p of combat.pops) {
    if (seenPops.has(p)) continue;
    seenPops.add(p);
    if (big && p.at === big.at && p.x === big.x && p.z === big.z) continue; // it has its heavy blow
    play('kill_pop', from(p.x, p.z));
  }
}

const alight = new WeakSet();
function watchFire() {
  let heat = 0;
  for (const e of enemies) {
    const on = e.active && e.state !== 'die' && game.time < e.burnUntil;
    if (!on) { alight.delete(e); continue; }
    const here = from(e.x, e.z);
    heat += here.level;
    if (!alight.has(e)) { alight.add(e); play('ignite', here); }
  }
  // one crackle for all of them, louder the more are on fire; in steps, so the volume is not set every frame
  fightLoop('fire', heat > 0.05 ? 'burning' : null, SOUNDS.burning.gain * Math.ceil(Math.min(1, heat / 4) * 5) / 5, 0.4);
}

// The blows that are not just a slam; the move he is in says which one landed. A crash into a wall leaves him resting.
const BLOW = { sides: 'boss_tail', slash: 'boss_claw', prune: 'boss_claw', slam: 'boss_stick' };
const blow = () => (combat.boss?.type === 'spino' && combat.boss.act?.name === 'rest' ? 'boss_crash' : BLOW[combat.boss?.act?.name] ?? 'boss_slam');
const BLAST = { ice: 'ice_burst', steam: 'steam', water: 'splash', paint: 'splat', fire: 'explosion' };
function watchBlasts() {
  for (const b of combat.blasts) {
    if (seenBlasts.has(b)) continue;
    seenBlasts.add(b);
    if (b.boss) { play(blow(), from(b.x, b.z)); continue; }
    if (!BLAST[b.kind]) continue;
    play(BLAST[b.kind], from(b.x, b.z));
    if (b.kind === 'fire' && b.r === CHOICE.bomb.r) { // shot down among its pack: much heavier
      play('boom_pack', from(b.x, b.z));
      play('kill_big', from(b.x, b.z, { rate: 0.7 }));
    }
    if (b.kind === 'fire' && hazard?.kind === 'fire' && b.r === hazard.r) { // a crate of firecrackers
      for (let i = 1; i < 6; i++) after(i * 0.07 + Math.random() * 0.05, 'crackers', from(b.x, b.z));
    }
  }
  for (const w of combat.warnings) {
    if (seenWarnings.has(w)) continue;
    seenWarnings.add(w);
    if (hazard?.every && !w.by && !w.boss && w.r === hazard.r) play('rumble', from(w.x, w.z));
  }
}

function watchFlags() {
  const { x, z } = game.player.position;
  let atLocked = false;
  for (const zone of MAP?.zones ?? []) {
    const { progress: now, raised, locked } = game.flags[zone.id], b = (was.flags[zone.id] ??= { progress: 0, raised: false });
    if (!raised && now > b.progress) {
      if (b.progress === 0) play('flag_start');
      if (game.time >= was.ropeAt) { was.ropeAt = game.time + 3.4; play('flag_rope'); }
    }
    b.progress = now;
    if (locked && Math.hypot(x - zone.x, z - zone.z) < zone.r) atLocked = true;
  }
  if (atLocked && !was.atLocked) play('ui_locked');
  was.atLocked = atLocked;

  if (combat.started.size > was.waves) { // the baby monitor squeals, and they heard it
    was.waves = combat.started.size;
    play('monitor_squeal');
    if (!combat.stand?.[[...combat.started].at(-1)]) after(0.9, 'wave_horn'); // a flag with surges has its own warning
    if (was.waves === MAP.zones.length) after(2.2, 'herd_stampede');
  }
  if (combat.escape && !was.escape) { was.escape = combat.escape; after(0.8, 'herd_stampede'); after(1.6, 'wave_horn', { rate: 0.85 });
    const { x: vx, z: vz } = combat.escape, call = { ...from(vx, vz), level: Math.max(0.5, from(vx, vz).level) }; // the minivan calls from where it stands
    after(2.8, 'van_horn', call); after(3.15, 'van_horn', call);
  }
  const inVan = combat.escape?.progress > 0;
  if (inVan && !was.inVan) play('van_start');
  was.inVan = inVan;
  if (!combat.won) was.won = false; // a new run in the same page
  if (combat.won && !was.won && MAP?.mode === 'waves') { was.won = true; play('flag_won'); } // the last wave is beaten: no minivan here
  if (combat.won && !was.won) { was.won = true; play('van_door'); after(0.35, 'van_door', { rate: 1.1 }); after(0.7, 'level_up', { rate: 0.8 }); after(1.1, 'van_horn'); after(1.4, 'van_horn'); }
}

// These must be heard even while the reward cards, which open with a won flag or Overtime, have the game paused.
function watchStand() {
  for (const zone of MAP?.zones ?? []) {
    const { raised } = game.flags[zone.id], b = (was.flags[zone.id] ??= { progress: 0, raised: false });
    if (raised && !b.raised) { play('flag_raised'); play('flag_won'); was.flagAt = game.time; }
    b.raised = raised;
  }
  const { surge } = combat;
  // The wave map names a wave's streets a whole rest ahead (no zone, and `sides` are directions there): its
  // warning waits until just before the wave.
  const street = surge?.zone === null, early = street && game.time < surge.at - SURGE.warn;
  if (surge && surge !== was.surge && !early) { // from the side they will come from; the last one is closer and lower
    const last = surge.n === surge.of, side = surge.sides[0], { x, z } = game.player.position;
    const pan = side ? from(...(street ? [x + side.x * 20, z + side.z * 20] : [side.x, side.z])).pan : 0;
    play('surge', { pan, level: last ? 1 : 0.7, rate: last ? 0.88 : 1 });
  }
  if (!early) was.surge = surge; // Overtime's one surge is warned the same way, closer and lower like a last one
  const result = combat.overtimeResult; // how Overtime ended: the fanfare again, or the sound of a lost side job
  if (result && result !== was.overtime) play(result.won ? 'flag_won' : 'ui_locked', result.won ? {} : { rate: 0.7 });
  was.overtime = result;
  // an upgrade put by for the next calm moment, and the calm moment itself (not on top of a flag's fanfare)
  const banked = progress.banked ?? 0, clearedAt = combat.clearedAt ?? 0;
  if (banked > was.banked) play('saved');
  // (the wave map has its own chime the moment the rest begins: watchBarricades)
  if (clearedAt > was.clearedAt && MAP?.mode !== 'waves' && game.time - was.flagAt > 2.5 && !combat.dead && !combat.won) play('area_clear');
  was.banked = banked; was.clearedAt = clearedAt;
}

// The three worth aiming at. The call is heard as long as it lasts and stops the moment it does not.
const marks = new WeakMap(); // dinosaur -> {mark, fuseAt}
let calling = false, cutAt = 0;
function watchMarks() {
  let now = false;
  for (const e of enemies) {
    let b = marks.get(e);
    if (!b) marks.set(e, b = { mark: null, fuseAt: 0 });
    const mark = e.active && e.state !== 'die' ? e.mark ?? null : null;
    if (mark === 'calling') now = true;
    if (mark !== b.mark) {
      const f = from(e.x, e.z), near = { ...f, level: Math.max(0.6, f.level) };
      if (mark === 'calling') play('caller', near);
      if (mark === 'open') play('open_bell', near);
      if (mark === 'boom' && game.time >= b.fuseAt) { b.fuseAt = game.time + 2; play('fuse', near); } // a pack that comes and goes fizzes once
      b.mark = mark;
    }
  }
  if (calling && !now) hush('caller');
  calling = now;
  if (combat.message === 'Call cut off!' && combat.messageUntil !== cutAt) { cutAt = combat.messageUntil; play('call_cut'); }
}

// A boss's big moves (bosses.js): the roar between two phases, a cue as each attack winds up, and what stays behind.
let bossState = null, bossAct = null;
function watchBoss() {
  const { boss } = combat, alive = boss?.active && boss.state !== 'die';
  if (alive) {
    if (boss.state === 'roar' && bossState !== 'roar') { // his own voice, lower and longer than when he arrived
      play(`${boss.type}_roar`, { rate: 0.82 });
      play('boss_slam', { rate: 0.7, level: 0.6 });
    }
    const { act } = boss;
    if (act && act !== bossAct) {
      const f = from(boss.x, boss.z), near = { ...f, level: Math.max(0.7, f.level) };
      if (act.name === 'march') for (let i = 0; i < 4; i++) after(i * 0.22, 'boss_step', near);
      else if (act.name === 'together' || act.name === 'apart') play(`warn_${act.name}`); // for both dads, so not placed
      else if (act.name !== 'rest') play(`warn_${act.name === 'double' ? 'charge' : act.name}`, near);
      if (act.name === 'charge') { after(0.4, 'boss_step', near); after(0.75, 'boss_step', near); } // pawing the ground
    }
  }
  bossState = alive ? boss.state : null;
  bossAct = alive ? boss.act : null;
  const stays = combat.strikes?.some((s) => s.tick && s.done && game.time < s.w.until);
  fightLoop('patch', stays ? 'patch' : null, SOUNDS.patch.gain, 0.3);
}

// The wave map: knocks on the barricades, one going down, hammering while a dad mends one, and the rest between waves.
const posts = new WeakMap(); // section -> what it was a frame ago
let phase = 'rest';
function watchBarricades() {
  for (const b of barricades) {
    const old = posts.get(b);
    if (old) {
      const here = from(b.x, b.z), near = { ...here, level: Math.max(0.5, here.level) };
      if (b.state === 'wrecked' && old.state !== 'wrecked') play('wood_down', near); // also heard from across the plaza
      else if (b.hitAt > old.hitAt) play('wood_hit', here);
      if (b.repair > old.repair) play('mend', near);
      if (b.hp >= SIEGE.hp && old.hp < SIEGE.hp) play('mended', near);
    }
    posts.set(b, { state: b.state, hitAt: b.hitAt, repair: b.repair, hp: b.hp });
  }
  if (waves.state === 'rest' && phase === 'fight' && !combat.dead) play('area_clear');
  phase = waves.state;
}

function watchGates() {
  for (const g of gates) {
    if (!(g.openedAt > 0) || was.gates.has(g.id)) continue;
    was.gates.add(g.id);
    play('gate', { ...from(g.x, g.z), level: Math.max(0.4, from(g.x, g.z).level) }); // it says where the way is open now
  }
  const taken = rewards.filter((r) => r.taken).length;
  if (taken > was.stashes) { play('stash'); after(0.35, 'level_up', { rate: 1.25 }); }
  was.stashes = taken;
}

function watchJobs() {
  const { job } = world;
  if (job && job !== was.job) play(job.elite ? 'elite' : 'flag_start');
  if (world.done > was.done) play('level_up', { rate: 1.25 });
  else if (was.job && !job && !combat.escape && !combat.won) play('ui_locked', { rate: 0.7 });
  was.job = job; was.done = world.done;
  const at = job?.kind === 'alarm' ? from(job.x, job.z) : null;
  fightLoop('alarm', at ? 'car_alarm_1' : null, at ? Math.round(2 + at.level * 10) / 40 : 0, 0.2);
}

function watchPickups() {
  if (progress.xp > was.xp || progress.level > was.level) { // caps in a row climb in pitch
    was.caps = game.time - was.capAt < 0.5 ? Math.min(12, was.caps + 1) : 0;
    was.capAt = game.time;
    play('pickup_cap', { rate: 1 + was.caps * 0.05 });
  }
  was.xp = progress.xp; was.level = progress.level;
  const { x, z } = game.player.position;
  if (was.sandwiches.some((p) => Math.hypot(p.x - x, p.z - z) < 3 && !pickups.includes(p))) play('pickup_sandwich');
  was.sandwiches = pickups.filter((p) => p.kind === 'sandwich');
}

// The level-up cards and the menus; these also work while the game is paused.
function watchScreens() {
  const { choices, owned, locked } = progress;
  const taken = Object.values(owned).reduce((sum, n) => sum + n, 0);
  if (choices && !was.choices) { if (!UPGRADES[choices[0]].reward) play('level_up'); } // a flag's reward already has its fanfare
  else if (choices && choices !== was.choices) play('ui_open'); // reroll or banish
  else if (choices && locked !== was.locked) play('ui_close', { rate: locked ? 1.2 : 0.9 });
  if (taken > was.owned) {
    const evolved = Object.keys(owned).some((id) => UPGRADES[id].evolution && !was.evolved?.includes(id));
    play('ui_select');
    if (evolved) { play('flag_raised', { rate: 0.8 }); play('explosion', { level: 0.5, rate: 0.7 }); }
  }
  was.evolved = Object.keys(owned).filter((id) => UPGRADES[id].evolution);
  was.choices = choices; was.owned = taken; was.locked = locked;
  if (game.menu !== was.menu) { was.menu = game.menu; play(game.menu ? 'ui_open' : 'ui_close'); }
}

function chooseMusic() {
  if (!MAP) { music('title'); return; }
  const { boss, escape, dead, won } = combat;
  if (dead) { loop('music', null, 0, 3); return; }
  const fight = !won && (escape || (boss?.active && boss.state !== 'die'));
  music(won ? 'title' : fight ? 'boss' : MAP.id, fight ? 1 : 3);
  if (combat.raised > 0) load(MUSIC.boss.stem); // so that it is there when the boss arrives
}

/** Runs every frame, also before the first key or click: then nothing sounds, but it stays up to date. */
export function watchGame() {
  if (running()) {
    chooseMusic();
    const back = BACKGROUND[MAP?.id] ?? { stem: 'loop_rain', level: 0.2 };
    loop('background', back.stem, back.level);
  }
  watchStand();
  watchScreens();
  if (game.paused) return;
  watchDad();
  watchPartner();
  watchDinos();
  watchKills();
  watchMarks();
  watchBoss();
  watchBarricades();
  watchFire();
  watchBlasts();
  if (MAP) watchFlags();
  watchGates();
  watchJobs();
  watchPickups();
  for (let i = later.length - 1; i >= 0; i--) if (game.time >= later[i].at) { const [s] = later.splice(i, 1); play(s.name, s.options); }
}
