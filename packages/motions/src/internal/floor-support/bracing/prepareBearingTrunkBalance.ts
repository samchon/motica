import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanTrunkBalance } from "../../body-kinematics/prepareHumanTrunkBalance";
import { prepareWeightAt } from "../../law/human-physics/prepareWeightAt";
import { BEARING as HUMAN_CONTACT_WINDOW_BEARING } from "../../mobility-aids/crutches/human-contact-window/BEARING";
import { humanSupportPatchFrame } from "../../seeded-variation/humanSupportPatchFrame";
import { prepareHumanSupportPatch } from "../../support-balance-audit/prepareHumanSupportPatch";

/**
 * Turn the lumbar subtree against the currently bearing contact patches without
 * moving the pelvis. The bearing contacts inside the balance window and the
 * trunk balance over them are prepared here, so a write only reads them.
 * Parameter body: The body.
 * Parameter window: The balance window; none leaves every posture as it is.
 * Parameter duration: The action's seconds.
 * Parameter contacts: The action's contact windows, shares of the action.
 * Returns: The primitive's write.
 */
export function prepareBearingTrunkBalance(
  body: IAutoMovieMotionHumanBody,
  window: IAutoMovieMotionHumanBalance.Window,
  duration: number,
  contacts: readonly IAutoMovieMotionHumanContactWindow[],
): IAutoMovieResult<IAutoMovieMotionHumanPrimitive["write"], IAutoMovieMotionError, null> {
  if (window === null)
    return { success: true, value: (
      posture: Parameters<IAutoMovieMotionHumanPrimitive["write"]>[0],
    ): ReturnType<IAutoMovieMotionHumanPrimitive["write"]> => posture };
  const bearing: IAutoMovieMotionHumanContactWindow[] = contacts.filter(
    (contact: IAutoMovieMotionHumanContactWindow): boolean =>
      contact.end * duration >= window.start &&
      contact.start * duration <= window.end &&
      contact.load !== 0 &&
      (HUMAN_CONTACT_WINDOW_BEARING.includes(contact.kind) ||
        contact.load !== undefined),
  );
  const bones: AutoMovieHumanoidBone[] = bearing.map(
    (contact: IAutoMovieMotionHumanContactWindow): AutoMovieHumanoidBone =>
      humanSupportPatchFrame(body, contact).bone,
  );
  // Each bearing contact's patch reader, prepared once.
  const patches: ReturnType<typeof prepareHumanSupportPatch>[] = bearing.map(
    (
      contact: IAutoMovieMotionHumanContactWindow,
    ): ReturnType<typeof prepareHumanSupportPatch> =>
      prepareHumanSupportPatch(body, contact),
  );
  const prepared: ReturnType<typeof prepareHumanTrunkBalance> =
    prepareHumanTrunkBalance(body, {
      bones,
      points: (
        frames: IAutoMovieResolvedBones,
        ratio: number,
      ): IAutoMovieVector3[] =>
        bearing.flatMap(
          (
            contact: IAutoMovieMotionHumanContactWindow,
            k: number,
          ): IAutoMovieVector3[] =>
            contact.start <= ratio && (ratio < contact.end || contact.end >= 1)
              ? patches[k]!(frames)
              : [],
        ),
    });
  if (!prepared.success) return prepared;
  const trunk: typeof prepared.value = prepared.value;
  const weightAt: (t: number) => number = prepareWeightAt(window);
  const value: IAutoMovieMotionHumanPrimitive["write"] = (
    ...args: Parameters<IAutoMovieMotionHumanPrimitive["write"]>
  ): ReturnType<IAutoMovieMotionHumanPrimitive["write"]> => {
    const [posture, t, , projection] = args;
    const weight: number = weightAt(t);
    if (weight === 0) return posture;
    return trunk(posture, weight, projection, undefined, t / duration);
  };
  return { ...prepared, value };
}
