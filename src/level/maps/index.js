// ?map=trout-lake | kitsilano | chinatown | downtown | gastown | granville | stanley. Without the parameter the first Gastown test area opens.
import troutLake from './troutLake.js';
import kitsilano from './kitsilano.js';
import downtown from './downtown.js';
import chinatown from './chinatown.js';
import gastown from './gastown.js';
import granville from './granville.js';
import stanley from './stanley.js';

export const MAPS = [troutLake, kitsilano, chinatown, downtown, gastown, granville, stanley];
export const MAP = MAPS.find((m) => m.id === new URLSearchParams(window.location.search).get('map')) ?? null;
