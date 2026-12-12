import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanReach,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../../authoring/AutoMovieMotionHumanBend";
import { prepareLiveHumanFrame } from "../../reference-frames/prepareLiveHumanFrame";
import { locateHumanBend } from "../../bend-search/locateHumanBend";
import type { IToolTraceGoal } from "./IToolTraceGoal";

/** Bind the chosen elbow rule to its fixed body, side and optional pole frame. */
export function prepareToolTraceElbow(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  elbow: IAutoMovieMotionHumanReach.IElbow | undefined,
): (
  posture: IAutoMovieMotionHumanPosture,
  time: number,
  frame: IAutoMovieRigidTransform,
  goal: IToolTraceGoal,
  opening: IAutoMovieVector3 | undefined,
) => IAutoMovieResult<Pick<IAutoMovieHumanLimbGoal, "bend" | "elbow">, IAutoMovieMotionError, null> {
  type IElbowResult = IAutoMovieResult<Pick<IAutoMovieHumanLimbGoal, "bend" | "elbow">, IAutoMovieMotionError, null>;
  if (elbow === undefined)
    return (
      _posture: IAutoMovieMotionHumanPosture,
      _time: number,
      _frame: IAutoMovieRigidTransform,
      _goal: IToolTraceGoal,
      opening: IAutoMovieVector3 | undefined,
    ): IElbowResult => ({ success: true, value: { bend: opening! } });
  if (elbow.type === "preset") {
    const preset: ReturnType<typeof AutoMovieMotionHumanBend.prepareArm> =
      AutoMovieMotionHumanBend.prepareArm(context.body, side, elbow.preset);
    return (
      posture: IAutoMovieMotionHumanPosture,
      _time: number,
      frame: IAutoMovieRigidTransform,
    ): IElbowResult => ({
      success: true,
      value: { bend: AutoMovieEngineRigidTransform.prepareLocalPoint(frame)(preset(posture)) },
    });
  }
  if (elbow.type === "pole") {
    const pole: ReturnType<typeof prepareLiveHumanFrame> = prepareLiveHumanFrame(context, elbow.target);
    return (
      posture: IAutoMovieMotionHumanPosture,
      time: number,
      frame: IAutoMovieRigidTransform,
    ): IElbowResult => {
      const target: ReturnType<typeof pole.at> =
        pole.at((): IAutoMovieMotionHumanPosture => posture, time);
      if (!target.success) return target;
      return {
        ...target,
        value: { bend: AutoMovieEngineRigidTransform.prepareLocalPoint(frame)(target.value.position) },
      };
    };
  }
  const arm = { body: context.body, side };
  let solve: ReturnType<typeof AutoMovieMotionHumanBend.prepareSolve>;
  if (elbow.type === "strain" && !context.beneath?.length) {
    // Without an underlay, each key uses the same entry posture even when
    // its wrist is placed in a different frame. Share the placed sweep.
    const prepare = AutoMovieMotionHumanBend.prepareSolveAt(arm);
    let placed: ReturnType<typeof prepare> | undefined;
    solve = (moment) => (placed ??= prepare(moment))(moment);
  } else {
    solve = (
      elbow.type === "level"
        ? AutoMovieMotionHumanBend.prepareLevel
        : elbow.type === "forearmLevel"
          ? AutoMovieMotionHumanBend.prepareForearmLevel
          : AutoMovieMotionHumanBend.prepareSolve
    )(arm);
  }
  return (
      posture: IAutoMovieMotionHumanPosture,
      time: number,
      frame: IAutoMovieRigidTransform,
      goal: IToolTraceGoal,
    ): IElbowResult => {
    const world: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareCompose(frame)({
        position: goal.point,
        rotation: goal.rotation,
      });
    const solved: ReturnType<typeof locateHumanBend> = locateHumanBend(
      solve({ posture, point: world.position, rotation: world.rotation }),
      context,
      time,
      world.position,
    );
    if (!solved.success) return solved;
    return { ...solved, value: {
      bend: AutoMovieEngineRigidTransform.prepareLocalPoint(frame)(solved.value),
      elbow: "placed",
    } };
  };
}
