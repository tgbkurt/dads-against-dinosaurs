// ?map=trout-lake | kitsilano | chinatown | downtown | gastown | granville | stanley. Without the parameter the first Gastown test area opens.
import troutLake from './troutLake.js';
import kitsilano from './kitsilano.js';
import downtown from './downtown.js';
import chinatown from './chinatown.js';
import gastown from './gastown.js';
import granville from './granville.js';
import stanley from './stanley.js';
import artGallery from './artGallery.js';
import troutLakeBig from './troutLakeBig.js';

export const MAPS = [troutLake, kitsilano, chinatown, downtown, gastown, granville, stanley];
const HIDDEN = [artGallery, troutLakeBig]; // open by their address only: not in any menu
export const MAP = [...MAPS, ...HIDDEN].find((m) => m.id === new URLSearchParams(window.location.search).get('map')) ?? null;
