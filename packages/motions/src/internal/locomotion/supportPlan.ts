import {
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMotionSampling,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieMotionHumanChannel,
  AutoMovieMotionHumanChannelClaim,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanSupport,
  IAutoMoviePose,
  IAutoMovieResult,
  IAutoMovieSkeletonPoseResolution,
  IAutoMovieSwivelSeed,
} from "@automovie/interface";

import type { HumanArmSwingAngles } from "../arm-trajectory/swing/HumanArmSwingAngles";
import { prepareHumanArmSwing } from "../arm-trajectory/swing/prepareHumanArmSwing";
import { prepareSwingHumanArmTrajectory } from "../arm-trajectory/swing/prepareSwingHumanArmTrajectory";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareHumanFloorRestHeight } from "../floor-support/prepareHumanFloorRestHeight";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareSupportStationInterval } from "../stationing/prepareSupportStationInterval";
import type { ISupportPlanKey } from "../support-contacts/ISupportPlanKey";
import type { ISupportTrajectoryTrajectory } from "../support-contacts/ISupportTrajectoryTrajectory";
import { prepareSupportHeldSocket } from "../support-contacts/prepareSupportHeldSocket";
import { prepareSupportInterval } from "../support-contacts/prepareSupportInterval";
import { supportTrajectoryBearings } from "../support-contacts/supportTrajectoryBearings";
import { supportWindows } from "../support-contacts/supportWindows";
import type { ISupportInterval } from "./ISupportInterval";
import type { ISupportPlanSpan as ISpan } from "./ISupportPlanSpan";
import type { ISupportTrajectoryBearings } from "./ISupportTrajectoryBearings";
import type { ISupportTrajectoryLeg } from "./ISupportTrajectoryLeg";
import type { PrepareSupportHeldFramesSocket } from "./PrepareSupportHeldFramesSocket";
import type { SupportHelperFollow } from "./SupportHelperFollow";
import type { SupportHelperRead } from "./SupportHelperRead";
import type { SupportPlanInterval as Interval } from "./SupportPlanInterval";
import type { SupportPlanTransfer as Transfer } from "./SupportPlanTransfer";
import type { SupportTrajectoryWrite } from "./SupportTrajectoryWrite";
import { prepareSupportHelperGrip } from "./prepareSupportHelperGrip";
import { prepareSupportLimbSeed } from "./prepareSupportLimbSeed";
import { prepareSupportTrajectoryApply } from "./prepareSupportTrajectoryApply";
import { supportBalance } from "./supportBalance";
import { supportPlanLays as lays } from "./supportPlanLays";
import { supportTrajectoryCarried } from "./supportTrajectoryCarried";

/**
 * Build the plan from solved keys.
 * @param context The action's context.
 * @param requested The solved keys in time order, the first the entry's.
 * @param end The sequence's seconds.
 * @param entry The posture the body enters with.
 * @param trajectory The staged route's requirements, if any. A key's `legs`
 * are the waypoint stretches of stepping feet over the interval before it; each
 * is carried by the root between that interval's keys, the foot turning from its
 * rotation at the key before to its rotation at the key after and the knee
 * keeping one trajectory of swivel between them (`prepareSupportLimbSeed`).
 * @returns The plan through the last complete interval, balanced on request.
 */
