import { AutoMovieEngineKinematics } from "@automovie/engine";
import type {
  AutoMovieHumanDigit,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
} from "@automovie/interface";

import { pressing } from "./pressing";
import type { IChordAudit } from "./IChordAudit";
import { surfaceOf } from "./surfaceOf";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Presses several fingertips of one hand down at once, each on its own key or
 * string, and lets them back up together: a chord on a keyboard, two strings
 * stopped on a fretboard.
 */
export function handChord<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanHand.IChord<Instant>,
): ReturnType<typeof pressing<Instant>> {
  if (props.keys.length === 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "keys",
      value: 0,
      reason: "a chord presses at least one key",
      fix: "name at least one key",
    }, context.offset);
  const filmTime: number = context.offset + props.phases.time(props.time);
  const digits: IChordAudit["digits"] = props.keys.map((key: IAutoMovieMotionHumanHand.IChordKey) => ({
    digit: `${props.side}${surfaceOf(key.digit).digit}` as AutoMovieHumanDigit,
    surface: key.digit,
  }));
  const used: Map<AutoMovieHumanDigit, number> = new Map();
  for (const [index, { digit, surface }] of digits.entries()) {
    if (used.has(digit))
      return refuseHumanMotion({
        kind: "parameter",
        axis: `keys[${index}].digit`,
        value: surface,
        reason: `an earlier key of the chord uses ${digit} too`,
        fix: "give each key its own digit",
      }, filmTime);
    if (!AutoMovieEngineKinematics.humanoidDigitBones(digit).every(
      (bone: AutoMovieHumanoidBone): boolean => context.body.topology.reachableBones.includes(bone),
    ))
      return refuseHumanMotion({
        kind: "parameter", axis: `keys[${index}].digit`, value: surface,
        reason: `the rig does not have a complete ${digit}`,
        fix: "use a digit the rig has",
      }, filmTime);
    used.set(digit, index);
  }
  return pressing(
    context,
    props,
    props.keys,
    "keys",
    undefined,
    "AutoMovieMotionHumanHand.chord",
    {
      digits,
      axis: (digit: AutoMovieHumanDigit): string => `keys[${used.get(digit)!}].target`,
    },
  );
}
