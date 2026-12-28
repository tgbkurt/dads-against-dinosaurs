// Neighbourhood definitions shared by the data scripts and the diorama app.
// Local frame: metres, x = east, z = south, origin = `center` (lat, lon).

export const HOODS = {
  'trout-lake': {
    name: 'Trout Lake',
    center: [49.25586, -123.06231], // centroid of OSM way 23102375 "Trout Lake"
    fetchHalf: 900, // metres downloaded around the centre
  },
  gastown: {
    name: 'Gastown',
    center: [49.28400, -123.10610],
    fetchHalf: 420,
  },
};

const M_PER_DEG_LAT = 111_320;

export function projector([lat0, lon0]) {
  const mPerDegLon = M_PER_DEG_LAT * Math.cos((lat0 * Math.PI) / 180);
  return (lon, lat) => [(lon - lon0) * mPerDegLon, (lat0 - lat) * M_PER_DEG_LAT];
}

export function bbox([lat0, lon0], half) {
  const dLat = half / M_PER_DEG_LAT;
  const dLon = half / (M_PER_DEG_LAT * Math.cos((lat0 * Math.PI) / 180));
  return { west: lon0 - dLon, south: lat0 - dLat, east: lon0 + dLon, north: lat0 + dLat };
}
