import {
  type IAutoMovieResult,
  AutoMovieHumanoidBone,
  IAutoMovieGait,
  IAutoMovieGaitLimb,
  IAutoMovieMotion,
  IAutoMoviePose,
  type IAutoMovieClip,
  type IAutoMovieCreateDynamicActorExtendClip,
  type IAutoMovieCreateDynamicActorJabClip,
  type IAutoMovieCreateDynamicActorPoseClip,
  type IAutoMovieImportedNodeMotionProps,
  type IAutoMovieMotionClipBridge,
  type IAutoMovieMotionToClip,
  type IAutoMoviePlacement,
  type IAutoMovieProfile,
  type IAutoMovieRecoilPush,
  type IAutoMovieRigidTransform,
  type IAutoMovieSkeleton,
} from "@automovie/interface";

import {
  arrangeMotion as arrangeMotionImplementation,
  bindProfileGaits as bindProfileGaitsImplementation,
  createActorExtendClip as createActorExtendClipImplementation,
  createActorJabClip as createActorJabClipImplementation,
  createDynamicActorExtendClip as createDynamicActorExtendClipImplementation,
  createDynamicActorJabClip as createDynamicActorJabClipImplementation,
  createDynamicActorPoseClip as createDynamicActorPoseClipImplementation,
  entityPlanToClip as entityPlanToClipImplementation,
  extractRoot as extractRootImplementation,
  gestureMotion as gestureMotionImplementation,
  holdMotion as holdMotionImplementation,
  importedNodeClipToAutoMovieMotion as importedNodeClipToAutoMovieMotionImplementation,
  motionToClip as motionToClipImplementation,
  prepareGaitLimbFlexion as prepareGaitLimbFlexionImplementation,
  prepareGaitMotion as prepareGaitMotionImplementation,
  reactMotion as reactMotionImplementation,
  sequenceMotion as sequenceMotionImplementation,
} from "../internal/keyframes/motionClip";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";

/** Public operations for Auto Movie Engine Motion Clip. */
export namespace AutoMovieEngineMotionClip {
  /**
   * Prepare one gait row's clinical-axis angle in degrees by cycle time in
   * seconds. Stance sweeps +amplitude to -amplitude, swing returns, phase offsets
   * the wrapped cycle and neutral shifts both halves; optional easing shapes each
   * half.
   */
  export function prepareGaitLimbFlexion(
    limb: IAutoMovieGaitLimb,
    period: number,
  ): (t: number) => number {
    return prepareGaitLimbFlexionImplementation(limb, period);
  }

  /**
   * Bake admitted clinical motion into general node tracks at a positive sample
   * rate, default24Hz, with matching rig clinical tables. Full local bone
   * rotations and rigid root translation/rotation reproduce FK at bake times;
   * bone/root scale is ignored as in resolvePose, expressions are omitted, and
   * inter-sample quaternion interpolation approximates clinical easing rather
   * than preserving it exactly. An optional tolerance keeps per track only the
   * bake samples, plus the motion's keyframe times, that its playback needs to
   * stay within the bound at every one of them.
   */
  export function motionToClip(
    props: IAutoMovieMotionToClip.IProps,
  ): IAutoMovieMotionClipBridge {
    return motionToClipImplementation(props);
  }

  /**
   * Bake an entity plan's world root placement to a staged node clip.
   *
   * The pose reader receives film seconds. Non-looping translation and rotation
   * tracks write shot-local seconds, keeping the active span's endpoints and
   * exact named instants alongside the regular samples. Linear position
   * interpolation and quaternion slerp approximate the plan between keys. The
   * first key gives the node authority when the plan enters the shot, and the
   * last pose holds under the ordinary object-motion reader. With link
   * bindings, the plan's posed rig also drives declared prop joints with
   * translation and rotation relative to their staged parents. Sample a
   * continuous joint densely enough to resolve its turn between keys.
   *
   * @throws {RangeError} If the shot window has no finite positive duration,
   *   has no overlap with the plan, cannot distinguish the key times, or the
   *   sample rate cannot produce a bounded ordered grid. Bindings must name
   *   unique rig links and unit-scale joint nodes with matching parents.
   */
  export function entityPlanToClip<Link extends string>(
    props:
      | IAutoMovieMotionToClip.IEntityProps<Link>
      | IAutoMovieMotionToClip.IEntityArticulatedProps<Link>,
  ): IAutoMovieClip {
    return entityPlanToClipImplementation<Link>(props);
  }

