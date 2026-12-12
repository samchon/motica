import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanFrame,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { frameHumanSurface } from "./frameHumanSurface";
import { prepareReferenceBodyCast } from "./prepareReferenceBodyCast";
import { squareHumanFrameVector } from "./squareHumanFrameVector";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Prepare a displayed body ray hit while preserving the refusal order. */
export function prepareHumanReferenceBodyHit(
  context: IAutoMovieMotionHumanActionContext,
  props: Pick<
    IAutoMovieMotionHumanFrame.IHit,
    "entity" | "distance" | "links" | "delay"
  >,
): (
  ray: Pick<
    IAutoMovieMotionHumanFrame.IHit,
    "from" | "direction" | "time"
  >,
) => IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
  const distance: number = props.distance ?? 1;
  const subject: string = props.entity ?? context.subject;
  // What its preparation refuses is refused at the ray's read, after the
  // ray's own refusals.
  const cast: ReturnType<typeof prepareReferenceBodyCast> =
    prepareReferenceBodyCast(context, { ...props, reach: distance });
  return (
    ray: Pick<
      IAutoMovieMotionHumanFrame.IHit,
      "from" | "direction" | "time"
    >,
  ): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> => {
    const film: number = context.offset + ray.time;
    if (AutoMovieEngineVector3.length(ray.direction) === 0)
      return refuseHumanMotion({
        kind: "parameter",
        axis: "direction",
        value: ray.direction,
        performer: context.subject,
        reason: "a ray needs a direction to run in",
        fix: "give a non-zero direction",
      }, film);
    if (distance <= 0)
      return refuseHumanMotion({
        kind: "parameter",
        axis: "distance",
        value: distance,
        performer: context.subject,
        reason: "a ray runs some distance",
        fix: "give a positive length in metres",
      }, film);
    const result: ReturnType<typeof cast> = cast(ray.time, ray.from, ray.direction);
    if (!result.success) return result;
    const found: IAutoMovieMotionHumanColliders.IHit | undefined = result.value;
    if (found === undefined)
      return refuseHumanMotion({
        kind: "reach",
        axis: "direction",
        value: ray.direction,
        performer: context.subject,
        reason: `the ray from the given point passes ${subject}'s body within ${distance} m`,
        fix: "aim the ray at the body from outside it, or lengthen it",
      }, film, ray.from);
    const y: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(found.normal);
    // The ray's direction across the normal; where the ray meets the skin
    // head-on, the world's +Z across it, or its +X under a level surface.
    const across: IAutoMovieVector3 = [
      squareHumanFrameVector(ray.direction, y),
      squareHumanFrameVector({ x: 0, y: 0, z: 1 }, y),
      squareHumanFrameVector({ x: 1, y: 0, z: 0 }, y),
    ].find(
      (v: IAutoMovieVector3): boolean =>
        AutoMovieEngineVector3.length(v) > 1e-9,
    )!;
    return {
      ...result,
      value: frameHumanSurface(
        found.point,
        y,
        AutoMovieEngineVector3.normalize(across),
      ),
    };
  };
}