export function supportPlan(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSupport.IParams>,
  requested: readonly ISupportPlanKey[],
  end: number,
  entry: IAutoMovieMotionHumanPosture,
  trajectory: ISupportTrajectoryTrajectory | undefined,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan | null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  // Each floor foot holds one sole socket through its window, which the
  // window declares and every interval of it turns the foot about.
  const socket: PrepareSupportHeldFramesSocket =
    prepareSupportHeldSocket(body)(requested);
  const floor: ReturnType<typeof prepareHumanFloorRestHeight> = prepareHumanFloorRestHeight(body);
  const intervalOf: ReturnType<typeof prepareSupportInterval> =
    prepareSupportInterval(
      body,
      socket,
      trajectory?.material,
      floor,
      trajectory?.fixedStation === undefined
        ? undefined
        : prepareSupportStationInterval(body, {
            offset: context.offset,
            fixed: trajectory.fixedStation,
          }),
    );
  // Publish windows only for intervals that can hold their material points.
  const spans: ISpan[] = [];
  const intervals: ISupportInterval[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  let failure: IAutoMovieResult.IFailure<null, IAutoMovieMotionError> | undefined;
  for (let i: number = 0; i < Math.max(1, requested.length - 1); ++i) {
    const a: ISupportPlanKey = requested[i]!;
    const b: ISupportPlanKey = requested[Math.min(i + 1, requested.length - 1)]!;
    const interval: ReturnType<typeof intervalOf> = intervalOf(a, b, a.place);
    warnings.push(...(interval.warnings ?? []));
    if (!interval.success) {
      failure = interval;
      break;
    }
    spans.push({ a, b });
    intervals.push(interval.value);
  }
  const notices: Pick<ReturnType<typeof supportPlan>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  const keys: readonly ISupportPlanKey[] =
    failure === undefined ? requested : requested.slice(0, intervals.length + 1);
  const duration: number = failure === undefined ? end : keys[keys.length - 1]!.time;
  if (failure !== undefined && (intervals.length === 0 || duration <= 0))
    return { ...failure, ...notices };
  const contacts: IAutoMovieMotionHumanActionPlan["contacts"] = supportWindows(
    context,
    keys,
    duration,
    trajectory?.observe,
    socket,
  );
  // Contact windows own the arm that reaches and the hand that holds; an
  // arm no window names hangs.
  const yields: AutoMovieMotionHumanChannelClaim[] = ["head"];
  if (!reaches("leftHand")) yields.push("leftArm", "leftHand");
  if (!reaches("rightHand")) yields.push("rightArm", "rightHand");
  function reaches(part: "leftHand" | "rightHand"): boolean {
    return contacts.some(
      (contact: IAutoMovieMotionHumanContactWindow): boolean =>
        contact.part === part,
    );
  }
  const helper: ReturnType<typeof prepareSupportHelperGrip> = prepareSupportHelperGrip(
    context,
    contacts,
    duration,
  );

  if (!helper.success)
    return {
      ...helper,
      warnings: [...warnings, ...(helper.warnings ?? [])],
      errors: [...(failure?.errors ?? []), ...helper.errors],
    };
  const follow: SupportHelperFollow | undefined = helper.value;

  // A trajectory's level feet stay flat on their fixture at the keys and
  // through every interval that holds them at both ends.
  // Each stepping foot's stretch, carried by the root between its keys.
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  const leftSeed: ReturnType<typeof prepareSupportLimbSeed> =
    prepareSupportLimbSeed(body, "leftLeg");
  const rightSeed: ReturnType<typeof prepareSupportLimbSeed> =
    prepareSupportLimbSeed(body, "rightLeg");
  const poses: readonly (IAutoMoviePose | undefined)[] = keys.map(
    (key, index) =>
      key.legs.length > 0 || (keys[index + 1]?.legs.length ?? 0) > 0
        ? resolve(key.posture).pose
        : undefined,
  );
  const swung: SupportTrajectoryWrite[] = spans.map(
    ({ a, b }: ISpan, index: number): SupportTrajectoryWrite => {
      if (b.legs.length === 0) return prepareSupportTrajectoryApply(undefined);
      const from: IAutoMoviePose = poses[index]!;
      const to: IAutoMoviePose = poses[Math.min(index + 1, keys.length - 1)]!;
      const departed: IAutoMovieSkeletonPoseResolution.IReading =
        body.poseResolution.read(from);
      const arrived: IAutoMovieSkeletonPoseResolution.IReading =
        from === to ? departed : body.poseResolution.read(to);
      return prepareSupportTrajectoryApply(
        b.legs.map((leg: ISupportTrajectoryLeg): SupportTrajectoryWrite => {
          // The foot turns from the rotation its key before solved to the
          // one its key after solves, so the trajectory meets both keys and
          // keeps the swinging ankle where they keep it.
          const left: boolean = leg.side === "left";
          const foot: "leftFoot" | "rightFoot" = left
            ? "leftFoot"
            : "rightFoot";
          const write: SupportTrajectoryWrite = supportTrajectoryCarried(
            body,
            leg,
            a.posture.root,
            b.posture.root,
            [
              departed.bone(departed.index(foot)).worldRotation,
              arrived.bone(arrived.index(foot)).worldRotation,
            ],
          );
          // The swinging leg keeps one trajectory of knee between its keys
          // (`prepareSupportLimbSeed`), so no instant's own fit turns the knee
          // onto another bend.
          const seed: ((ratio: number) => IAutoMovieSwivelSeed) | undefined = (
            left ? leftSeed : rightSeed
          )(from, to);
          if (seed === undefined) return write;
          return (
            posture: IAutoMovieMotionHumanPosture,
            ratio: number,
          ): IAutoMovieMotionHumanPosture => {
            const written: IAutoMovieMotionHumanPosture = write(posture, ratio);
            const { leftLeg, rightLeg }: IAutoMovieMotionHumanPosture["limbs"] =
              written.limbs;
            if (left)
              return leftLeg === undefined
                ? written
                : {
                    ...written,
                    limbs: {
                      ...written.limbs,
                      leftLeg: { ...leftLeg, seed: seed(ratio) },
                    },
                  };
            return rightLeg === undefined
              ? written
              : {
                  ...written,
                  limbs: {
                    ...written.limbs,
                    rightLeg: { ...rightLeg, seed: seed(ratio) },
                  },
                };
          };
        }),
      );
    },
  );

  const flat: ISupportTrajectoryBearings | undefined = supportTrajectoryBearings(
    body,
    trajectory,
    keys,
  );
  const flatKeys: readonly SupportTrajectoryWrite[] = keys.map(
    (_: ISupportPlanKey, k: number): SupportTrajectoryWrite =>
      prepareSupportTrajectoryApply(flat?.keys[k]),
  );
  const flatIntervals: readonly SupportTrajectoryWrite[] = spans.map(
    (_: ISpan, i: number): SupportTrajectoryWrite =>
      prepareSupportTrajectoryApply(flat?.intervals[i]),
  );
  // A moving material still advances when the eased ratio rounds to an end.
  const material: boolean = trajectory?.material !== undefined;

  /**
   * Carry a support interval after the containing transfer has been selected.
   */
  function prepareInterval({ a, b }: ISpan, index: number): Interval {
    const span: number = b.time - a.time;
    const last: boolean = index + 1 >= spans.length;
    const { write }: ISupportInterval = intervals[index]!;
    const level: SupportTrajectoryWrite = flatIntervals[index]!;
    const swing: SupportTrajectoryWrite = swung[index]!;
    const opening: IAutoMovieMotionHumanPosture =
      index === 0 ? entry : flatKeys[index]!(a.posture, 0);
    // The last key is where the last interval arrives, never read as a key.
    const closing: IAutoMovieMotionHumanPosture = last
      ? b.posture
      : flatKeys[index + 1]!(b.posture, 0);
    return (
      t: number,
      followAt: SupportHelperRead | undefined,
      projection?: IAutoMovieMotionHumanPosture.Projection,
    ): IAutoMovieMotionHumanPosture => {
      const w: number = span > 0 ? share((t - a.time) / span) : 1;
      if (w === 0 && (!material || t === a.time)) return opening;
      // A key between two intervals is the key itself on both sides; the
      // last key, which no interval leaves, is where the last interval
      // arrives, so the trajectory ends on the posture it arrived with and the
      // display does not trade it for the key's own joints at its instant
      // (a near-straight arm's twist split one way by the interval's fit,
      // the other by the key's).
      if (w === 1 && !last && (!material || t === b.time)) return closing;

      const posed: IAutoMovieMotionHumanPosture = write(w, t, projection);
      const supported: IAutoMovieMotionHumanPosture = level(swing(posed, w), 0);
      return followAt?.(supported, t) ?? supported;
    };
  }

  /**
   * Carry a support interval, its hanging arms let out of the legs and trunk
   * the keys move under them (`prepareHumanArmSwing`).
   */
  function prepareTransfer(span: ISpan, index: number): Transfer {
    const interval: Interval = prepareInterval(span, index);
    // An arm hangs through an interval where neither of its keys lays its
    // hand on anything, though the hand may take a hold later (a wall run's
    // hands before the catch).
    const left: boolean = lays(span, "leftHand");
    const right: boolean = lays(span, "rightHand");
    const sides: AutoMovieHumanSide[] = [
      ...(left ? [] : (["left"] as const)),
      ...(right ? [] : (["right"] as const)),
    ];
    if (sides.length === 0)
      return (_channels, followAt) =>
        (t, projection) => interval(t, followAt, projection);
    const swing: ReturnType<typeof prepareHumanArmSwing> = prepareHumanArmSwing(
      body,
      sides,
    );
    const start: number = span.a.time;
    const end: number = keys[index + 1]?.time ?? duration;
    // The interval's hanging arms, cleared of the keys' legs and trunk once.
    const arms: ((t: number) => HumanArmSwingAngles) | undefined =
      follow === undefined && !material && start < end
        ? prepareSwingHumanArmTrajectory(
            body,
            start,
            end,
            (t: number): IAutoMovieMotionHumanPosture => interval(t, undefined),
            sides,
          )
        : undefined;
    return (channels, followAt): IAutoMovieMotionHumanActionPlan.Read => {
      const swings: boolean =
        channels === undefined ||
        channels.some(
          (channel: AutoMovieMotionHumanChannel): boolean =>
            (!left && channel === "leftArm") ||
            (!right && channel === "rightArm"),
        );
      return (t, projection): IAutoMovieMotionHumanPosture => {
        const carried: IAutoMovieMotionHumanPosture = interval(
          t,
          followAt,
          projection,
        );
        return swings ? swing(carried, undefined, arms?.(t)) : carried;
      };
    };
  }
  const transfers: readonly Transfer[] = spans.map(prepareTransfer);
  const segment: ReturnType<
    typeof AutoMovieEngineKeyframeSearch.prepareSegment
  > = AutoMovieEngineKeyframeSearch.prepareSegment(
    keys.length,
    (index: number): number => keys[index]!.time,
    "next",
  );
  function preparePosture(
    channels?: readonly AutoMovieMotionHumanChannel[],
  ): IAutoMovieMotionHumanActionPlan.Read {
    const followAt: SupportHelperRead | undefined = follow?.(channels);
    const read: readonly IAutoMovieMotionHumanActionPlan.Read[] = transfers.map(
      (transfer) => transfer(channels, followAt),
    );
    return (t, projection, evaluation): IAutoMovieMotionHumanPosture => {
      const s: number = Math.min(duration, Math.max(0, t));
      return read[segment(s)]!(s, projection, evaluation);
    };
  }
  const unbalanced: IAutoMovieMotionHumanActionPlan = {
    end: duration,
    events: keys.slice(1).map(
      (k: ISupportPlanKey): IAutoMovieMotionEvent => ({
        name: k.name,
        time: k.time,
      }),
    ),
    contacts,
    yields,
    posture: preparePosture(),
    preparePosture,
  };
  const balanced: ReturnType<typeof supportBalance> = withContactWarnings(
    supportBalance(context, unbalanced), notices, helper,
  );
  if (failure === undefined) return balanced;
  return {
    ...balanced, success: false,
    errors: balanced.success ? failure.errors : [...failure.errors, ...balanced.errors],
  };
}