  /**
   * Lower admitted imported node tracks into clinical keyframes at the sorted
   * union of source key times. Every mapped node needs a rotation track; only
   * hips translation is supported, all tracks share step, linear or
   * cubic-spline interpolation, and unsupported/missing/duplicate content
   * throws. Key orientations are retained within clinical inversion tolerance;
   * inter-key linear clinical interpolation generally differs from quaternion
   * slerp. A cubic-spline clip gains linear keyframes between its keys until
   * the lowered motion stays within the props' tolerance of the glTF cubic
   * Hermite source at every reference sample.
   */
  export function importedNodeClipToAutoMovieMotion(
    props: IAutoMovieImportedNodeMotionProps,
  ): IAutoMovieMotion {
    return importedNodeClipToAutoMovieMotionImplementation(props);
  }

  /**
   * Concatenate nonempty admitted same-skeleton clips in seconds. Durations
   * must be finite and positive. Later time-zero frames that coincide with the
   * preceding endpoint transfer their easing to that endpoint. Pose and
   * expression values remain borrowed.
   */
  export function sequenceMotion(
    id: string,
    parts: IAutoMovieMotion[],
    loop: IAutoMovieMotion["loop"] | undefined = undefined,
  ): IAutoMovieMotion {
    return sequenceMotionImplementation(id, parts, loop);
  }

  /**
   * Build a non-looping rest-to-arm-pose clip that reaches its supplied
   * clinical pose halfway through a positive second duration, then holds. The
   * endpoint pose is borrowed; the empty rest pose is local.
   */
  export function createActorExtendClip(
    id: string,
    skeleton: string,
    pose: IAutoMoviePose,
    duration: number,
  ): IAutoMovieMotion {
    return createActorExtendClipImplementation(id, skeleton, pose, duration);
  }

  /**
   * Build a non-looping rest-to-strike-to-rest clip with a 40% peak over a
   * positive second duration. The supplied clinical strike pose is borrowed and
   * the empty rest pose is shared only within this clip.
   */
  export function createActorJabClip(
    id: string,
    skeleton: string,
    pose: IAutoMoviePose,
    duration: number,
  ): IAutoMovieMotion {
    return createActorJabClipImplementation(id, skeleton, pose, duration);
  }

  /**
   * Bake a moving arm goal with an easeInOut extension over the first half of a
   * positive second duration, then hold its sampled solved articulation. An
   * unresolved target sample returns null.
   */
  export function createDynamicActorExtendClip(
    props: IAutoMovieCreateDynamicActorExtendClip.IProps,
  ): IAutoMovieMotion | null {
    return createDynamicActorExtendClipImplementation(props);
  }

  /**
   * Bake a moving strike goal with an easeIn envelope to the 40% peak and
   * easeOut retraction over the remaining positive second duration. An
   * unresolved target sample returns null.
   */
  export function createDynamicActorJabClip(
    props: IAutoMovieCreateDynamicActorJabClip.IProps,
  ): IAutoMovieMotion | null {
    return createDynamicActorJabClipImplementation(props);
  }

  /**
   * Bake a live pose callback at 24 Hz plus exact caller landmarks over a
   * positive second duration. Return null if any callback sample cannot
   * resolve; successful samples form a non-looping linear clinical-pose clip.
   */
  export function createDynamicActorPoseClip(
    props: IAutoMovieCreateDynamicActorPoseClip.IProps,
  ): IAutoMovieMotion | null {
    return createDynamicActorPoseClipImplementation(props);
  }

  /**
   * Arrange admitted clips on one actor's shot clock in stable start order.
   * Keyframes shift by placement start, gaps hold the previous tail, and
   * coincident or overlapping later frames are dropped rather than layered;
   * empty placements return an empty zero-duration clip.
   */
  export function arrangeMotion(
    id: string,
    placements: IAutoMoviePlacement[],
  ): IAutoMovieMotion {
    return arrangeMotionImplementation(id, placements);
  }

  /**
   * Synthesize each uniquely named profile gait into a clip targeting the
   * supplied skeleton id, in the profile's own gait order; absent gaits yield an
   * empty list. This assigns clinical controls and identity without
   * inspecting body geometry.
   */
  export function bindProfileGaits(
    profile: IAutoMovieProfile,
    skeleton: string,
    samples: number,
  ): IAutoMovieMotion[] {
    return bindProfileGaitsImplementation(profile, skeleton, samples);
  }

