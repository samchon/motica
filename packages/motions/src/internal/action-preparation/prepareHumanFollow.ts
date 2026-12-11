import {
  AutoMovieEngineQuaternion,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieConstraintError,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieJointPose,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieTransform,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieSecondaryChain,
  IAutoMovieSkeletonPoseResolution,
} from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import type { IHumanFollowKey } from "../prepared-tracks/IHumanFollowKey";
import { prepareHumanJointTrack } from "../prepared-tracks/prepareHumanJointTrack";
import { HUMAN_KEY_FINEST } from "./HUMAN_KEY_FINEST";
import type { IHumanFollow } from "./IHumanFollow";
import { prepareFrameHumanBone } from "./prepareFrameHumanBone";
import { prepareHumanFollowChain } from "./prepareHumanFollowChain";
import { preparePlaceHumanBeneath } from "./preparePlaceHumanBeneath";
import { prepareSwingHumanChain } from "./prepareSwingHumanChain";

/**
 * A chain of the body following its driver bone with damped motion, as joint
 * tracks (`AutoMovieMotionHumanSecondary.follow`).
 *
 * The chain's shape on its driver as the window opens is its rest: the root of
 * the first bone and the tip of every bone in the driver's frame. The engine's
 * secondary chain (`AutoMovieEngineMotionSecondary`) answers each tip as an
 * exact damped oscillator about that carriage, driven by the driver's motion
 * beneath. The response is keyed at every second knot of its drive, over which
 * a body's band-limited motion stays resolved.
 */
export function prepareHumanFollow(
  context: IAutoMovieMotionHumanActionContext,
  props: IHumanFollow,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedTrack[], IAutoMovieMotionError, IAutoMovieMotionHumanPreparedTrack[] | null> {
  const { start, end }: IHumanFollow["window"] = props.window;
  const place: ReturnType<typeof preparePlaceHumanBeneath> =
    preparePlaceHumanBeneath(context);
  const frame: (
    bones: IAutoMovieSkeletonPoseResolution.IReading,
  ) => IAutoMovieRigidTransform = prepareFrameHumanBone(
    context.body,
    props.driver,
  );
  const first: ReturnType<typeof place> = place(start);
  if (!first.success) return first;
  const opening: IAutoMovieSkeletonPoseResolution.IReading = first.value;
  const opened: IAutoMovieRigidTransform = frame(opening);
  function driver(t: number): IAutoMovieResult<IAutoMovieTransform, IAutoMovieMotionError, null> {
    const read: ReturnType<typeof place> = t === start ? first : place(t);
    if (!read.success) return read;
    const current: IAutoMovieRigidTransform = t === start ? opened : frame(read.value);
    const value: IAutoMovieTransform = {
      translation: current.position,
      rotation: current.rotation,
      scale: { x: 1, y: 1, z: 1 },
    };
    return { success: true, value, ...(t === start || read.warnings === undefined ? {} : { warnings: read.warnings }) };
  }
  const carried: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    opened.rotation,
  );
  const links: readonly IAutoMovieRigidTransform[] = props.chain.map(
    (bone: AutoMovieHumanoidBone): IAutoMovieRigidTransform =>
      prepareFrameHumanBone(context.body, bone)(opening),
  );
  const rests: readonly IAutoMovieQuaternion[] = links.map(
    (link: IAutoMovieRigidTransform): IAutoMovieQuaternion =>
      AutoMovieEngineQuaternion.multiply(carried, link.rotation),
  );
  // The engine lays down the driver knots in chronological order. Retain
  // those inputs for output keys that coincide with a driver knot.
  const knots: [number, IAutoMovieTransform][] = [];
  function observe(t: number): ReturnType<typeof driver> {
    const anchor: ReturnType<typeof driver> = driver(t);
    if (anchor.success) knots.push([t, anchor.value]);
    return anchor;
  }
  const chain: ReturnType<typeof prepareHumanFollowChain> = prepareHumanFollowChain(
    context.body,
    props,
    observe,
    opening,
    opened,
    links,
  );
  function locate(source: IAutoMovieConstraintError | IAutoMovieMotionError): IAutoMovieMotionError {
    if (source.domain === "motion") return source;
    return toHumanMotionError({
      performer: context.subject,
      kind: "parameter",
      axis: "chain",
      value: props.chain,
      reason: source.reason,
      fix: source.fix,
      source,
      feasible: source.feasible ?? null,
    }, context.offset + (source.location?.filmTime ?? start), source.location?.point, source.severity);
  }
  const warnings: IAutoMovieMotionError[] = [...(first.warnings ?? []), ...(chain.warnings?.map(locate) ?? [])];
  const errors: IAutoMovieMotionError[] = chain.success ? [] : chain.errors.map(locate);
  if (chain.value === null)
    return { success: false, value: null, errors, ...(warnings.length === 0 ? {} : { warnings }) };
  const swing: (
    driver: IAutoMovieQuaternion,
    pose: IAutoMovieSecondaryChain.IPose,
  ) => IAutoMovieJointPose[] = prepareSwingHumanChain(
    context.body,
    props.chain,
    rests,
  );
  const span: number = end - start;
  const count: number = Math.max(1, Math.ceil(span / (2 * HUMAN_KEY_FINEST)));
  const keys: IHumanFollowKey[] = [];
  let knot: number = 0;
  for (let i: number = 0; i <= count; ++i) {
    const time: number = i === count ? chain.value.end : Math.min(chain.value.end, start + (span * i) / count);
    while (knots[knot]![0] < time) ++knot;
    const [at, fixed]: [number, IAutoMovieTransform] = knots[knot]!;
    let transform: IAutoMovieTransform = fixed;
    if (at !== time) {
      // An odd number of driver intervals puts interior output keys
      // between the knots. Read the actual anchor at those seconds.
      const anchor: ReturnType<typeof driver> = driver(time);
      if (anchor.warnings !== undefined) warnings.push(...anchor.warnings);
      if (!anchor.success) {
        errors.push(...anchor.errors);
        break;
      }
      transform = anchor.value;
    }
    keys.push({
      time,
      joints: swing(transform.rotation, chain.value.sample(time, transform)),
    });
    if (time === chain.value.end) break;
  }
  const notices: Pick<ReturnType<typeof prepareHumanFollow>, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (keys.length < 2) return { success: false, value: null, errors, ...notices };
  const last: number = keys.at(-1)!.time;
  const value: IAutoMovieMotionHumanPreparedTrack[] = props.chain.map(
    (
      bone: AutoMovieHumanoidBone,
      b: number,
    ): IAutoMovieMotionHumanPreparedTrack =>
      prepareHumanJointTrack({
        ...props.window,
        end: last,
        bone,
        blend: "replace",
        angles: keys.map(
          ({
            time,
            joints,
          }: IHumanFollowKey): AutoMovieEngineMotionKeyCurve.IVectorKey => {
            const joint: IAutoMovieJointPose = joints[b]!;
            return {
              type: "pass",
              time,
              value: {
                x: joint.flexion ?? 0,
                y: joint.abduction ?? 0,
                z: joint.twist ?? 0,
              },
            };
          },
        ),
      }),
  );
  return errors.length === 0
    ? { success: true, value, ...notices }
    : { success: false, value, errors, ...notices };
}
