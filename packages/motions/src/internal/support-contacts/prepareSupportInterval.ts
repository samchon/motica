import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_ARM_TRAJECTORY_STEP } from "../arm-trajectory/HUMAN_ARM_TRAJECTORY_STEP";
import { prepareLowerHumanPosture } from "../body-kinematics/prepareLowerHumanPosture";
import { prepareSupportHeldFrames } from "../body-kinematics/prepareSupportHeldFrames";
import { prepareHumanFloorRestHeight } from "../floor-support/prepareHumanFloorRestHeight";
import type { IPrepareSupportHeldFramesHeld } from "../locomotion/IPrepareSupportHeldFramesHeld";
import type { IPrepareSupportLiftTrajectoryTrajectory } from "../locomotion/IPrepareSupportLiftTrajectoryTrajectory";
import type { ISupportInterval } from "../locomotion/ISupportInterval";
import { PREPARE_SUPPORT_HELD_FRAMES_LIMBS } from "../locomotion/PREPARE_SUPPORT_HELD_FRAMES_LIMBS";
import type { PrepareSupportHeldFramesSocket } from "../locomotion/PrepareSupportHeldFramesSocket";
import type { PrepareSupportIntervalMaterial } from "../locomotion/PrepareSupportIntervalMaterial";
import { prepareSupportKeyBlended } from "../locomotion/prepareSupportKeyBlended";
import { prepareSupportLiftTrajectory } from "../locomotion/prepareSupportLiftTrajectory";
import type { prepareSupportStationInterval } from "../stationing/prepareSupportStationInterval";
import type { Floor } from "./Floor";
import type { IKey } from "./IKey";
import type { IPinned } from "./IPinned";
import type { ISupportContactPlaced } from "./ISupportContactPlaced";
import type { Point } from "./Point";
import type { SupportContactPlace } from "./SupportContactPlace";
import { heldLimbs } from "./heldLimbs";
import { observedPoint } from "./observedPoint";
import { preparePinned } from "./preparePinned";
import { resting } from "./resting";
import { supportContactsByIdentity } from "./supportContactsByIdentity";

/**
 * Prepare one support interval: the joint blend between its two keys, the root
 * translation that keeps its common knee or trunk contact, or the first common
 * hand or foot contact, on its achieved point, the floor bound, and an analytic
 * two-bone fit of every hand and foot both keys hold, so no held contact slides
 * while the body moves, each on the trajectory of swivel the two keys hold it at
 * (`prepareSupportHeldFrames`), so it meets each key as the key holds it.
 *
 * Every held hand or foot is posed after the joint blend, as an animation
 * pipeline's late contact pass is. Above the floor the same toe, palm or grip
 * datum used to solve the keys stays on the achieved contact while the wrist or
 * ankle turns. On the floor a foot rolls about the lower of its starting heel
 * and ball sockets and a hand keeps its wrist placement. The elbow or knee
 * bends toward the keys' own middle joints. The floor bound is checked after
 * limiting hip height to the reach of any elevated foot, then confirmed on the
 * held legs as their goals fit them, reading only their chains, and the root
 * lifted by what they still sink: with a foot planted, a hip the blend carries
 * lower folds the knee toward the floor. That lift is planned on the interval's
 * share at knots AutoKnots places, no finer than the frame grid, and read
 * between them (`prepareSupportLiftTrajectory`). A held knee or trunk contact has
 * no two-bone chain ending at it and stays held only through the root pin and
 * the floor bound.
 * Parameter body: The unchanged body.
 * Parameter socket: The sole socket each floor foot holds through its window
 * (`supportHeldSocket`); the lower of its heel and ball at the key before
 * when absent.
 * Parameter bind: The exact reader of a shared contact's named material, when
 * given.
 * Parameter floor: The unchanged body's prepared floor bound, shared by the plan.
 * Parameter station: The prepared projection onto retained fixed stations.
 * Returns: The interior writer between a key and the key after it, by the
 * entry-time contact lookup, which may observe an unsettled schedule.
 */
