/* v110.82: the shape of the endless I-95 and its exits (pure JS). The page draws its walls, road and barricades from
 * these numbers and the car collides with the same ones. x is measured from the middle of the road (the exit is on the
 * -x side); `into` is metres past the start of the exit lane. */
export const HIGHWAY = { lane: 3.6, edge: 7.6, shoulder: 10.1, period: 1500, exitAt: 1100, exitLength: 210, taper: 60, exitLane: 3.6, dividerFrom: 40, wall: .5 };
const H = HIGHWAY;
/* the inside face of the exit-side wall (a positive distance from the middle) */
export function exitEdge(into) { return into <= -H.taper || into >= H.exitLength ? H.shoulder : H.shoulder + H.exitLane * Math.min(1, (into + H.taper) / H.taper); }
/* solid boxes on the exit side: [x0, x1, into0, into1, height] */
export const DIVIDER = [-H.edge - .7, -H.edge - .2, H.dividerFrom, H.exitLength, .85];
export const END_WALL = [-H.shoulder - H.exitLane - H.wall, -H.edge - .2, H.exitLength - 2.25, H.exitLength, .9];
/* across a closed exit, from the outer wall to the start of the divider */
export const CLOSED_EXIT = [-H.shoulder - H.exitLane, -H.edge - .2, H.dividerFrom, H.dividerFrom + .5, 1.1];
const inBox = (b, x, into) => x >= b[0] && x <= b[1] && into >= b[2] && into <= b[3];
/* 'wall', 'road' or 'shoulder' at a point */
export function highwayCode(x, into, open) {
  if (x > H.shoulder || x < -exitEdge(into)) return 'wall';
  if (inBox(DIVIDER, x, into) || inBox(END_WALL, x, into) || (!open && inBox(CLOSED_EXIT, x, into))) return 'wall';
  return Math.abs(x) < H.edge ? 'road' : 'shoulder';
}
/* where the road's outline changes between z0 and z1 (metres along one repeat): the drawing is cut there */
export function exitCuts(z0, z1) { return [z0, ...[H.exitAt - H.taper, H.exitAt, H.exitAt + H.exitLength].filter(z => z > z0 && z < z1), z1]; }
