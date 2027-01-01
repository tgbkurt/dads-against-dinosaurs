// ?map=trout-lake | kitsilano | chinatown | downtown | gastown | granville | stanley. Without the parameter the first Gastown test area opens.
import troutLake from './troutLake.js';
import kitsilano from './kitsilano.js';
import downtown from './downtown.js';
import chinatown from './chinatown.js';
import gastown from './gastown.js';
import granville from './granville.js';
import stanley from './stanley.js';
import artGallery from './artGallery.js';

export const MAPS = [troutLake, kitsilano, chinatown, downtown, gastown, granville, stanley];
const HIDDEN = [artGallery]; // opens by its address only: not in any menu until it has been seen on screen
export const MAP = [...MAPS, ...HIDDEN].find((m) => m.id === new URLSearchParams(window.location.search).get('map')) ?? null;
