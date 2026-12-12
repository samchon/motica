import {
  type IAutoMovieResult,
  IAutoMovieMotion,
  type IAutoMovieHumanoidRetargetProps,
  type IAutoMovieHumanoidRetargetResult,
  type IAutoMoviePreserveRetargetContacts,
  type IAutoMovieRetargetContactProps,
  type IAutoMovieViolationAppendRangeSink,
} from "@automovie/interface";

import { prepareRetargetChains } from "../internal/motion-retargeting/prepareRetargetChains";
import { retargetingPreparePreserveRetargetContacts } from "../internal/motion-retargeting/retargetingPreparePreserveRetargetContacts";
import { retargetingRetargetHumanoidMotion } from "../internal/motion-retargeting/retargetingRetargetHumanoidMotion";
import { retargetingValidateRetargetContacts } from "../internal/motion-retargeting/retargetingValidateRetargetContacts";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";
import type { IAutoMovieEngineMotionRetargetChains } from "./IAutoMovieEngineMotionRetargetChains";

/** Public operations for Auto Movie Engine Motion Retargeting. */
export namespace AutoMovieEngineMotionRetargeting {
  /**
   * Correct a root-scaled retarget clip at its existing authored key times
   * using each source frame's foot/declared hand contact mapped by rootScale.
   * Source slides persist; ROM-limited residuals above tolerance*rootScale are
   * collector warnings, while ground callback exceptions propagate. Inputs have
   * passed retarget admission and parallel source/target key times agree.
   *
   * @param props The rigs and their tables, the scale, the source floor, the
   *   contact policy and the collector.
   * @returns The correction of one source clip's root-scaled retarget.
   */
  export function preparePreserveRetargetContacts(
    props: Omit<
      IAutoMoviePreserveRetargetContacts.IProps,
      "sourceMotion" | "retargeted"
    >,
  ): (
    clip: Pick<
      IAutoMoviePreserveRetargetContacts.IProps,
      "sourceMotion" | "retargeted"
    >,
  ) => IAutoMovieMotion {
    return retargetingPreparePreserveRetargetContacts(props);
  }

  /**
   * Retarget an admitted clinical clip from one normalized rig to another,
   * scaling root translation by positive explicit scale or target/source rest
   * height and preserving root rotation. Source, rig/mapping and enabled
   * static-contact or target-ROM failures return null with located findings.
   * Dynamic ground callback
   * failures propagate, and contact residual warnings may accompany a
   * successful motion.
   */
  export function retargetHumanoidMotion(
    props: IAutoMovieHumanoidRetargetProps,
  ): IAutoMovieHumanoidRetargetResult {
    return retargetingRetargetHumanoidMotion(props);
  }

  /**
   * Append field-located errors for an enabled retarget contact policy before
   * source FK or IK. Disabled contact preservation ignores its unused numeric
   * policy; ground callback results are validated only when sampled.
   */
  export function validateRetargetContacts(
    contacts: IAutoMovieRetargetContactProps | undefined,
    duration: number,
    collector: IAutoMovieViolationAppendRangeSink,
  ): void {
    return retargetingValidateRetargetContacts(contacts, duration, collector);
  }

  /**
   * Carries a motion between any two skeletons by naming the chains they share.
   *
   * Use it for an animal, a monster or a machine. For two humanoids use
   * `retargetHumanoidMotion`. Split the root's travel first with
   * `AutoMovieEngineMotionClip.extractRoot` where it is wanted apart.
   *
   * Skill and seed change nothing here.
   *
   * Follows the operation stack of Unreal's IK Retargeter, from its
   * documentation, and ozz-animation 744eb9d, MIT, for the limbs. No open
   * source retargets by chains.
   *
   * @param props The skeletons, chains, operations and source motion.
   * @returns The target's motion, or a refusal: `bones` (axis `source[i]` or
   *   `target[i]`) unknown or before its parent: fix the order; `chains` (axis
   *   `chains[i]`) with an unknown bone: fix it; `operations` (axis
   *   `operations`) for none: give one; `reach` (axis `chains[i]`) of no
   *   length: choose other bones.
   */
  export function retargetChains(
    props: IAutoMovieEngineMotionRetargetChains.IProps,
  ): IAutoMovieResult<
    IAutoMovieEngineMotionRetargetChains.IPrepared,
    IAutoMovieEngineKernelError<IAutoMovieEngineMotionRetargetChains.RefusalKind>,
    null
  > {
    return admitKernelResult(prepareRetargetChains(props));
  }
}
