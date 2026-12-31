// Painted portraits: busts cut off flat at the bottom and the left, so those edges need a frame or the screen edge.
const FACES = { Alex: 'alex', Murat: 'murat', Gary: 'gary', Linda: 'linda', Kevin: 'kevin', 'Ms. Rex': 'msrex', Doug: 'doug' };
// doug.webp is a drawn stand-in until the painted portrait replaces it (512 x 512, transparent).
export const face = (name) => (FACES[name] ? `/assets/ui/faces/${FACES[name]}.webp` : null);
export const JOB = { gary: 'Parking Officer', linda: 'Air Inspection', kevin: 'Acting Chair of Himself', msrex: 'Chair of the Council', doug: 'General Contractor' };
