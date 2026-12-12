import { AutoMovieEngineSolidVector } from "@automovie/engine";
import type {
  IAutoMovieHumanMouthArch,
  IAutoMovieHumanMouthPrior,
  IAutoMovieHumanToothPlacement,
} from "@automovie/interface";

import { HUMAN_MOUTH_PRIOR_CROWN } from "../mouth-prior/HUMAN_MOUTH_PRIOR_CROWN";
import { HUMAN_MOUTH_PRIOR_OVERBITE } from "../mouth-prior/HUMAN_MOUTH_PRIOR_OVERBITE";
import type { IHumanMouthArchStep } from "./IHumanMouthArchStep";
import { humanMouthArchBeta } from "./humanMouthArchBeta";
import { humanMouthArchWalk } from "./humanMouthArchWalk";

/**
 * Teeth of one jaw, both sides, on the upper arch inset by an offset.
 *
 * @param crowns The jaw's quadrant crowns from the central incisor back.
 * @param upper The upper arch.
 * @param inset Inward offset of this jaw's cusp line from the upper's, mm
 *   (the overjet for the lower).
 * @param start Forward place of the upper central incisors' cusp line, mm.
 * @param edge The upper incisal edge `[x, y]`, mm.
 * @param cant Slope of the occlusal plane, rise per millimetre backward.
 * @param jaw Which jaw.
 * @returns The jaw's teeth, the +Z (anatomical right) side first.
 */
export function humanMouthArchPlace(
  crowns: readonly IAutoMovieHumanMouthPrior.ITooth[],
  upper: IAutoMovieHumanMouthArch.IArch,
  inset: number,
  start: number,
  edge: IAutoMovieHumanMouthArch.PlaceEdge,
  cant: number,
  jaw: "upper" | "lower",
): IAutoMovieHumanToothPlacement[] {
  const out: IAutoMovieHumanToothPlacement[] = [];
  const front: number = humanMouthArchBeta(upper, 0);
  for (const side of [1, -1] as const) {
    let length: number = 0;
    crowns.forEach((crown: IAutoMovieHumanMouthPrior.ITooth): void => {
      // The lower cusp line is the upper's moved inward by the overjet, and
      // its teeth stand side by side along it from the midline. A crown's
      // centre lies a quarter of its depth inside the cusp line.
      const centre: IHumanMouthArchStep = humanMouthArchWalk(upper, length + crown.width / 2, inset);
      length += crown.width;
      const inside: number = crown.depth / 4;
      const lateral: number = centre.lateral - centre.out[0] * inside;
      const depth: number = centre.depth - centre.out[1] * inside;
      const x: number = start - (front - depth);

      // Upper tips sit on the occlusal plane through the incisal edge; lower
      // incisors overlap them by the overbite, fading to cusps meeting at
      // the premolars and molars.
      const overlap: number =
        crown.kind === "incisor" ? 1 : crown.kind === "canine" ? 0.5 : 0;
      const tip: number =
        edge[1] +
        cant * (edge[0] - x) +
        (jaw === "lower" ? HUMAN_MOUTH_PRIOR_OVERBITE * overlap : 0);
      // The crown leans labially toward its edge by its kind's inclination,
      // turning about the edge, which the occlusion places.
      const outward: [number, number, number] = unit([
        centre.out[1],
        0,
        side * centre.out[0],
      ]);
      const lean: number = HUMAN_MOUTH_PRIOR_CROWN[crown.kind].lean;
      const axis: [number, number, number] = unit([
        outward[0] * lean,
        jaw === "upper" ? -1 : 1,
        outward[2] * lean,
      ]);
      out.push({
        name: `${jaw}.${side > 0 ? "right" : "left"}.${crown.name}`,
        crown,
        jaw,
        neck: [
          x - axis[0] * crown.height,
          tip - axis[1] * crown.height,
          side * lateral - axis[2] * crown.height,
        ],
        axis,
        along: unit([centre.along[1], 0, side * centre.along[0]]),
        out: outward,
      });
    });
  }
  return out;
}

/**
 * A vector scaled to unit length; the zero vector stays zero.
 */
function unit(v: [number, number, number]): [number, number, number] {
  // A zero vector stays zero.
  return AutoMovieEngineSolidVector.unit(v) ?? [0, 0, 0];
}
