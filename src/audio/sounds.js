// Every effect and how it is mixed. The files are in public/assets/sounds (list: files.json).
// gain: loudness; most: how many of it at once; gap: shortest time between two (seconds); order: how
// important it is when too much is playing; vary: random pitch change; rate: pitch; file: borrows another sound's files.
export const SOUNDS = {
  // the dads
  alex_shotgun_fire: { gain: 0.42, most: 3, order: 4, vary: 0.05 },
  shell_drop: { gain: 0.1, most: 1, order: 0 },
  murat_blast_fire: { gain: 0.3, most: 3, order: 4, vary: 0.05 },
  zap: { gain: 0.2, most: 2, gap: 0.15 },
  zapper: { gain: 0.3, most: 2, gap: 0.09, order: 2, vary: 0.15 },
  dad_step_alex: { gain: 0.13, most: 2, order: 0, vary: 0.1 },
  dad_step_murat: { gain: 0.13, most: 2, order: 0, vary: 0.1 },
  step_mud: { gain: 0.2, most: 2, order: 1, vary: 0.1 },
  heartbeat: { gain: 0.6, most: 1, order: 7, vary: 0 },
  dad_hurt: { gain: 0.6, most: 1, order: 6 },
  game_over: { gain: 0.8, most: 1, order: 9, vary: 0 },
  dash: { gain: 0.45, most: 1, order: 5 },
  leaf_blower: { gain: 0.6, most: 1, order: 5 },
  cooler_throw: { gain: 0.4, most: 1, order: 5 },

  // the partner: quieter and less important than the player and than any attack warning
  partner_shotgun: { file: 'alex_shotgun_fire', gain: 0.2, most: 2, order: 2, vary: 0.05 },
  partner_blast: { file: 'murat_blast_fire', gain: 0.14, most: 2, order: 2, vary: 0.05 },
  partner_hurt: { file: 'dad_hurt', gain: 0.3, most: 1, gap: 0.4, order: 3 },
  // either dad goes down and is helped up
  dad_down: { file: 'dad_hurt', gain: 0.75, most: 2, order: 8, rate: 0.7, vary: 0 },
  dad_help: { file: 'flag_rope', gain: 0.35, most: 1, order: 6, rate: 1.15, vary: 0 },
  dad_up: { file: 'level_up', gain: 0.4, most: 1, order: 8, rate: 1.12, vary: 0 },

  // hits and dinosaurs
  hit_small: { gain: 0.2, most: 3, gap: 0.05, order: 1, vary: 0.12 },
  hit_heavy: { gain: 0.32, most: 2, gap: 0.08, order: 2, vary: 0.1 },
  compy_chirp: { gain: 0.16, most: 3, gap: 0.12, order: 0, vary: 0.15 },
  compy_die: { gain: 0.24, most: 3, gap: 0.05, order: 1, vary: 0.12 },
  raptor_attack: { gain: 0.3, most: 2, gap: 0.12, order: 2, vary: 0.1 },
  raptor_die: { gain: 0.32, most: 2, gap: 0.08, order: 2, vary: 0.1 },
  pachy_grunt: { gain: 0.45, most: 2, gap: 0.15, order: 3 },
  pachy_die: { gain: 0.45, most: 1, order: 3 },
  gang: { file: 'raptor_attack', gain: 0.55, most: 1, gap: 1, order: 5, rate: 0.75 },
  elite: { file: 'raptor_attack', gain: 0.6, most: 1, gap: 0.6, order: 5, rate: 0.62 },
  spit: { gain: 0.5, most: 2, order: 4 },
  splat: { gain: 0.4, most: 2, gap: 0.08, order: 3 },
  boil: { gain: 0.6, most: 2, gap: 0.1, order: 5 },
  // the three worth aiming at (e.mark): a fuse, a climbing call and its choke, a bell for 'hit now'
  caller: { gain: 0.5, most: 1, gap: 0.3, order: 7, vary: 0 },
  call_cut: { gain: 0.65, most: 1, order: 8, vary: 0.04 },
  fuse: { gain: 0.45, most: 2, gap: 0.2, order: 6 },
  open_bell: { gain: 0.45, most: 2, gap: 0.2, order: 8, vary: 0 },
  boom_pack: { file: 'explosion', gain: 0.9, most: 1, order: 8, rate: 0.62, vary: 0.04 }, // a bomber taking its pack

  // bosses
  gary_roar: { gain: 0.8, most: 1, order: 8, vary: 0.03 },
  gary_attack: { gain: 0.6, most: 1, order: 7, vary: 0.04 },
  gary_die: { gain: 0.8, most: 1, order: 8, vary: 0 },
  linda_roar: { gain: 0.75, most: 1, order: 8, vary: 0.03 },
  linda_attack: { gain: 0.6, most: 1, order: 7, vary: 0.04 },
  linda_die: { gain: 0.75, most: 1, order: 8, vary: 0 },
  msrex_roar: { gain: 0.85, most: 1, order: 8, vary: 0.03 },
  msrex_attack: { gain: 0.65, most: 1, order: 7, vary: 0.04 },
  msrex_die: { gain: 0.85, most: 1, order: 8, vary: 0 },
  kevin_roar: { gain: 0.8, most: 1, order: 8, vary: 0.03 },
  kevin_attack: { gain: 0.6, most: 1, order: 7, vary: 0.05 },
  kevin_die: { gain: 0.8, most: 1, order: 8, vary: 0 },
  // Doug, the armoured one: grunts into a roar, a tail that lands like a sack of bricks
  doug_roar: { gain: 0.85, most: 1, order: 8, vary: 0.03 },
  doug_attack: { gain: 0.7, most: 1, order: 7, vary: 0.05 },
  doug_die: { gain: 0.85, most: 1, order: 8, vary: 0 },
  // Spino, the harbour master, and Theri, the gardener: their voices, their blows and their wind-ups
  spino_roar: { gain: 0.85, most: 1, order: 8, vary: 0.03 },
  spino_attack: { gain: 0.7, most: 1, order: 7, vary: 0.05 },
  spino_die: { gain: 0.85, most: 1, order: 8, vary: 0 },
  theri_roar: { gain: 0.85, most: 1, order: 8, vary: 0.03 },
  theri_attack: { gain: 0.7, most: 1, order: 7, vary: 0.05 },
  theri_die: { gain: 0.85, most: 1, order: 8, vary: 0 },
  boss_crash: { gain: 0.8, most: 1, order: 8, vary: 0.04 },
  boss_tail: { gain: 0.65, most: 2, gap: 0.12, order: 7, vary: 0.07 },
  boss_claw: { gain: 0.65, most: 2, gap: 0.12, order: 7, vary: 0.08 },
  boss_stick: { gain: 0.75, most: 1, order: 8, vary: 0.04 },
  warn_sides: { gain: 0.7, most: 1, order: 8, vary: 0.04 },
  warn_lanes: { gain: 0.55, most: 1, order: 8, vary: 0 },
  warn_slash: { gain: 0.75, most: 1, order: 8, vary: 0.04 },
  warn_prune: { gain: 0.75, most: 1, order: 8, vary: 0.04 },
  warn_slam: { gain: 0.75, most: 1, order: 8, vary: 0.03 },
  // the calm moments: both soft
  saved: { gain: 0.4, most: 1, gap: 0.5, order: 6, vary: 0 },
  area_clear: { gain: 0.35, most: 1, gap: 4, order: 7, vary: 0 },
  warn_sweep: { gain: 0.7, most: 1, order: 8, vary: 0.04 },
  warn_spin: { gain: 0.7, most: 1, order: 8, vary: 0.03 },
  // going down: a heavy blow for the big ones; a small dry pop for the rest, spaced out so a crowd stays clear
  kill_big: { gain: 0.75, most: 2, gap: 0.12, order: 7, vary: 0.05 },
  kill_pop: { gain: 0.22, most: 2, gap: 0.09, order: 1, vary: 0.18 },
  // a boss's big moves: a cue for each while he winds up, the blow when it lands, a simmer while it stays
  warn_charge: { gain: 0.75, most: 1, order: 8, vary: 0.04 },
  warn_stomp: { gain: 0.7, most: 1, order: 8, vary: 0 },
  warn_towels: { gain: 0.75, most: 1, order: 8, vary: 0.05 },
  warn_rope: { gain: 0.7, most: 1, order: 8, vary: 0.04 },
  warn_spill: { gain: 0.75, most: 1, order: 8, vary: 0.05 },
  warn_together: { gain: 0.7, most: 1, order: 9, vary: 0 }, // warm and rising: come here
  warn_apart: { gain: 0.45, most: 1, order: 9, vary: 0 }, // a shrill two-tone alarm: get away
  boss_slam: { gain: 0.6, most: 2, gap: 0.12, order: 7, vary: 0.08 },
  patch: { gain: 0.14 }, // a loop, see watchBoss
  boss_step: { gain: 0.4, most: 2, gap: 0.2, order: 3 },
  // the wave map's barricades; many dinosaurs hit at once, so the knocks are rationed
  wood_hit: { gain: 0.5, most: 2, gap: 0.3, order: 4, vary: 0.12 },
  wood_down: { gain: 0.75, most: 1, gap: 0.5, order: 8, vary: 0.05 },
  mend: { gain: 0.45, most: 1, gap: 0.5, order: 4, vary: 0.08 },
  mended: { gain: 0.45, most: 1, gap: 0.5, order: 6, vary: 0 },

  // extra weapons and blasts
  // the BBQ tongs (the card's id is still sandals): a quiet metal "click click"; several pairs hit at once, so few are let through
  sandal_smack: { file: 'tongs', gain: 0.22, most: 2, gap: 0.22, order: 1, vary: 0.1 },
  grill_burst: { gain: 0.45, most: 1, order: 4 },
  joke_rimshot: { gain: 0.6, most: 1, order: 6, vary: 0 },
  joke_crickets: { gain: 0.3, most: 1, order: 3, vary: 0 },
  ignite: { gain: 0.3, most: 2, gap: 0.12, order: 3, vary: 0.12 },
  burning: { gain: 0.3 }, // a loop, see watchFire
  explosion: { gain: 0.55, most: 3, gap: 0.08, order: 5, vary: 0.1 },
  crackers: { file: 'explosion', gain: 0.3, most: 6, gap: 0, order: 4, rate: 2.2, vary: 0.3 },
  ice_burst: { gain: 0.4, most: 2, gap: 0.12, order: 4, vary: 0.1 },
  steam: { gain: 0.45, most: 2, gap: 0.15, order: 4 },
  splash: { gain: 0.5, most: 2, gap: 0.1, order: 4 },
  rumble: { gain: 0.4, most: 2, gap: 0.2, order: 3 },

  // flags, waves and the way home
  flag_start: { gain: 0.4, most: 1, order: 6, vary: 0 },
  flag_rope: { gain: 0.45, most: 1, order: 5, vary: 0.03 },
  flag_won: { gain: 0.6, most: 1, order: 9, vary: 0 }, // a short sax fanfare on top of the chime
  surge: { gain: 0.65, most: 1, order: 7, vary: 0.04 }, // far off, a couple of seconds before they arrive
  flag_raised: { gain: 0.7, most: 1, order: 8, vary: 0 },
  monitor_squeal: { gain: 0.22, most: 1, order: 6, vary: 0 },
  wave_horn: { gain: 0.5, most: 1, order: 7, vary: 0.02 },
  herd_stampede: { gain: 0.55, most: 1, order: 6, vary: 0.03 },
  gate: { gain: 0.6, most: 2, gap: 0.15, order: 7 },
  stash: { gain: 0.5, most: 1, order: 7, vary: 0 },
  van_door: { gain: 0.6, most: 2, order: 8, vary: 0 },
  van_start: { gain: 0.55, most: 1, gap: 3, order: 8, vary: 0 },
  van_horn: { gain: 0.45, most: 2, order: 8, vary: 0 },

  // caps, level-up and menus
  pickup_cap: { gain: 0.16, most: 3, gap: 0.045, order: 2, vary: 0 },
  pickup_sandwich: { gain: 0.45, most: 1, order: 5 },
  level_up: { gain: 0.5, most: 1, order: 8, vary: 0 },
  ui_select: { gain: 0.4, most: 2, order: 8, vary: 0 },
  ui_open: { gain: 0.35, most: 1, order: 8, vary: 0 },
  ui_close: { gain: 0.35, most: 1, order: 8, vary: 0 },
  ui_locked: { gain: 0.4, most: 1, order: 8, vary: 0 },
};

