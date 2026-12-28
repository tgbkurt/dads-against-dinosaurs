// Downloads the raw map data for every neighbourhood into data/cache/.
// Cached files are reused; pass --refresh to download again.
//   Overture Maps buildings  (overturemaps CLI in .venv-data)
//   OpenStreetMap features   (Overpass API)
//   City of Vancouver street trees (opendata.vancouver.ca)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOODS, bbox } from '../../src/vancouver/hoods.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const cache = join(root, 'data', 'cache');
const refresh = process.argv.includes('--refresh');
const cli = join(root, '.venv-data', process.platform === 'win32' ? 'Scripts/overturemaps.exe' : 'bin/overturemaps');
const UA = { 'User-Agent': 'diorama-data-prep/1.0' };
mkdirSync(cache, { recursive: true });

const overpassQuery = (b) => {
  const box = `(${b.south},${b.west},${b.north},${b.east})`;
  return `[out:json][timeout:180];(
    way["highway"]${box}; way["railway"]${box}; way["waterway"]${box};
    way["natural"]${box}; relation["natural"="water"]${box};
    way["leisure"]${box}; relation["leisure"]${box};
    way["landuse"]${box}; way["amenity"]${box};
    node["natural"="tree"]${box}; way["natural"="tree_row"]${box};
    node["highway"="street_lamp"]${box};
    node["amenity"="clock"]${box}; way["building"]["name"]${box};
  );out body geom;`;
};

async function getJson(url, options, tries = 4) {
  for (let i = 1; ; i++) {
    const res = await fetch(url, options);
    if (res.ok) return res.json();
    if (i >= tries) throw new Error(`${res.status} ${res.statusText} for ${url}`);
    await new Promise((r) => setTimeout(r, 5000 * i));
  }
}

for (const [id, hood] of Object.entries(HOODS)) {
  const b = bbox(hood.center, hood.fetchHalf);

  const buildings = join(cache, `${id}.buildings.geojson`);
  if (refresh || !existsSync(buildings)) {
    console.log(`[${id}] Overture buildings...`);
    execFileSync(cli, ['download', `--bbox=${b.west},${b.south},${b.east},${b.north}`, '-f', 'geojson', '--type=building', '-o', buildings], { stdio: 'inherit' });
  }

  const osm = join(cache, `${id}.osm.json`);
  if (refresh || !existsSync(osm)) {
    console.log(`[${id}] OpenStreetMap...`);
    const data = await getJson('https://overpass-api.de/api/interpreter', {
      method: 'POST', headers: UA, body: new URLSearchParams({ data: overpassQuery(b) }),
    });
    writeFileSync(osm, JSON.stringify(data));
  }

  const trees = join(cache, `${id}.cov-trees.geojson`);
  if (refresh || !existsSync(trees)) {
    console.log(`[${id}] City of Vancouver street trees...`);
    const [lat, lon] = hood.center;
    const where = encodeURIComponent(`within_distance(geo_point_2d, geom'POINT(${lon} ${lat})', ${Math.round(hood.fetchHalf * 1.4)}m)`);
    const data = await getJson(`https://opendata.vancouver.ca/api/explore/v2.1/catalog/datasets/public-trees/exports/geojson?where=${where}`, { headers: UA });
    writeFileSync(trees, JSON.stringify(data));
  }
}
console.log('Data cached in data/cache/.');
