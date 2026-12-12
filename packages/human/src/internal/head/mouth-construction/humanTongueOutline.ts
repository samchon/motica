import type { IHumanMouthTongueOutline } from "../mouth-prior/IHumanMouthTongueOutline";

/**
 * Prepare the height of the tongue's dorsum at the midline along its length.
 *
 * The outline extends Birkholz 2013, Figure 7, to an elliptical body
 * (docs/sources/birkholz-2013-vocal-tract.md). Its back arc leads into a
 * quadratic Bézier blade whose two control edges are tangent to the body
 * and the tip circle. The circle ends at its foremost point.
 * The blade leaves the ellipse and meets the circle along their tangents, so
 * the dorsum turns smoothly through both joins. In shares of the length
 * along and of the height up, the tip circle's radius `r` of the length is
 * `r` along and `r * aspect` up.
 *
 * @param outline The dorsum's ellipse, blade and tip circle.
 * @param tip The tip point's height, a share of the height.
 * @param aspect The tongue's length over its height.
 * @returns The reader of the dorsum's height share at a length share, from
 *   the ellipse's back to the tip.
 */
export function humanTongueOutline(
  outline: IHumanMouthTongueOutline,
  tip: number,
  aspect: number,
): (along: number) => number {
  const [cx, cy, ax, ay]: readonly [number, number, number, number] =
    outline.body;
  const [bx, by]: readonly [number, number] = outline.blade;
  const tx: number = 1 - outline.tip;
  const rx: number = outline.tip;
  const ry: number = outline.tip * aspect;
  if (!(ax > 0 && ay > 0 && rx > 0 && aspect > 0))
    throw new Error("tongue outline requires positive radii");

  // The tangent from the blade's control point touches an ellipse where the
  // point's direction from the centre, on the unit circle the ellipse maps
  // to, turns by the arc cosine of its inverse distance: ahead of the
  // direction on the body, where the dorsum leaves it, and behind it on the
  // tip, where the dorsum comes down onto it.
  function touch(
    x: number,
    y: number,
    a: number,
    b: number,
    sign: 1 | -1,
  ): number {
    const u: number = (bx - x) / a;
    const v: number = (by - y) / b;
    const d: number = Math.hypot(u, v);
    if (!(d > 1))
      throw new Error("tongue outline requires the blade outside its circles");
    return Math.atan2(v, u) + sign * Math.acos(1 / d);
  }
  const leave: number = touch(cx, cy, ax, ay, 1);
  const land: number = touch(tx, tip, rx, ry, -1);
  const ex: number = cx + ax * Math.cos(leave);
  const ey: number = cy + ay * Math.sin(leave);
  const qx: number = tx + rx * Math.cos(land);
  const qy: number = tip + ry * Math.sin(land);
  if (!(leave > 0 && leave < Math.PI && land > 0 && land < Math.PI))
    throw new Error("tongue outline requires the blade above both circles");
  if (!(ex < bx && bx < qx))
    throw new Error("tongue outline requires a blade that runs forward");

  // The blade's place along is `ex + 2 t (bx - ex) + t^2 (ex - 2 bx + qx)`,
  // monotone between the joins; its root is taken in the form that holds as
  // the quadratic term vanishes.
  const slope: number = 2 * (bx - ex);
  const bend: number = ex - 2 * bx + qx;
  return (along: number): number => {
    if (!(along >= cx - ax && along <= 1))
      throw new Error("tongue outline is read from its body's back to its tip");
    if (along <= ex) {
      const s: number = (along - cx) / ax;
      return cy + ay * Math.sqrt(Math.max(0, 1 - s * s));
    }
    if (along >= qx) {
      const s: number = (along - tx) / rx;
      return tip + ry * Math.sqrt(Math.max(0, 1 - s * s));
    }
    const t: number =
      (2 * (along - ex)) /
      (slope + Math.sqrt(slope * slope + 4 * bend * (along - ex)));
    return (1 - t) * (1 - t) * ey + 2 * t * (1 - t) * by + t * t * qy;
  };
}
