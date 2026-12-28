// What can hide the dad from the camera, with real heights. The physics colliders are no use for this: they are
// only 3 m tall, so behind a tower the line to the camera would pass above them.
const boxes = new Set();

/** Registers a box (centre x, z, size w, d, from y0 up to y1) and returns the function that removes it. */
export function addOccluder({ x, z, w, d, y0 = 0, y1 }) {
  // lamps and signs are too thin to hide him, kerbs too low, and whole-map models are not one solid block
  if (Math.min(w, d) < 1 || Math.max(w, d) > 40 || y1 < 2) return () => {};
  const box = [x - w / 2, y0, z - d / 2, x + w / 2, y1, z + d / 2];
  boxes.add(box);
  return () => boxes.delete(box);
}

/** Does something registered stand on the line between two points? */
export function isHidden(from, to) {
  const o = [from.x, from.y, from.z], v = [to.x - from.x, to.y - from.y, to.z - from.z];
  for (const box of boxes) {
    let near = 0, far = 1;
    for (let i = 0; i < 3 && near <= far; i++) {
      const a = (box[i] - o[i]) / v[i], b = (box[i + 3] - o[i]) / v[i];
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
    }
    if (near <= far) return true;
  }
  return false;
}
