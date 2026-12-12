import { AutoMovieEngineSolidVector } from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanToothPlacement,
} from "@automovie/interface";

import { HUMAN_MOUTH_PRIOR_CROWN } from "../mouth-prior/HUMAN_MOUTH_PRIOR_CROWN";
import type { IHumanMouthCrownLaw } from "../mouth-prior/IHumanMouthCrownLaw";
import type { IHumanToothCrownSections } from "./IHumanToothCrownSections";

/**
 * A crown's frame and held sections: the kind's crown law
 * (`HUMAN_MOUTH_PRIOR_CROWN`) on the tooth's Wheeler width and depth, the
 * chart's `u` mesiodistal and `v` labial. The neck's section is Wheeler's
 * cervical width and the crown's depth, centred on the axis.
 *
 * @param tooth The tooth's placement.
 * @returns The frame and the held sections, the neck's first.
 */
export function humanToothCrownSections(
  tooth: IAutoMovieHumanToothPlacement,
): IHumanToothCrownSections {
  const law: IHumanMouthCrownLaw = HUMAN_MOUTH_PRIOR_CROWN[tooth.crown.kind];
  const axis: AutoMovieVector3Tuple = [...tooth.axis] as AutoMovieVector3Tuple;
  const v: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
    AutoMovieEngineSolidVector.sub(
      tooth.out,
      AutoMovieEngineSolidVector.scale(
        axis,
        AutoMovieEngineSolidVector.dot(tooth.out, axis),
      ),
    ),
  );
  if (v === null) throw new Error("tooth's labial direction lies along its axis");
  const { width, depth, height, neck } = tooth.crown;
  return {
    axis,
    u: AutoMovieEngineSolidVector.cross(axis, v),
    v,
    shoulder: law.shoulder,
    held: [
      [0, neck / 2, depth / 2, depth / 2],
      ...law.shares.map((share: number, i: number): [number, number, number, number] => [
        share * height,
        (law.width[i]! * width) / 2,
        law.labial[i]! * depth,
        law.lingual[i]! * depth,
      ]),
    ],
  };
}
