import type {
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalRecoveryState,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieRigidTransform,
  IAutoMovieSamplePhysicalTarget,
} from "@automovie/interface";

import { PHYSICAL_SPAN_POSE_ITERATIONS } from "../internal/physical-span/PHYSICAL_SPAN_POSE_ITERATIONS";
import { PHYSICAL_SPAN_POSE_KINEMATIC } from "../internal/physical-span/PHYSICAL_SPAN_POSE_KINEMATIC";
import { PHYSICAL_SPAN_POSE_TOLERANCE } from "../internal/physical-span/PHYSICAL_SPAN_POSE_TOLERANCE";
import { preparePhysicalSpanPose } from "../internal/physical-span/preparePhysicalSpanPose";
import { preparePhysicalSpanPoseAdmissible } from "../internal/physical-span/preparePhysicalSpanPoseAdmissible";
import { preparePhysicalSpanPoseEntry } from "../internal/physical-span/preparePhysicalSpanPoseEntry";
import { preparePhysicalSpanPoseHand } from "../internal/physical-span/preparePhysicalSpanPoseHand";
import { preparePhysicalSpanPosePlay } from "../internal/physical-span/preparePhysicalSpanPosePlay";
import { readPhysicalSpanPosePlayed } from "../internal/physical-span/readPhysicalSpanPosePlayed";
import type { AutoMovieEnginePhysicalBalanceTypes } from "./AutoMovieEnginePhysicalBalanceTypes";
import type { IAutoMovieEnginePhysicalBinding } from "./IAutoMovieEnginePhysicalBinding";

/** The span's play and the leg fit's budget. */
export namespace AutoMovieEnginePhysicalSpanPose {
  /**
   * Prepare a body's pose from its disturbance response at a time.
   *
   * Segments off the legs keep their authored pose, shifted horizontally by
   * the response's centre of mass; each leg reaches its foot's place by
   * analytical inverse kinematics, the foot at its authored attitude.
   *
   * @param body The body whose disturbance response is sampled.
   * @returns A reader of every segment's goal from the sampled authored goals
   *   keyed by bone and the current disturbance response sample.
   */
  export function preparePose(
    body: IAutoMoviePhysicalSimulationInput.IBody,
  ): ReturnType<typeof preparePhysicalSpanPose> {
    return preparePhysicalSpanPose(body);
  }

  /** The selection that makes every segment kinematic while a span plays. */
  export const KINEMATIC: string[] = PHYSICAL_SPAN_POSE_KINEMATIC;

  /** The leg fit's iteration budget. */
  export const ITERATIONS: number = PHYSICAL_SPAN_POSE_ITERATIONS;

  /** The leg fit's tolerance, metres. */
  export const TOLERANCE: number = PHYSICAL_SPAN_POSE_TOLERANCE;

  /**
   * Prepare a body's disturbance response sample while it plays.
   *
   * It plays from the first push until it settles. The response is prepared
   * once from the recorded inputs and held on the binding; a restore, which
   * keeps only the inputs, prepares it again.
   *
   * @param bound The binding holding the prepared responses.
   * @param body The body.
   * @returns A reader of the body's recovery state, if any, and the substep's
   *   time, local seconds: the response's sample while it plays, from the first
   *   substep its body may be handed to authored poses (`prepareAdmissible`),
   *   else undefined.
   */
  export function preparePlay(
    bound: Pick<IAutoMovieEnginePhysicalBinding, "ids" | "bones" | "spans" | "segments">,
    body: IBody,
  ): (
    state: IAutoMoviePhysicalRecoveryState | undefined,
    t: number,
  ) =>
    | AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanSample
    | undefined {
    return preparePhysicalSpanPosePlay(bound, body);
  }

  /** Read the disturbance sample played by the pose tracker this substep. */
  export function readPlayed(
    bound: Pick<IAutoMovieEnginePhysicalBinding, "spans">,
    at: number,
    t: number,
  ): AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanSample | undefined {
    return readPhysicalSpanPosePlayed(bound, at, t);
  }

  /** Rebuild a recorded disturbance and restore its playback lifecycle. */
  export function prepareEntry(
    recorded: NonNullable<IAutoMoviePhysicalRecoveryState["span"]>,
    started: boolean = false,
    handed: boolean = false,
  ): IAutoMovieEnginePhysicalBinding.ISpansEntry {
    return preparePhysicalSpanPoseEntry(recorded, started, handed);
  }

  /**
   * Prepare a body's test of whether its actual poses may go to authored ones.
   *
   * Every joint's two anchors lie within the handoff's linear error, the
   * envelope an ownership return starts inside; a joint missing a pose is
   * not judged.
   *
   * @param joints The body's joints, each judged by its two anchors.
   * @param bones The bones, in the order their poses are read in.
   * @param limit The handoff's linear error, metres.
   * @returns A reader of whether every judged joint is inside the envelope, from
   *   the actual pose of each bone, world.
   */
  export function prepareAdmissible(
    joints: readonly IAutoMoviePhysicalJoint[],
    bones: readonly string[],
    limit: number,
  ): (poses: readonly (IAutoMovieRigidTransform | undefined)[]) => boolean {
    return preparePhysicalSpanPoseAdmissible(joints, bones, limit);
  }

  /** What `preparePlay` reads of a body: its id, joints and handoff limits. */
  export interface IBody extends Pick<
    IAutoMoviePhysicalSimulationInput.IBody,
    "id" | "handoffLimits"
  > {
    /** The body's profile joints. */
    profile: Pick<IAutoMoviePhysicalSimulationInput.IBody["profile"], "joints">;
  }

  /**
   * Prepare a settled disturbance response's handback on the next substep.
   *
   * The recovery state adopts the response's end: the centre of mass's shift
   * as the root offset, each foot's place as its offset, and the plan, swing
   * and seating cleared so balance starts from the body as it stands.
   *
   * @param bound The binding holding the prepared responses.
   * @param body The body.
   * @returns A reader of the body's recovery state, the simulation's, written in
   *   place, the authored goals now and the substep's time, local seconds.
   */
  export function prepareHand(
    bound: IAutoMovieEnginePhysicalBinding,
    body: IAutoMoviePhysicalSimulationInput.IBody,
  ): (
    state: IAutoMoviePhysicalRecoveryState | undefined,
    goals: Readonly<Record<string, IAutoMovieSamplePhysicalTarget.IResult>>,
    t: number,
  ) => void {
    return preparePhysicalSpanPoseHand(bound, body);
  }
}