  /**
   * Prepare the bake of one declarative gait cycle into samples+1 evenly timed
   * clinical poses, including a closing copy of cycle phase, by the clip's id
   * and the seconds into the cycle it starts at. gaitCycle records the wrapped
   * seed, and rig-specific ROM validation remains the consumer's responsibility.
   */
  export function prepareGaitMotion(
    skeleton: string,
    gait: IAutoMovieGait,
    samples: number,
  ): (id: string, phase?: number) => IAutoMovieMotion {
    return prepareGaitMotionImplementation(skeleton, gait, samples);
  }

  /**
   * Bake a supported generic gesture or jump over the requested duration using
   * engine-authored clinical stops; targeted strike and unknown kinds return
   * null. Angles fit the default humanoid ROM, while custom rig admission
   * belongs to validateMotion. The caller supplies finite positive duration.
   */
  export function gestureMotion(
    id: string,
    skeleton: string,
    kind: string,
    duration: number,
  ): IAutoMovieMotion | null {
    return gestureMotionImplementation(id, skeleton, kind, duration);
  }

  /**
   * Hold the supplied pose for a finite positive duration in seconds,
   * retargeting only its skeleton identity; two linear keyframes carry shallow
   * pose copies with shared nested root/joint records and no expression.
   */
  export function holdMotion(
    id: string,
    skeleton: string,
    pose: IAutoMoviePose,
    duration: number,
  ): IAutoMovieMotion {
    return holdMotionImplementation(id, skeleton, pose, duration);
  }

  /**
   * Bake a three-stop rest/flinch/rest reaction over positive seconds, using
   * the impact recoil clamped to the supplied rig. Peak defaults to min(0.16,
   * duration*0.4); neutral axes stay null even when a custom ROM excludes
   * numeric zero.
   */
  export function reactMotion(
    id: string,
    skeleton: IAutoMovieSkeleton,
    push: IAutoMovieRecoilPush,
    chain: AutoMovieHumanoidBone[],
    duration: number,
    // The default peak scales down for a quick flinch: a fixed 0.16 s would
    // reject every legitimate sub-0.16 s duration outright (peak >= duration),
    // while durations >= 0.4 s keep the exact 0.16 s snap.
    peak: number | undefined = undefined,
  ): IAutoMovieMotion {
    return reactMotionImplementation(id, skeleton, push, chain, duration, peak);
  }

  /** A clip whose root travel is split off. */
  export interface IExtractRoot {
    /** The clip. */
    clip: IAutoMovieClip;

    /** The node that travels. */
    node: string;

    /** The translation axes moved to the root track; `["x", "z"]` absent. */
    translation?: readonly ("x" | "y" | "z")[];

    /** Whether the turn about +Y is moved too; true when absent. */
    yaw?: boolean;

    /** Whether the in-place clip's ends are joined for looping; false absent. */
    loop?: boolean;

    /** The frame travel is measured from; the first key's when absent. */
    reference?: IAutoMovieRigidTransform;
  }

  /** An in-place clip and the travel taken from it. */
  export interface IExtractedRoot {
    /** The clip without its travel. */
    clip: IAutoMovieClip;

    /** The travel, on the same node and key times. */
    root: IAutoMovieClip;

    /** The travel over the whole clip, metres and a turn. */
    travel: IAutoMovieRigidTransform;
  }

  /** Why an extraction is refused. */
  export type ExtractRootRefusal = "node" | "track";

  /**
   * Splits an imported clip into its travel and the motion in place.
   *
   * At each baked translation or rotation key the two compose to the source. Use it to loop a walk or to drive its travel
   * by a trajectory.
   *
   * Skill and seed change nothing here.
   *
   * Follows ozz-animation 744eb9d, `src/animation/offline/motion_extractor.cc`,
   * MIT.
   *
   * @param props The clip, the node and what is moved.
   * @returns Both clips, or a refusal: `node` (axis `node`) absent from the
   *   clip: name one it moves; `track` (axis `node`) with no translation or
   *   rotation key: bake one.
   */
  export function extractRoot(
    props: IExtractRoot,
  ): IAutoMovieResult<IExtractedRoot, IAutoMovieEngineKernelError<ExtractRootRefusal>, null> {
    return admitKernelResult(extractRootImplementation(props));
  }
}
