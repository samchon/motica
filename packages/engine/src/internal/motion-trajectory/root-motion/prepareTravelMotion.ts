import type {
  IAutoMovieKeyframe,
  IAutoMovieMotion,
  IAutoMovieMotionTrajectory,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineQuaternion } from "../../../math/AutoMovieEngineQuaternion";
import { readMotionTrajectoryError } from "../../motion-path/timing/readMotionTrajectoryError";
import { refuseTrajectory } from "../../motion-path/timing/refuseTrajectory";
import { MOTION_ROOT_IDENTITY_ROTATION } from "./MOTION_ROOT_IDENTITY_ROTATION";
import { MOTION_ROOT_IDENTITY_SCALE } from "./MOTION_ROOT_IDENTITY_SCALE";

/** Bake whole gait cycles with advancing root displacement and continuous seams. */
export function prepareTravelMotion(
  id: string,
  base: IAutoMovieMotion,
  cycles: number,
  velocity: IAutoMovieVector3,
  facing?: IAutoMovieQuaternion,
): IAutoMovieResult<IAutoMovieMotion, IAutoMovieMotionTrajectory.IError, IAutoMovieMotion | null> {
  if (!Number.isSafeInteger(cycles) || cycles < 1)
    return refuseTrajectory(
      "cycles", cycles, "Travel cycles must be a positive safe integer.",
      "Use a whole cycle count between one and Number.MAX_SAFE_INTEGER.",
      { kind: "range", minimum: 1, maximum: Number.MAX_SAFE_INTEGER, unit: "cycles" },
    );
  const duration: number = cycles * base.duration;
  if (duration <= 0)
    return refuseTrajectory(
      "base.duration", base.duration, "Travel duration must be positive.",
      "Use a base clip with a positive duration.",
      { kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s" },
    );

  const keyframes: IAutoMovieKeyframe[] = [];
  const clip: IAutoMovieMotion = {
    id,
    skeleton: base.skeleton,
    duration,
    loop: "none",
    keyframes,
    // Travel repeats the base cyclically, so the composite's stride clock is
    // the base's own: carry its cycle, or stamp one from the repeated base.
    gaitCycle: base.gaitCycle ?? { period: base.duration, phaseAt: 0 },
  };
  for (let c: number = 0; c < cycles; ++c) {
    for (const [i, k] of base.keyframes.entries()) {
      // drop the duplicate seam keyframe (a later cycle's time:0) so times stay
      // strictly increasing, the prior cycle's final frame covers the pose,
      // but the seam must carry the INCOMING cycle's first-segment easing
      // (sampleMotion eases each segment from its starting keyframe, #1012)
      if (c > 0 && k.time === 0) {
        const seam: IAutoMovieKeyframe = keyframes[keyframes.length - 1]!;
        keyframes[keyframes.length - 1] = {
          ...seam,
          easing: k.easing,
          bezier: k.bezier,
        };
        continue;
      }
      const time: number = c * base.duration + k.time;
      const earlier = keyframes.at(-1);
      if (earlier !== undefined && time <= earlier.time)
        return {
          success: false,
          value: keyframes.length > 1 && earlier.time > 0
            ? { ...clip, duration: earlier.time }
            : null,
          errors: [readMotionTrajectoryError(
            `base.keyframes[${i}].time`,
            time,
            `Travel cycle ${c + 1} reaches a key at ${time} s after a key at ${earlier.time} s.`,
            "Give the base clip strictly increasing key times that remain distinct in the repeated clock.",
            { kind: "range", minimum: earlier.time, maximum: null, open: "minimum", unit: "s" },
            "temporal",
          )],
        };
      const baseRoot: IAutoMovieTransform | null = k.pose.root;
      // The base root (a bob or sway) lives in the model frame; under a
      // facing turn it must rotate with the body before the world travel is
      // added, or a lateral sway would stay world-axis-aligned (#1012).
      const baseTranslation: IAutoMovieVector3 | undefined =
        facing === undefined || baseRoot === null
          ? baseRoot?.translation
          : AutoMovieEngineQuaternion.rotateVector(
              facing,
              baseRoot.translation,
            );
      const translation: IAutoMovieVector3 = {
        x: (baseTranslation?.x ?? 0) + velocity.x * time,
        y: (baseTranslation?.y ?? 0) + velocity.y * time,
        z: (baseTranslation?.z ?? 0) + velocity.z * time,
      };
      keyframes.push({
        ...k,
        time,
        pose: {
          ...k.pose,
          root: {
            translation,
            rotation:
              facing === undefined
                ? (baseRoot?.rotation ?? { ...MOTION_ROOT_IDENTITY_ROTATION })
                : AutoMovieEngineQuaternion.multiply(
                    facing,
                    baseRoot?.rotation ?? MOTION_ROOT_IDENTITY_ROTATION,
                  ),
            scale: baseRoot?.scale ?? { ...MOTION_ROOT_IDENTITY_SCALE },
          },
        },
      });
    }
  }
  return { success: true, value: clip };
}
