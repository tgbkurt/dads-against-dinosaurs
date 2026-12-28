// Portraits rendered from the game's own models.
const FACES = { Alex: 'alex', Murat: 'murat', Gary: 'gary', Linda: 'linda', Kevin: 'kevin', 'Ms. Rex': 'msrex' };
export const face = (name) => (FACES[name] ? `/assets/ui/faces/${FACES[name]}.webp` : null);
export const JOB = { gary: 'Parking Officer', linda: 'Air Inspection', kevin: 'Seconds the motion', msrex: 'Chair of the Council' };
