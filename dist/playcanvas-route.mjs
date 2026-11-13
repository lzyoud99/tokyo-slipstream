export const chunkSize = 64;
export const laneWidth = 3.55;
export const laneCenters = [-1.5, -.5, .5, 1.5].map(n => n * laneWidth);
export const roadEdge = 8.2;
export const startDistance = 0;

export const modulo = (n, period) => ((n % period) + period) % period;

function center(z) {
  // A long starting straight flows into gentle and tight bends without a loop.
  const envelope = Math.min(1, Math.max(0, (Math.abs(z) - 54) / 110));
  return envelope * envelope * (3 - 2 * envelope) *
    (34 * Math.sin(z / 116) + 23 * Math.sin(z / 66 + .4) + 21 * Math.sin(z / 232));
}

export function roadPose(distance, lateral = 0) {
  const x = center(distance);
  const heading = Math.atan2(center(distance + .25) - center(distance - .25), .5);
  return { x: x - Math.cos(heading) * lateral, z: distance + Math.sin(heading) * lateral, heading };
}

export function nearestRoad(x, z) {
  let distance = z;
  for (let i = 0; i < 5; i++) {
    const pose = roadPose(distance);
    const sin = Math.sin(pose.heading), cos = Math.cos(pose.heading);
    const step = (x - pose.x) * sin + (z - pose.z) * cos;
    distance += Math.max(-18, Math.min(18, step * cos));
    if (Math.abs(step) < .005) break;
  }
  const pose = roadPose(distance);
  return {
    distance,
    lateral: (pose.x - x) * Math.cos(pose.heading) + (z - pose.z) * Math.sin(pose.heading)
  };
}
