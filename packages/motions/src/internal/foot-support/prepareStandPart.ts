import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanArmSwing } from "../arm-trajectory/swing/prepareHumanArmSwing";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareHumanGroundFrame } from "../floor-contact-audit/prepareHumanGroundFrame";
import { STAND_SETTLE } from "../locomotion/STAND_SETTLE";
import { prepareSwayStand } from "../locomotion/prepareSwayStand";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { SIDES } from "../reference-frames/SIDES";
import type { IHumanStandFoot } from "./IHumanStandFoot";
import type { IHumanStandSettle } from "./IHumanStandSettle";
import type { IKey } from "./IKey";
import type { IStandPartProps } from "./IStandPartProps";
import type { IWindow } from "./IWindow";
import { SHARES } from "./SHARES";
import { SUPPORT } from "./SUPPORT";
import { joints } from "./joints";
import { leg } from "./leg";
import { preparePoseStand } from "./preparePoseStand";
import { prepareRequireStandFloor } from "./prepareRequireStandFloor";
import { prepareStandSurface } from "./prepareStandSurface";
import { root } from "./root";
import { settleStand } from "./settleStand";

/**
 * A quiet stance over a motion, as tracks: the root from the entry over the
 * feet and then on its sway, each foot rolled flat by the end of the settle,
 * and the column and free arms upright and hanging, clear of the moving
 * thighs. Retained grips continue to drive their own arms and fingers.
 *
 * Every fit is made at a key of the settle. Once settled the feet rest, so
 * only the root moves, on the sway's signals read once each quarter period of
 * their highest frequency (`StandData.SWAY_FREQUENCY`), and the legs close on
 * their feet. On a prop, everything is keyed in the prop's frame.
 * @param context The occurrence's context.
 * @param props The stance's length, sway, side and support.
 */
export function prepareStandPart(
  context: IAutoMovieMotionHumanActionContext,
  props: IStandPartProps,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { end }: IStandPartProps = props;
  const stood: ReturnType<typeof settleStand> = settleStand({
    ...context,
    params: {
      ...(props.sway === undefined ? {} : { sway: props.sway }),
      ...(props.on === undefined ? {} : { on: { prop: props.on } }),
    },
  });
  if (!stood.success) return stood;
  const stand: IHumanStandSettle = stood.value;
  const settle: number = Math.min(STAND_SETTLE, end);
  const floor: ReturnType<ReturnType<typeof prepareRequireStandFloor>> = prepareRequireStandFloor(context, stand)(settle);
  if (!floor.success) return withContactWarnings(floor, stood);
  const surface: ReturnType<typeof prepareStandSurface> = prepareStandSurface(context, stand.on);
  if (!surface.success) return withContactWarnings(surface, stood, floor);
  const frame: IAutoMovieRigidTransform | undefined =
    surface.value?.frame(context.offset);
  const swaying: ReturnType<typeof prepareSwayStand> = prepareSwayStand(context, stand, props.side ?? "right");
  if (!swaying.success) return withContactWarnings(swaying, stood, floor, surface);
  const pose: ReturnType<typeof preparePoseStand> = preparePoseStand(
    context.body,
    stand,
  );
  const free: AutoMovieHumanSide[] = [];
  const held: Set<AutoMovieMotionHumanChannel> = new Set();
  for (const side of SIDES)
    if (context.entry.holds[side] === undefined) free.push(side);
    else {
      held.add(`${side}Arm`);
      held.add(`${side}Hand`);
    }
  const clear: ReturnType<typeof prepareHumanArmSwing> | undefined =
    free.length === 0 ? undefined : prepareHumanArmSwing(context.body, free);
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(context.body);
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const keys: readonly IKey[] = SHARES.map((ratio: number): IKey => {
    const written: IAutoMovieMotionHumanPosture = pose(share(ratio), {
      x: 0,
      y: 0,
      z: 0,
    });
    const posture: IAutoMovieMotionHumanPosture =
      ratio === 1 || clear === undefined ? written : clear(written);
    return {
      type: ratio === 0 || ratio === 1 ? "stop" : "pass",
      time: ratio * settle,
      posture,
      pose: resolve(posture).pose,
    };
  });
  const window: IWindow = {
    start: 0,
    end,
    ...(frame === undefined ? {} : { input: SUPPORT }),
  };
  function plant(
    part: "leftFoot" | "rightFoot",
    foot: IHumanStandFoot,
    support: IAutoMovieMotionHumanPreparedContact["support"],
  ): IAutoMovieMotionHumanPreparedContact {
    let bearing: IAutoMovieMotionHumanPreparedContact["support"] =
      stand.on === undefined ? support : { kind: "prop", subject: stand.on.prop };
    if (foot.type === "planted" && bearing.kind === "ground") {
      // Publish the fixed bearing point without changing the sole outline
      // read by the support solver while the foot rocks flat.
      const at: IAutoMovieVector3 = AutoMovieEngineRigidTransform.prepareLocalPoint(
        prepareHumanGroundFrame(bearing),
      )(foot.pivot.point);
      bearing = { ...bearing, point: { x: at.x, y: 0, z: at.z } };
    }
    return {
      part,
      kind: "plant",
      start: 0,
      end: 1,
      ...(foot.type === "planted" ? { socket: foot.pivot.socket } : {}),
      support: bearing,
    };
  }
  const left: ReturnType<typeof leg> = leg(context, "left", keys, window, frame, stand.feet.left);
  if (!left.success) return withContactWarnings(left, stood, floor, surface, swaying);
  const right: ReturnType<typeof leg> = leg(context, "right", keys, window, frame, stand.feet.right);
  if (!right.success) return withContactWarnings(right, stood, floor, surface, swaying, left);
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [
      root(context, stand, pose, end, settle, share, swaying.value, window, frame),
      left.value,
      right.value,
      ...joints(keys, end, held),
    ],
    inputs:
      stand.on === undefined
        ? []
        : [
            {
              name: SUPPORT,
              target: { type: "root", entity: stand.on.prop },
            },
          ],
    contacts: [
      plant("leftFoot", stand.feet.left, stand.supports.left),
      plant("rightFoot", stand.feet.right, stand.supports.right),
    ],
    ends: { kind: "standing" },
  });
  return withContactWarnings({ success: true, value }, stood, floor, surface, swaying, left, right);
}
