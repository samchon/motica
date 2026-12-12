import type {
  IAutoMovieHumanOralAnatomy,
  IAutoMovieHumanToothPlacement,
} from "@automovie/interface";

import { HUMAN_MOUTH_PRIOR_MUCOSA } from "../head/mouth-prior/HUMAN_MOUTH_PRIOR_MUCOSA";
import { humanMouthContactAt } from "../head/mouth/humanMouthContactAt";
import { humanMouthVestibuleWall } from "../head/mouth/humanMouthVestibuleWall";

/**
 * Prepare where a point of the mouth's lining is bound (generalization.md,
 * Mouth).
 *
 * The occlusal plane is the contact line carried back from the vestibule's
 * front wall along the cant; above it the lining lies on the maxilla, below it
 * on the mandible. The mucosa the bone carries is bound to it: past the fornix
 * on the point's side of the plane, the upper fornix's height over the contact
 * line or the lower fornix's depth under it at the midline, and inside the
 * arch on that side behind its lingual faces, or over the attached gum.
 * Gray's mouth grounds both: the vestibule's lining is reflected from
 * the lips and cheeks to the gum over each alveolar arch, the gums are "closely
 * connected to the periosteum of the alveolar processes", and the hard
 * palate's periosteum and mucous membrane "are intimately adherent". Bound
 * lining is all the jaw's below the plane and none of it above. The lining of
 * the vestibule, between the lips and cheeks and the arches' outer faces, and
 * the cheeks' behind the last molars, is free: the skin's preparation fills it
 * harmonically from its bounds and the lips' rims (`fillHumanMouthLining`).
 *
 * Each arch's lingual line runs through its teeth's lingual faces at their
 * cervical lines, the crown's neck half its labiolingual depth inside the arch
 * (`IAutoMovieHumanToothPlacement.out`), from the midline back to the last
 * molar; the teeth's own placements give its depths.
 *
 * Reference: H. Gray, Anatomy of the Human Body, 20th ed., Lea & Febiger, 1918,
 * section XI.2a "The Mouth" (public domain; `docs/sources/gray-1918.md`).
 *
 * @param mouth The mouth, millimetres.
 * @returns For a point in millimetres, the jaw's share of the bone on its
 *   side of the plane, and whether the point is bound to it.
 */
export function prepareHumanMouthLiningBinding(
  mouth: IAutoMovieHumanOralAnatomy,
): (point: readonly [number, number, number]) => {
  share: 0 | 1;
  bound: boolean;
} {
  const upper: Float64Array = lingualLine(mouth.teeth, "upper");
  const lower: Float64Array = lingualLine(mouth.teeth, "lower");
  const fornixUp: number =
    mouth.vestibule.y + mouth.vestibule.up - mouth.contact[0]!;
  const fornixDown: number =
    mouth.contact[0]! - (mouth.vestibule.y - mouth.vestibule.down);
  // The gum spans each neck along the dental arch. The global fornix
  // height is reached only at the incisors. A molar's own cervical line
  // sets the local limit. Across the arch the lining stands a mucosa
  // outside the gum, which itself adds half a mucosa on either side of
  // the neck (humanGingiva). Both edges of the palatal span must follow
  // the same bone, including its buccal edge over the attached gum.
  const cover: number = HUMAN_MOUTH_PRIOR_MUCOSA / 2;
  const clearance: number = cover + HUMAN_MOUTH_PRIOR_MUCOSA;
  const teeth: IAutoMovieHumanToothPlacement[] = mouth.teeth.filter(
    (t: IAutoMovieHumanToothPlacement): boolean => t.neck[2] > 0,
  );
  function attached(x: number, y: number, z: number, upperJaw: boolean): boolean {
    for (const t of teeth) {
      if ((t.jaw === "upper") !== upperJaw) continue;
      const dx: number = x - t.neck[0];
      const dz: number = z - t.neck[2];
      if (Math.abs(dx * t.along[0] + dz * t.along[2]) > t.crown.width / 2 + HUMAN_MOUTH_PRIOR_MUCOSA) continue;
      if (Math.abs(dx * t.out[0] + dz * t.out[2]) > t.crown.depth / 2 + clearance) continue;
      if (upperJaw ? y >= t.neck[1] : y <= t.neck[1]) return true;
    }
    return false;
  }
  return (point: readonly [number, number, number]) => {
    const z: number = Math.abs(point[2]);
    const plane: number =
      humanMouthContactAt(mouth, z) +
      mouth.cant * Math.max(0, humanMouthVestibuleWall(mouth, z) - point[0]);
    const rise: number = point[1] - plane;
    return rise >= 0
      ? { share: 0, bound: rise >= fornixUp || inside(upper, point[0], z) || attached(point[0], point[1], z, true) }
      : { share: 1, bound: -rise >= fornixDown || inside(lower, point[0], z) || attached(point[0], point[1], z, false) };
  };
}

/**
 * An arch's lingual line, `[x, z]` pairs from the midline back on the right,
 * its first on the midline at the central incisors' lingual faces' depth.
 */
function lingualLine(
  teeth: readonly IAutoMovieHumanToothPlacement[],
  jaw: "upper" | "lower",
): Float64Array {
  const faces: number[][] = teeth
    .filter(
      (t: IAutoMovieHumanToothPlacement): boolean =>
        t.jaw === jaw && t.neck[2] > 0,
    )
    .map((t: IAutoMovieHumanToothPlacement): number[] => [
      t.neck[0] - (t.out[0] * t.crown.depth) / 2,
      t.neck[2] - (t.out[2] * t.crown.depth) / 2,
    ]);
  if (faces.length === 0) return new Float64Array(0);
  return Float64Array.from([faces[0]![0]!, 0, ...faces.flat()]);
}

/**
 * Whether a point at depth `x` and lateral distance `z` lies inside an arch:
 * behind its front, ahead of its last tooth and nearer the midline than its
 * lingual line at that depth.
 */
function inside(line: Float64Array, x: number, z: number): boolean {
  const count: number = line.length / 2;
  if (count < 2 || x > line[0]! || x < line[2 * count - 2]!) return false;
  for (let k: number = 1; k < count; ++k) {
    const x0: number = line[2 * k - 2]!;
    const x1: number = line[2 * k]!;
    if (x < x1) continue;
    const t: number = x0 - x1 > 1e-9 ? (x0 - x) / (x0 - x1) : 1;
    return z < line[2 * k - 1]! + t * (line[2 * k + 1]! - line[2 * k - 1]!);
  }
  return false;
}
