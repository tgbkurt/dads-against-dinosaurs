// ?map=trout-lake | kitsilano | downtown | chinatown. Without the parameter the first Gastown test area opens.
import troutLake from './troutLake.js';
import kitsilano from './kitsilano.js';
import downtown from './downtown.js';
import chinatown from './chinatown.js';

export const MAPS = [troutLake, kitsilano, downtown, chinatown];
export const MAP = MAPS.find((m) => m.id === new URLSearchParams(window.location.search).get('map')) ?? null;
