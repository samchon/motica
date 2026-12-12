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
import { HUMAN_VARIATION_STROKES as STROKES } from "./HUMAN_VARIATION_STROKES";
import type { IHumanSubmovementSpan } from "./IHumanSubmovementSpan";
import type { IHumanVariationFitts as IFitts } from "./IHumanVariationFitts";
import { humanSubmovement } from "./humanSubmovement";
import { positiveHumanVariationFinding } from "./positiveHumanVariationFinding";
import { prepareHumanVariationInstance as prepareInstance } from "./prepareHumanVariationInstance";
import { prepareHumanVariationLaw as prepareLaw } from "./prepareHumanVariationLaw";
import { readHumanVariationMechanisms as mechanisms } from "./readHumanVariationMechanisms";
import { readHumanVariationRange as read } from "./readHumanVariationRange";
import { nonnegativeHumanVariationFinding } from "./nonnegativeHumanVariationFinding";

/** Partition an admitted movement into timed correction strokes. */
export function varyHumanSubmovements(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanVariation.ISubmovements,
): IAutoMovieResult<IAutoMovieMotionHumanVariation.IMovement, IAutoMovieMotionError, null> {
  const finding: IHumanMotionAbortProps | null =
    nonnegativeHumanVariationFinding("distance", props.distance, "m") ??
    nonnegativeHumanVariationFinding("target", props.target, "m") ??
    positiveHumanVariationFinding("duration", props.duration);
  if (finding !== null)
    return refuseHumanMotion({ ...finding, performer: context.subject }, context.offset);
  const skill: IAutoMovieMotionHumanSkill = props.skill ?? context.skill;
  const own: IAutoMovieMotionHumanVariation.IMechanisms | undefined =
    mechanisms(context, props.discipline);
  const impulse: IAutoMovieMotionHumanVariation.IRange =
    own?.submovements ?? MECHANISMS.submovements;
  const k: number = read(skill, impulse);
  const undershoot: IAutoMovieMotionHumanVariation.IRange =
    own?.undershoot ?? MECHANISMS.undershoot;
  const under: number = read(skill, undershoot);
  const fitts: IFitts = prepareLaw(own, skill);
  const uses: IAutoMovieMotionHumanVariation.IUse[] = [
    { key: impulse.key, value: k, source: impulse.source },
    { key: undershoot.key, value: under, source: undershoot.source },
    ...fitts.uses,
  ];
  if (props.distance === 0)
    return { success: true, value: humanSubmovement([{ amplitude: 0, duration: props.duration }], uses) };
  // Each submovement aims at the error left, short by the undershoot and
  // scattered by impulse variability, in the performer's own aimed time for
  // that error, the primary as every correction (Meyer et al. 1988). Timed
  // by the whole duration while its corrections took their own times, a
  // primary was left the smaller share the shorter the duration: a held
  // mug's 178 mm carry over 0.265 s got 59% of it.
  const durationOf: (distance: number) => number = fitts.prepareDuration(
    props.target,
  );
  const drawn: (index: number) => number = prepareInstance(
    context,
    `${props.key}/stroke`,
  );
  const goal: number = props.target / 2;
  const kept: number = 1 - under;
  const strokes: IHumanSubmovementSpan[] = [];
  let left: number = props.distance;
  for (let i: number = 0; i < STROKES; ++i) {
    const duration: number = durationOf(Math.abs(left));
    if (i === STROKES - 1 || Math.abs(left) <= goal) {
      strokes.push({ amplitude: left, duration });
      break;
    }
    const sigma: number = (k * Math.abs(left)) / duration;
    const covered: number = left * kept + sigma * drawn(i);
    strokes.push({ amplitude: covered, duration });
    left -= covered;
    if (Math.abs(left) <= goal) break;
  }
  // A primary that already lands within the goal is the whole movement; a
  // correction otherwise closes the residual on the goal.
  const last: IHumanSubmovementSpan = strokes.at(-1)!;
  const residual: number =
    props.distance -
    strokes.reduce((sum: number, s: IHumanSubmovementSpan): number => sum + s.amplitude, 0);
  last.amplitude += residual;
  const value: IAutoMovieMotionHumanVariation.IMovement = humanSubmovement(
    strokes.map(
      (s: IHumanSubmovementSpan): IHumanSubmovementSpan => ({
        amplitude: s.amplitude / props.distance,
        duration: s.duration,
      }),
    ),
    uses,
  );
  return { success: true, value };
}
