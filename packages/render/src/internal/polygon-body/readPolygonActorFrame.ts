import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieRigidTransform } from "@automovie/interface";
import { Quaternion, Vector3 } from "three";

import type { AutoMovieRenderHumanPolygon } from "../../scene/AutoMovieRenderHumanPolygon";
import type { IHumanPolygonActorFrame } from "./IHumanPolygonActorFrame";

/**
 * Read the actor parent frame in shot world or use the fixed identity frame.
 */
export function readPolygonActorFrame(
  actorFrameAt: AutoMovieRenderHumanPolygon.IPresentation["actorFrameAt"],
  seconds: number,
  subject: string,
): IAutoMovieResult<IHumanPolygonActorFrame, IAutoMovieMotionError, null> {
  if (actorFrameAt === undefined)
    return { success: true, value: { position: new Vector3(), rotation: new Quaternion() } };
  const { position, rotation }: IAutoMovieRigidTransform =
    actorFrameAt(seconds);
  const { x, y, z, w }: IAutoMovieRigidTransform["rotation"] = rotation;
  const normSquared: number = x ** 2 + y ** 2 + z ** 2 + w ** 2;
  if (Math.abs(normSquared - 1) > 1e-6)
    return {
      success: false,
      value: null,
      errors: [{
        domain: "motion", kind: "rule", severity: "error",
        performer: subject, act: "stageActor", instance: 0, axis: "rotation",
        path: "$input.actorFrameAt.rotation", value: { shotSeconds: seconds, normSquared },
        expected: "A squared quaternion norm within 0.000001 of one.",
        reason: `Invalid staging frame for polygon actor ${subject}`,
        fix: "Return a unit quaternion for the actor's rigid staging frame.",
        feasible: null, location: { subject },
      }],
    };
  return {
    success: true,
    value: {
      position: new Vector3(position.x, position.y, position.z),
      rotation: new Quaternion(x, y, z, w).normalize(),
    },
  };
}