// How loud the music and the background sound of each map are.
export const MUSIC = {
  title: { stem: 'music_title', level: 0.5 },
  boss: { stem: 'music_boss', level: 0.5 },
  'trout-lake': { stem: 'music_trout_lake', level: 0.42 },
  'trout-lake-big': { stem: 'music_trout_lake', level: 0.42 },
  kitsilano: { stem: 'music_kitsilano', level: 0.42 },
  downtown: { stem: 'music_downtown', level: 0.36 },
  chinatown: { stem: 'music_chinatown', level: 0.45 },
  // no music of their own yet
  gastown: { stem: 'music_chinatown', level: 0.45 },
  granville: { stem: 'music_kitsilano', level: 0.42 },
  'art-gallery': { stem: 'music_downtown', level: 0.42 },
  stanley: { stem: 'music_trout_lake', level: 0.42 },
};
export const BACKGROUND = {
  'trout-lake': { stem: 'amb_trout_lake', level: 0.22 },
  'trout-lake-big': { stem: 'amb_trout_lake', level: 0.22 },
  kitsilano: { stem: 'amb_kitsilano', level: 0.22 },
  downtown: { stem: 'amb_downtown', level: 0.35 },
  chinatown: { stem: 'loop_rain', level: 0.2 },
  gastown: { stem: 'loop_rain', level: 0.2 },
  granville: { stem: 'amb_kitsilano', level: 0.22 },
  'art-gallery': { stem: 'amb_downtown', level: 0.22 },
  stanley: { stem: 'amb_trout_lake', level: 0.22 },
};
