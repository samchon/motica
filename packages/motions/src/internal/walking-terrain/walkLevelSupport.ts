import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSupportCarry,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { posture as humanSupportCarryPosture } from "../carrier-support/human-support-carry/posture";
import { transformPosture } from "../carrier-support/human-support-carry/transformPosture";
import { entered as humanSupportFrameEntered } from "../carrier-support/human-support-frame/entered";
import { floor as humanSupportFrameFloor } from "../carrier-support/human-support-frame/floor";
import { prepareHumanFootPoint } from "../dance-choreography/prepareHumanFootPoint";
import { HUMAN_FOOT_SOCKETS } from "../foot-support/HUMAN_FOOT_SOCKETS";
import { HumanFootRotation } from "../foot-support/HumanFootRotation";
import { IDENTITY } from "../reference-frames/IDENTITY";
import type { IHumanWalkCarrier } from "./IHumanWalkCarrier";

type GaitResult = IAutoMovieResult<
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan | null
>;

/**
 * Plan a walk at the level its entry stands on, as the floor gait at that
 * level. The floor gait plans on the ground at height zero. The entry's loaded
 * soles give the level (`HumanSupportFrame.floor`), less the height a flat
 * foot's sole sockets stand above its floor; the entry is lowered by it, the
 * floor gait plans from there, and every posture it writes is raised back, so
 * the steps bear on the level the walk began on. Two entries are levelled:
 *
 * - one bearing on a fixed level prop the walk is `on` (a stage, a platform);
 * - with no `on`, one standing on the ground at a height the performance does
 *   not model as a prop (a sill above the street, a raised floor), whose
 *   destination and way points are lowered with it and whose ground contacts
 *   are raised back to that level (master's `HumanTravelLeafWalk`
 *   `walkOnEntryFloor`, which levelled the walk round a door's leaf the same
 *   way).
 *
 * A walk that boards a prop from the floor, rides a moving or sloped one,
 * stands on a prop it is not `on`, or starts on the ground at height zero
 * plans unchanged. An entry already lowered to its floor (a support step's
 * walk) reads height zero here and is not lowered twice.
 * @param context The walk's context in world metres.
 * @param carrier The support at entry, absent on the ground.
 * @param plan The floor gait's planner.
 * @returns The gait at the entry's level.
 */
export function walkLevelSupport(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanWalkParams>,
  carrier: IHumanWalkCarrier | undefined,
  plan: (
    given: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanWalkParams>,
  ) => GaitResult,
): GaitResult {
  const support: ReturnType<typeof humanSupportFrameEntered> =
    humanSupportFrameEntered(context);
  if (carrier === undefined) {
    if (support.kind !== "ground") return plan(context);
  } else {
    if (support.kind !== "prop" || support.subject !== carrier.reader.prop.subject)
      return plan(context);
    const read: IAutoMovieMotionHumanPropReader = carrier.reader;
    if (
      read.prop.fixed !== true ||
      read.prop.motion !== undefined ||
      read.prop.hasArticulations === true ||
      AutoMovieEngineQuaternion.rotateVectorY(
        carrier.frame.rotation,
        {
          x: 0,
          y: 1,
          z: 0,
        },
      ) <
        1 - 1e-6
    )
      return plan(context);
  }
  const entry: IAutoMovieMotionHumanEntryState = context.entry;
  // The floor gait stands its sole sockets the height a flat foot's stand
  // above the floor with the ankle at the body's ankle height, so the top
  // lies that far below the entry's lowest socket: lowered by the sockets'
  // own height, the gait stood every footfall that much too high.
  const placed: IAutoMovieMotionHumanFoot.IPlacement = {
    ankle: { x: 0, y: context.body.measure.ankleHeight, z: 0 },
    rotation: HumanFootRotation(0, 0),
  };
  const flat: number = Math.min(
    ...HUMAN_FOOT_SOCKETS.map(
      (socket: IAutoMovieMotionHumanFoot.Socket): number =>
        prepareHumanFootPoint(context.body, "left", socket)()(placed).y,
    ),
  );
  const height: number = humanSupportFrameFloor(context.body, entry) - flat;
  if (Math.abs(height) < 0.01) return plan(context);

  function prepareTranslate(
    dy: number,
  ): IAutoMovieMotionHumanSupportCarry.ICarry {
    return {
      point: (p: IAutoMovieVector3): IAutoMovieVector3 => ({
        ...p,
        y: p.y + dy,
      }),
      turn: IDENTITY,
      yaw: 0,
    };
  }
  const lower: IAutoMovieMotionHumanSupportCarry.ICarry =
    prepareTranslate(-height);
  const raise: IAutoMovieMotionHumanSupportCarry.ICarry =
    prepareTranslate(height);
  const ground: boolean = carrier === undefined;
  const params: IAutoMovieMotionHumanWalkParams = context.params;
  const local: GaitResult = plan({
    ...context,
    ...(ground
      ? {
          params: {
            ...params,
            to: lower.point(params.to),
            ...(params.via === undefined
              ? {}
              : { via: params.via.map(lower.point) }),
          },
        }
      : {}),
    entry: {
      ...entry,
      posture: humanSupportCarryPosture(lower, entry.posture),
      pose:
        entry.pose.root === undefined || entry.pose.root === null
          ? entry.pose
          : {
              ...entry.pose,
              root: {
                ...entry.pose.root,
                translation: lower.point(entry.pose.root.translation),
              },
            },
      feet: {
        left: { ...entry.feet.left, ankle: lower.point(entry.feet.left.ankle) },
        right: {
          ...entry.feet.right,
          ankle: lower.point(entry.feet.right.ankle),
        },
      },
      ...(ground
        ? {
            supports: entry.supports.map(
              (
                contact: IAutoMovieMotionHumanEntryState.ISupport,
              ): IAutoMovieMotionHumanEntryState.ISupport =>
                contact.support.kind === "ground" &&
                contact.support.height !== undefined
                  ? {
                      ...contact,
                      support: {
                        kind: "ground",
                        height: contact.support.height - height,
                      },
                    }
                  : contact,
            ),
          }
        : {}),
    },
  });
  const liftedWarnings: readonly IAutoMovieMotionError[] | undefined = local.warnings?.map(liftFinding);
  const notes = liftedWarnings === undefined ? {} : { warnings: liftedWarnings };
  return local.success
    ? { success: true, value: liftPlan(local.value), ...notes }
    : {
        success: false,
        value: local.value === null ? null : liftPlan(local.value),
        errors: local.errors.map(liftFinding),
        ...notes,
      };

  function liftFinding(finding: IAutoMovieMotionError): IAutoMovieMotionError {
    const point: IAutoMovieVector3 | undefined = finding.location?.point;
    return point === undefined ? finding : {
      ...finding,
      location: { ...finding.location, point: raise.point(point) },
    };
  }

  function liftPlan(localPlan: IAutoMovieMotionHumanActionPlan): IAutoMovieMotionHumanActionPlan {
    return {
      ...localPlan,
      ...(ground
        ? {
            contacts: localPlan.contacts.map(
              (window): IAutoMovieMotionHumanContactWindow =>
                window.support.kind === "ground"
                  ? {
                      ...window,
                      support: {
                        kind: "ground",
                        height: height + (window.support.height ?? 0),
                      },
                    }
                  : window,
            ),
          }
        : {}),
      ...transformPosture(localPlan, (posture) =>
        humanSupportCarryPosture(raise, posture),
      ),
    };
  }
}
