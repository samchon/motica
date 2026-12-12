import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanSkill,
  IAutoMovieMotionHumanVariation,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { HUMAN_VARIATION_MECHANISMS as MECHANISMS } from "./HUMAN_VARIATION_MECHANISMS";
import type { IHumanVariationFitts as IFitts } from "./IHumanVariationFitts";
import { prepareHumanVariationLaw as prepareLaw } from "./prepareHumanVariationLaw";
import { readHumanVariationMechanisms as mechanisms } from "./readHumanVariationMechanisms";
import { readHumanVariationRange as read } from "./readHumanVariationRange";
import { nonnegativeHumanVariationFinding } from "./nonnegativeHumanVariationFinding";

/** Read the admitted error bound for a movement. */
export function varyHumanAccuracy(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanVariation.IAccuracy,
): IAutoMovieResult<IAutoMovieMotionHumanVariation.IAccurate, IAutoMovieMotionError, null> {
  const finding: IHumanMotionAbortProps | null =
    nonnegativeHumanVariationFinding("distance", props.distance, "m") ??
    nonnegativeHumanVariationFinding("target", props.target, "m");
  if (finding !== null)
    return refuseHumanMotion({ ...finding, performer: context.subject }, context.offset);
  const skill: IAutoMovieMotionHumanSkill = props.skill ?? context.skill;
  const own: IAutoMovieMotionHumanVariation.IMechanisms | undefined =
    mechanisms(context, props.discipline);
  const impulse: IAutoMovieMotionHumanVariation.IRange =
    own?.submovements ?? MECHANISMS.submovements;
  const k: number = read(skill, impulse);
  const fitts: IFitts = prepareLaw(own, skill);
  const duration: number = fitts.prepareDuration(props.target)(props.distance);
  const value: IAutoMovieMotionHumanVariation.IAccurate = {
    duration,
    scatter: (k * props.distance) / duration,
    uses: [
      { key: impulse.key, value: k, source: impulse.source },
      ...fitts.uses,
    ],
  };
  return { success: true, value };
}
