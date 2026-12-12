import {
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieCurlChainUntilContact,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanProp,
  IAutoMoviePhysicalShape,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanGraspFrame } from "../../internal/grasp/IHumanGraspFrame";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Prepare the handle frame and colliders, retaining the prop's authored findings. */
export function prepareHumanGraspTargetModel(
  prop: IAutoMovieMotionHumanProp,
  handle: string | IAutoMovieAffordance,
  filmTime?: number,
): IAutoMovieResult<IHumanGraspTargetResult, IAutoMovieMotionError, null> {
  const subject: string = prop.subject;
  // The authored id is resolved to its record here, once.
  const id: string = typeof handle === "string" ? handle : handle.id;
  const found: IAutoMovieAffordance | undefined = typeof handle !== "string"
    ? handle
    : prop.affordances?.find((value: IAutoMovieAffordance): boolean => value.id === id);
  if (found === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "handle",
      value: id,
      feasible: {
        kind: "alternatives",
        values: (prop.affordances ?? []).map(
          (value: IAutoMovieAffordance): string => value.id,
        ),
      },
      reason: `Prop ${subject} has no affordance ${id}; it has ${(prop.affordances ?? []).map((value: IAutoMovieAffordance): string => value.id).join(", ") || "none"}`,
      fix: "name one of the prop's affordances, or declare this one on the prop",
    }, filmTime);
  // Bound after narrowing: the hoisted `pointAt` and `read` below read it.
  const affordance: IAutoMovieAffordance = found;
  const shapes: readonly IAutoMoviePhysicalShape[] = prop.shapes ?? [];
  if (shapes.length === 0)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: subject,
      reason: `Prop ${subject} declares no colliders; a grasp closes the fingers on them`,
      fix: "give the prop the shapes the fingers close on",
    }, filmTime);
  function pointAt(frame: IAutoMovieRigidTransform): IAutoMovieVector3 {
    return AutoMovieEngineVector3.add(
      frame.position,
      AutoMovieEngineQuaternion.rotateVector(
        frame.rotation,
        affordance.frame.translation,
      ),
    );
  }

  // The handle's width is the prop's own: the authored aperture, or the
  // span along the approach of the collider whose centre lies nearest the
  // grip point. Both are distances in the rigid prop's own frame, which no
  // placement of the prop changes, so the width is read once there.
  const width: number =
    affordance.aperture ??
    ((): number => {
      let nearest: IAutoMoviePhysicalShape = shapes[0]!;
      let nearestDistance: number = AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(
          nearest.transform.position,
          affordance.frame.translation,
        ),
      );
      for (let index: number = 1; index < shapes.length; ++index) {
        const shape: IAutoMoviePhysicalShape = shapes[index]!;
        const candidate: number = AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(
            shape.transform.position,
            affordance.frame.translation,
          ),
        );
        if (candidate < nearestDistance) {
          nearest = shape;
          nearestDistance = candidate;
        }
      }
      const [low, high]: readonly [number, number] =
        AutoMovieEnginePhysics.preparePhysicalShapeSpan(nearest)(
          {
            position: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
          AutoMovieEngineQuaternion.rotateVector(affordance.frame.rotation, {
            x: 0,
            y: -1,
            z: 0,
          }),
        );
      return high - low;
    })();
  function read(frame: IAutoMovieRigidTransform): IHumanGraspFrame {
    const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      frame.rotation,
      affordance.frame.rotation,
    );
    return {
      point: pointAt(frame),
      approach: AutoMovieEngineQuaternion.rotateVector(turn, {
        x: 0,
        y: -1,
        z: 0,
      }),
      axis: AutoMovieEngineQuaternion.rotateVector(turn, { x: 1, y: 0, z: 0 }),
      width,
    };
  }
  const value: IHumanGraspTargetResult = {
    width,
    point: pointAt,
    frame: read,
    at: (
      frame: IAutoMovieRigidTransform,
    ): IAutoMovieMotionHumanGrasp.ITarget => ({
      ...read(frame),
      grip: affordance.grip ?? "power",
      colliders: shapes.map(
        (
          shape: IAutoMoviePhysicalShape,
        ): IAutoMovieCurlChainUntilContact.ICollider => ({ shape, frame }),
      ),
    }),
  };
  return { success: true, value };
}

/**
 * The record of `IHumanGraspTargetResult`'s site.
 */
type IHumanGraspTargetResult = {
  /** The measured aperture of the handle, metres. */
  width: number;
  /**
   * The handle's world grip point.
   */
  point: (frame: IAutoMovieRigidTransform) => IAutoMovieVector3;

  /**
   * The handle's grip point, approach, wrapped axis and width.
   */
  frame: (frame: IAutoMovieRigidTransform) => IHumanGraspFrame;

  /**
   * The hand frame with the prop's colliders and the handle's grip kind
   * (`power` when it names none).
   */
  at: (frame: IAutoMovieRigidTransform) => IAutoMovieMotionHumanGrasp.ITarget;
};
