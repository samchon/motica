import type { AutoMovieEnginePlanarSupport } from "../../kinematics/AutoMovieEnginePlanarSupport";

/** Critical endpoints of the two overlaid link silhouettes in a full fold. */
export function readFoldedPlanarSupportAngles(
  joints: AutoMovieEnginePlanarSupport.IProps["joints"],
  links: AutoMovieEnginePlanarSupport.IProps["links"],
  third: number,
  turn: number,
  roundoff: number,
): number[] {
  const tau: number = 2 * Math.PI;
  const first: AutoMovieEnginePlanarSupport.IBounds = joints.first;
  const middle: AutoMovieEnginePlanarSupport.IBounds = joints.third;
  const low: number = third - turn - middle.maximum;
  const high: number = third - turn - middle.minimum;
  const angles: number[] = [];
  const proximal: readonly AutoMovieEnginePlanarSupport.ILink[] = [links.first, links.second];
  const cylinder: number = Math.max(0, ...proximal.filter((link) => link.type === "cylinder").map((link) => link.radius));
  const capsule: number = Math.max(0, ...proximal.filter((link) => link.type === "capsule").map((link) => link.radius));

  // At a full fold the two centerlines coincide. On each quadrant the lower
  // surface is a concave cosine/sine sum until the dominant shell changes.
  const critical: number[] = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
  if (capsule > 0 && capsule < cylinder) {
    const cross: number = Math.asin(capsule / cylinder);
    critical.push(cross, Math.PI - cross, Math.PI + cross, tau - cross);
  }
  const firstRevolution: number = Math.ceil((first.minimum - high - roundoff) / tau);
  const lastRevolution: number = Math.floor((first.maximum - low + roundoff) / tau);
  // The intersection of two one-turn intervals can meet at most three lifts.
  for (let i: number = 0; i < 3 && firstRevolution + i <= lastRevolution; ++i) {
    const revolution: number = firstRevolution + i;
    const minimum: number = Math.max(first.minimum, low + revolution * tau);
    const maximum: number = Math.min(first.maximum, high + revolution * tau);
    if (minimum > maximum + roundoff) continue;
    angles.push(minimum, maximum);
    for (const angle of critical) {
      const lifted: number = angle + tau * Math.ceil((minimum - angle) / tau);
      if (lifted < maximum) angles.push(lifted);
    }
  }
  return angles;
}
