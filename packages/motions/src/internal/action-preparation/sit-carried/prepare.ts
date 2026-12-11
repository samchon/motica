import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSeated,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareCarryHumanPosture } from "../../body-kinematics/prepareCarryHumanPosture";
import { readSupportObservation } from "../../carrier-support/readSupportObservation";
import type { IFootSupport } from "./IFootSupport";
import type { Pose as SitCarriedPose } from "./Pose";
import type { SitCarriedContext } from "./SitCarriedContext";
import { prepareGroundWindows } from "./prepareGroundWindows";

/**
 * Prepare the frame changes from the seat's initial placement. A floor goal
 * stays in the world. A named footrest carries its foot after landing, with
 * the minimum-jerk approach of Flash and Hogan (1985) taking it from its
 * starting frame to the part's own frame over the free interval.
 * Parameter context: The sit's start and props.
 * Parameter seat: The seat, read where its carrier stands at the sit's start.
 * Parameter duration: The plan's length, seconds.
 * Parameter contacts: The mount's explicit ground and carrier contact windows.
 * Returns: The frame change shared by preparation and the displayed posture.
 */
export function prepare(
  context: SitCarriedContext,
  seat: IAutoMovieMotionHumanSeated.ISeat,
  duration: number,
  contacts?: readonly IAutoMovieMotionHumanContactWindow[],
): SitCarriedPose {
  if (seat.carrier === undefined) return (posture) => posture;
  const read: IAutoMovieMotionHumanPropReader = context.prop(seat.carrier);
  const origin: IAutoMovieRigidTransform = read.frame(context.offset);
  const carry: ReturnType<typeof prepareCarryHumanPosture> =
    prepareCarryHumanPosture(origin);
  const turned: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    origin.rotation,
  );
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  function named(
    id: string,
  ): (
    film: number,
    fallback: IAutoMovieQuaternion,
  ) => IAutoMovieRigidTransform | undefined {
    if (read.prepareSite !== undefined) {
      const site: ReturnType<typeof read.prepareSite> = read.prepareSite(id);
      return (film: number): IAutoMovieRigidTransform | undefined =>
        readSupportObservation(context, site(film)) ?? undefined;
    }
    const at:
      | ReturnType<NonNullable<IAutoMovieMotionHumanProp["point"]>>
      | undefined = read.prop.point?.(id);
    return (
      film: number,
      fallback: IAutoMovieQuaternion,
    ): IAutoMovieRigidTransform | undefined => {
      const point: IAutoMovieMotionHumanProp.IPlacedPoint | undefined = at?.(
        film,
        read.state?.(film) ?? {},
      );
      return point === undefined
        ? undefined
        : { position: point.point, rotation: point.rotation ?? fallback };
    };
  }
  const seatId: string | undefined = seat.point;
  const seatAt: ReturnType<typeof named> | undefined =
    seatId === undefined ? undefined : named(seatId);
  const began: IAutoMovieVector3 | undefined = seatAt?.(
    context.offset,
    origin.rotation,
  )?.position;
  const seatOffset: IAutoMovieVector3 | undefined =
    began === undefined
      ? undefined
      : AutoMovieEngineVector3.subtract(began, origin.position);
  const feet: readonly IFootSupport[] =
    contacts === undefined
      ? []
      : (["left", "right"] as const).map((side): IFootSupport => {
          const windows = contacts.filter(
            (window) =>
              window.kind === "plant" && window.part === `${side}Foot`,
          );
          const ground = windows.filter(
            (window) => window.support.kind === "ground",
          );
          const window = windows.find(
            (item) =>
              item.support.kind === "prop" &&
              item.support.point !== undefined,
          );
          const id: string | undefined =
            window?.support.kind === "prop"
              ? window.support.point
              : undefined;
          const footAt: ReturnType<typeof named> | undefined =
            id === undefined ? undefined : named(id);
          const frame: IAutoMovieRigidTransform | undefined = footAt?.(
            context.offset,
            origin.rotation,
          );
          const floor: IAutoMovieMotionHumanContactWindow | undefined =
            ground.find((item) => item.start === 0);
          return {
            side,
            grounded: prepareGroundWindows(ground, duration),
            ...(window === undefined ||
            footAt === undefined ||
            frame === undefined
              ? {}
              : {
                  part: {
                    at: footAt,
                    position: frame.position,
                    inverse: AutoMovieEngineQuaternion.inverse(
                      frame.rotation,
                    ),
                    fromFloor: floor !== undefined,
                    release: (floor?.end ?? 0) * duration,
                    bearing: window.start * duration,
                  },
                }),
          };
        });
  return (source, t) => {
    const clamped: number = Math.min(duration, Math.max(0, t));
    const film: number = context.offset + clamped;
    const now: IAutoMovieRigidTransform = read.frame(film);
    const posture: IAutoMovieMotionHumanPosture = carry(source)(now);
    for (const { side, grounded, part } of feet) {
      const left: boolean = side === "left";
      const raw: IAutoMovieHumanLimbGoal | undefined = left
        ? source.limbs.leftLeg
        : source.limbs.rightLeg;
      const rigid: IAutoMovieHumanLimbGoal | undefined = left
        ? posture.limbs.leftLeg
        : posture.limbs.rightLeg;
      if (raw === undefined || rigid === undefined) continue;
      if (grounded(clamped)) {
        if (left) posture.limbs.leftLeg = raw;
        else posture.limbs.rightLeg = raw;
        continue;
      }
      if (part === undefined || clamped < part.release) continue;
      const target: IAutoMovieRigidTransform | undefined = part.at(
        film,
        now.rotation,
      );
      if (target === undefined) continue;
      const bearing: boolean = clamped >= part.bearing;
      const fromWorld: boolean = part.fromFloor && !bearing;
      const approach: IAutoMovieHumanLimbGoal = fromWorld ? raw : rigid;
      const ratio: number = bearing
        ? 1
        : share((clamped - part.release) / (part.bearing - part.release));
      const delta: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
        target.rotation,
        part.inverse,
      );
      const foothold: IAutoMovieVector3 = part.position;
      // The foothold's offset turned by the change of the support's turn and
      // set on the support's place: one rigid placement.
      const place: (local: IAutoMovieVector3) => IAutoMovieVector3 =
        AutoMovieEngineRigidTransform.preparePoint({
          position: target.position,
          rotation: delta,
        });
      const point: IAutoMovieVector3 = place(
        AutoMovieEngineVector3.subtract(raw.point, foothold),
      );
      const rotation: IAutoMovieQuaternion | undefined =
        raw.rotation === undefined
          ? undefined
          : AutoMovieEngineQuaternion.multiply(delta, raw.rotation);
      const carriedGoal: IAutoMovieHumanLimbGoal = {
        ...rigid,
        point: bearing
          ? point
          : AutoMovieEngineVector3.prepareLerp(approach.point, point)(ratio),
        bend: bearing
          ? place(AutoMovieEngineVector3.subtract(raw.bend, foothold))
          : fromWorld
            ? AutoMovieEngineVector3.prepareLerp(raw.bend, rigid.bend)(ratio)
            : rigid.bend,
        ...(rotation === undefined || approach.rotation === undefined
          ? {}
          : {
              rotation: bearing
                ? rotation
                : AutoMovieEngineQuaternion.prepareSlerp(
                    approach.rotation,
                    rotation,
                  )(ratio),
            }),
      };
      if (left) posture.limbs.leftLeg = carriedGoal;
      else posture.limbs.rightLeg = carriedGoal;
    }
    const moved: IAutoMovieVector3 | undefined =
      seatOffset === undefined || seatAt === undefined
        ? undefined
        : seatAt(film, now.rotation)?.position;
    if (seatOffset === undefined || moved === undefined) return posture;
    const carried: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      now.position,
      AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.multiply(now.rotation, turned),
        seatOffset,
      ),
    );
    return {
      ...posture,
      root: AutoMovieEngineVector3.add(
        posture.root,
        AutoMovieEngineVector3.subtract(moved, carried),
      ),
    };
  };
}
