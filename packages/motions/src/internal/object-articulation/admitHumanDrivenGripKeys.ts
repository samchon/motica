import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionContactFreedom,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanContactFreedomPoint } from "../contact-freedom/prepareHumanContactFreedomPoint";
import { prepareHumanContactFreedomHeld } from "../contact-freedom/prepareHumanContactFreedomHeld";
import { requireResolvedContactFreedom } from "../contact-freedom/requireResolvedContactFreedom";
import { prepareLayPreparedLimb } from "../prepared-track-sampling/prepareLayPreparedLimb";
import { ZERO } from "../reference-frames/ZERO";
import { prepareHumanPostureLinkFrame } from "../reference-frames/prepareHumanPostureLinkFrame";
import type { IGripKey } from "./admit-human-driven-grip-keys/IGripKey";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

interface IDrivenGripKeys {
  body: IAutoMovieMotionHumanBody;
  track: IAutoMovieMotionHumanPreparedLimb;
  hand: "leftHand" | "rightHand";
  keys: readonly IGripKey[];
  freedoms?: readonly (IAutoMovieMotionContactFreedom | undefined)[];
  /** The contact point in the prop frame. */
  point: IAutoMovieVector3;
  /** The contact point in the wrist frame. */
  contact: IAutoMovieVector3;
  /** The wrist attitude in the prop frame. */
  rotation: IAutoMovieQuaternion;
}

/** Return every independent point and rotation finding at the displayed keys. */
export function verifyHumanDrivenGripKeys(
  props: IDrivenGripKeys,
  offset?: number,
): IAutoMovieResult<true, IAutoMovieMotionError, null> {
  const { body, track, hand, keys, point, contact, rotation }: IDrivenGripKeys = props;
  const lay: ReturnType<typeof prepareLayPreparedLimb> = prepareLayPreparedLimb(
    body,
    { ...track, source: 0 },
  );
  const wrist: ReturnType<typeof prepareHumanPostureLinkFrame> =
    prepareHumanPostureLinkFrame(body, hand);
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  for (const [index, { time, frame, posture }] of keys.entries()) {
    const input: IAutoMovieMotionFrameSample = {
      transform: frame,
      velocity: ZERO,
      acceleration: ZERO,
      angularVelocity: ZERO,
    };
    const displayed: IAutoMovieRigidTransform = wrist(
      lay(time, [input], posture),
    );
    const shown: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(
      displayed,
    )(contact);
    const nominal: IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.preparePoint(frame)(point);
    const asked: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      frame.rotation,
      rotation,
    );
    const freedom: IAutoMovieMotionContactFreedom | undefined = props.freedoms?.[index];
    const admitted: ReturnType<typeof requireResolvedContactFreedom> = requireResolvedContactFreedom(freedom);
    if (admitted.warnings !== undefined) warnings.push(...admitted.warnings);
    if (!admitted.success) {
      for (const error of admitted.errors)
        errors.push(toHumanMotionError({
          ...error, axis: `keys[${index}].${error.axis}`, source: error,
        }, offset === undefined ? undefined : offset + time, shown));
      continue;
    }
    const target: IAutoMovieVector3 = freedom === undefined ? nominal :
      prepareHumanContactFreedomPoint(nominal, asked, freedom)(
        shown, displayed.rotation,
      );
    const gap: number = AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(shown, target),
    );
    if (gap > AutoMovieEngineFilmTolerance.SITE)
      errors.push(toHumanMotionError({
        kind: "reach",
        axis: `keys[${index}].contact`,
        value: gap,
        feasible: {
          kind: "range",
          unit: "m",
          minimum: 0,
          maximum: AutoMovieEngineFilmTolerance.SITE,
        },
        reason: `the displayed grip misses its site by ${(gap * 1000).toFixed(1)} mm at ${time} s`,
        fix: "move the base or the path so the fitted wrist can meet the site",
      }, offset === undefined ? undefined : offset + time, shown));
    const expected: IAutoMovieQuaternion = freedom === undefined
      ? asked
      : prepareHumanContactFreedomHeld(freedom)(
          asked,
          displayed.rotation,
        );
    const degrees: number =
      (AutoMovieEngineQuaternion.angle(displayed.rotation, expected) * 180) /
      Math.PI;
    if (degrees > AutoMovieEngineFilmTolerance.SITE_ATTITUDE)
      errors.push(toHumanMotionError({
        kind: "reach",
        axis: `keys[${index}].rotation`,
        value: degrees,
        feasible: {
          kind: "range",
          unit: "degrees",
          minimum: 0,
          maximum: AutoMovieEngineFilmTolerance.SITE_ATTITUDE,
        },
        reason: `the fitted wrist turns ${degrees.toFixed(1)} degrees away from its grip at ${time} s`,
        fix: "turn the base, the prop key, or the grip site within the wrist's range",
      }, offset === undefined ? undefined : offset + time, shown));
  }
  const notes: Pick<ReturnType<typeof verifyHumanDrivenGripKeys>, "warnings"> = warnings.length === 0 ? {} : { warnings };
  return errors.length === 0
    ? { success: true, value: true, ...notes }
    : { success: false, value: null, errors, ...notes };
}
