import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.jsx';
import { DadSelect, NEEDS_DAD } from './ui/DadSelect.jsx';
import { initPhysics } from './game/physics.js';
import { game } from './game/state.js';
import { shared } from './scene/uniforms.js';
import { colliders as gastown } from './level/layout.js';
import { MAP } from './level/maps/index.js';
import { resetFlags } from './game/flags.js';
import { combat, enemies, resetCombat } from './game/combat.js';
import { pickups, progress, stats, takeUpgrade } from './game/progress.js';
import { startAudio } from './audio/index.js';

const colliders = MAP?.colliders ?? gastown;
if (MAP) resetFlags(MAP);
resetCombat();
await initPhysics(colliders);
if (import.meta.env.DEV) window.__dad = { game, shared, colliders, combat, enemies, stats, progress, pickups, takeUpgrade }; // read by the automated tests

startAudio({ select: NEEDS_DAD });

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {NEEDS_DAD ? <DadSelect /> : <App />}
  </React.StrictMode>,
);
