import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanSkill,
  IAutoMovieMotionHumanVariation,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { HUMAN_VARIATION_FREE as FREE } from "./HUMAN_VARIATION_FREE";
import type { IHumanVariationFitts as IFitts } from "./IHumanVariationFitts";
import { prepareHumanVariationLaw as prepareLaw } from "./prepareHumanVariationLaw";
import { readHumanVariationMechanisms as mechanisms } from "./readHumanVariationMechanisms";
import { nonnegativeHumanVariationFinding } from "./nonnegativeHumanVariationFinding";

/** Read the movement time implied by distance and accuracy. */
export function varyHumanTransport(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanVariation.IAccuracy,
): IAutoMovieResult<IAutoMovieMotionHumanVariation.IAccurate, IAutoMovieMotionError, null> {
  const finding: IHumanMotionAbortProps | null = nonnegativeHumanVariationFinding("distance", props.distance, "m");
  if (finding !== null)
    return refuseHumanMotion({ ...finding, performer: context.subject }, context.offset);
  const skill: IAutoMovieMotionHumanSkill = props.skill ?? context.skill;
  const fitts: IFitts = prepareLaw(
    mechanisms(context, props.discipline),
    skill,
  );
  return { success: true, value: {
    duration: fitts.prepareDuration(FREE)(props.distance),
    scatter: 0,
    uses: fitts.uses,
  } };
}