export function prepareSupportInterval(
  body: IAutoMovieMotionHumanBody,
  socket?: PrepareSupportHeldFramesSocket,
  bind?: PrepareSupportIntervalMaterial,
  floor: Floor = prepareHumanFloorRestHeight(body),
  station?: ReturnType<typeof prepareSupportStationInterval>,
): (a: IKey, b: IKey, place: SupportContactPlace) => IAutoMovieResult<ISupportInterval, IAutoMovieMotionError, null> {
  const framesOf: ReturnType<typeof prepareSupportHeldFrames> =
    prepareSupportHeldFrames(body, socket);
  const lower: (
    posture: IAutoMovieMotionHumanPosture,
  ) => IAutoMovieMotionHumanPosture = prepareLowerHumanPosture(body)();
  return (a: IKey, b: IKey, place: SupportContactPlace): IAutoMovieResult<ISupportInterval, IAutoMovieMotionError, null> => {
    const blend: (w: number) => IAutoMovieMotionHumanPosture =
      prepareSupportKeyBlended(body, a.posture, b.posture);
    const arriving: ReturnType<typeof supportContactsByIdentity> =
      supportContactsByIdentity(b.contacts);
    const common: readonly ISupportContactPlaced[] = a.contacts.filter(
      ({ identity }: ISupportContactPlaced): boolean =>
        arriving[identity] !== undefined,
    );
    // The arm and leg endpoints have their own late IK. Give the root to
    // contacts such as a knee or a seat that cannot use that endpoint fit.
    const pin: ISupportContactPlaced | undefined =
      common.find(
        (contact: ISupportContactPlaced): boolean =>
          !contact.part.endsWith("Foot") && !contact.part.endsWith("Hand"),
      ) ?? common[0];
    const span: number = b.time - a.time;
    if (pin === undefined) {
      const write = (
        w: number,
        _t: number,
        projection?: IAutoMovieMotionHumanPosture.Projection,
      ): IAutoMovieMotionHumanPosture => {
        const shaped: IAutoMovieMotionHumanPosture = blend(w);
        return {
          ...shaped,
          root: {
            ...shaped.root,
            y: Math.max(
              shaped.root.y,
              floor(shaped, projection ?? body.projection),
            ),
          },
        };
      };
      return { success: true, value: resting(a, b, write) };
    }
    const aimed: Point = observedPoint(place, pin);
    const pinned: IPinned = preparePinned(
      body,
      { blend, floor, lower, bind, framesOf },
      a,
      b,
      pin,
      aimed,
      heldLimbs(common).map(
        (contact: ISupportContactPlaced): IPrepareSupportHeldFramesHeld => ({
          limb: PREPARE_SUPPORT_HELD_FRAMES_LIMBS[contact.limb]!,
          contact,
          at: contact === pin ? aimed : observedPoint(place, contact),
        }),
      ),
    );
    // The finest spacing of the lift trajectory's knots: the frame grid's share
    // of the interval's seconds.
    const lifts: IPrepareSupportLiftTrajectoryTrajectory | undefined =
      pinned.lift === undefined
        ? undefined
        : prepareSupportLiftTrajectory(
            HUMAN_ARM_TRAJECTORY_STEP /
              Math.max(span, HUMAN_ARM_TRAJECTORY_STEP),
            pinned.lift,
          );
    // Material travels on the action clock, not on the eased pose share.
    const ratioAt: (w: number, t: number) => number =
      !pinned.material || span <= 0
        ? (w: number): number => w
        : (_w: number, t: number): number => (t - a.time) / span;
    const write = (
      w: number,
      t: number,
      projection?: IAutoMovieMotionHumanPosture.Projection,
    ): IAutoMovieMotionHumanPosture => {
      const bounded: IAutoMovieMotionHumanPosture = pinned.placed(
        w,
        t,
        projection ?? body.projection,
      );
      return lifts === undefined
        ? bounded
        : {
            ...bounded,
            root: {
              ...bounded.root,
              y: bounded.root.y + lifts.read(ratioAt(w, t)),
            },
          };
    };
    const observed: ReturnType<ReturnType<typeof prepareSupportStationInterval>> = station === undefined || a.posture === b.posture
      ? { success: true, value: write }
      : station(a, b, common, place, write);
    if (!observed.success) return observed;
    return {
      ...observed,
      value: pinned.material ? { write: observed.value } : resting(a, b, observed.value),
    };
  };
}
