import type { IAutoMovieModelPart, IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";

/** Keep a nostril's published sphere at its rest size while its display flares. */
export function prepareQuadrupedFootingPartFrame(
  part: IAutoMovieModelPart,
  display: AutoMovieArchetypeQuadruped.IBreathingDisplay | undefined,
): (transform: IAutoMovieTransform) => IAutoMovieTransform {
  return display?.nostrils.includes(part.id) === true &&
    part.geometry.type === "primitive" &&
    part.geometry.shape.type === "sphere"
    ? (transform: IAutoMovieTransform): IAutoMovieTransform => ({
        ...transform,
        scale: AutoMovieArchetypeFrame.UNIT,
      })
    : (transform: IAutoMovieTransform): IAutoMovieTransform => transform;
}
