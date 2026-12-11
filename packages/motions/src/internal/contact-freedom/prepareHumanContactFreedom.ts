import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionContactFreedom,
  IAutoMovieMotionContactFreedomSlab,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieMotionHumanContactFreedom } from "../../authoring/AutoMovieMotionHumanContactFreedom";
import { prepareExternalHumanFrame } from "../reference-frames/prepareExternalHumanFrame";
import { prepareHumanContactFreedomResolved } from "./prepareHumanContactFreedomResolved";

/**
 * A held contact's freedom as the planners read it at one second: a path
 * (`IAutoMovieMotionContactFreedomPath`) resolved into the cylinder it is
 * then, its run's frame read live in the context (a rein on a horse's moving
 * head, a swaying rope); a slab whose normal another frame names
 * (`IAutoMovieMotionContactFreedomSlab.of`) resolved into the goal's hand, as
 * Drake states an angle between two vectors by the frame each is in (a09e193,
 * `multibody/inverse_kinematics/angle_between_vectors_constraint.h`); any other
 * freedom, or none, as it is.
 *
 * Every command that writes a limb goal from an authored freedom calls this
 * at each second it writes the goal, so no planner meets a path or a frame.
 * Parameter context: The occurrence's context, which reads the run's frame.
 * Parameter freedom: The authored freedom; none when absent.
 * Returns: The freedom with any path or frame resolved, at seconds since the
 * action's start, the contact's world point and the hand's world rotation then.
 */
export function prepareHumanContactFreedom(
  context: IAutoMovieMotionHumanActionContext,
  freedom: IAutoMovieMotionContactFreedom | undefined,
): AutoMovieMotionHumanContactFreedom.Read {
  if (freedom?.type === "slab" && freedom.of !== undefined) {
    const { of, normal, turn, bias }: IAutoMovieMotionContactFreedomSlab = freedom;
    const spin: Pick<IAutoMovieMotionContactFreedomSlab, "turn" | "bias"> = {
      ...(turn === undefined ? {} : { turn }),
      ...(bias === undefined ? {} : { bias }),
    };
    // Drake's AngleBetweenVectorsConstraint expresses one body's direction in
    // the other body's frame (a09e193, multibody/inverse_kinematics).
    function inHand(
      world: IAutoMovieVector3,
      hand: IAutoMovieQuaternion,
    ): IAutoMovieMotionContactFreedomSlab {
      return {
        type: "slab",
        normal: AutoMovieEngineQuaternion.rotateVector(
          AutoMovieEngineQuaternion.inverse(hand),
          world,
        ),
        ...spin,
      };
    }
    if (of.type === "world") {
      const world: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        of.transform.rotation,
        normal,
      );
      return (_t: number, _contact: IAutoMovieVector3, hand: IAutoMovieQuaternion): ReturnType<AutoMovieMotionHumanContactFreedom.Read> =>
        ({ success: true, value: inHand(world, hand) });
    }
    const frame: ReturnType<typeof prepareExternalHumanFrame> =
      prepareExternalHumanFrame(context, of);
    return (
      t: number,
      _contact: IAutoMovieVector3,
      hand: IAutoMovieQuaternion,
    ): ReturnType<AutoMovieMotionHumanContactFreedom.Read> => {
      const placed: ReturnType<typeof frame.at> = frame.at(t);
      if (!placed.success) return placed;
      return { ...placed, value: inHand(
        AutoMovieEngineQuaternion.rotateVector(placed.value.rotation, normal),
        hand,
      ) };
    };
  }
  if (freedom?.type !== "path")
    return (): ReturnType<AutoMovieMotionHumanContactFreedom.Read> => ({ success: true, value: freedom });
  return prepareHumanContactFreedomResolved(
    freedom.length,
    freedom.along.type === "world"
      ? freedom.along.transform
      : prepareExternalHumanFrame(context, freedom.along).at,
  );
}
