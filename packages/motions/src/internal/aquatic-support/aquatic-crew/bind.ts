import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { Context as AquaticPostureContext } from "../aquatic-posture/Context";
import type { IHull as IAquaticCrewHull } from "./IHull";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";
import { readHumanFrameProp } from "../../reference-frames/readHumanFrameProp";

/**
 * Obtain entered anchors, with native handle validation for laws that pose
 * the whole rig.
 */
export function bind(
  context: AquaticPostureContext,
  native: boolean = false,
): IAutoMovieResult<IAquaticCrewHull, IAutoMovieMotionError, null> {
  const { params, entry, offset: start } = context;
  const id: string | undefined = params.support;
  if (id === undefined)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "support",
      value: null,
      feasible: null,
      reason: "a small-craft action must use the performance's moving hull",
      fix: "supply the subject id of the supporting hull",
    }]);
  const reader: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(context, id);
  if (reader === undefined)
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "support",
      value: id,
      reason: "the supporting hull is absent from the performance",
      fix: "name a hull registered in the performance",
    }]);
  const carrier: IAutoMovieMotionHumanPropReader = reader;
  const origin: IAutoMovieRigidTransform = carrier.frame(start);
  const entered: Readonly<Record<string, number>> | undefined =
    carrier.state?.(start);
  const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    origin.rotation,
  );
  function local(point: IAutoMovieVector3): IAutoMovieVector3 {
    return AutoMovieEngineQuaternion.rotateVector(
      inverse,
      AutoMovieEngineVector3.subtract(point, origin.position),
    );
  }
  const rest: IAutoMovieVector3 | undefined = params.footRest;
  function foot(side: AutoMovieHumanSide, sign: number): IAutoMovieVector3 {
    return rest === undefined
      ? local(entry.feet[side].ankle)
      : { ...rest, x: rest.x + sign * context.body.measure.stature * 0.085 };
  }
  function prepareGrip(
    name: string | undefined,
  ): (t: number) => IAutoMovieVector3 | undefined {
    if (name === undefined) return (): undefined => undefined;
    const point:
      | ReturnType<NonNullable<typeof carrier.prop.point>>
      | undefined = carrier.prop.point?.(name);
    return (t: number): IAutoMovieVector3 | undefined => {
      const filmTime: number = start + t;
      return point?.(filmTime, carrier.state?.(filmTime) ?? {})?.point;
    };
  }
  const grip: IAquaticCrewHull["grip"] = {
    left: prepareGrip(params.leftGrip),
    right: prepareGrip(params.rightGrip),
  };
  for (const side of ["left", "right"] as const) {
    const name: string | undefined =
      side === "left" ? params.leftGrip : params.rightGrip;
    if (
      name !== undefined &&
      grip[side](0) === undefined &&
      !(
        native &&
        carrier.prop.affordances?.some(
          (contact) => contact.id === name && contact.kind === "handle",
        ) === true
      )
    )
      return humanValidationFailure(context, [{
        kind: "affordance",
        axis: `${side}Grip`,
        value: name,
        feasible: null,
        reason: "the supporting craft has no such grip point",
        fix: "name a handle or placed socket on the boat's performance prop",
      }]);
  }
  const value: IAquaticCrewHull = {
    id,
    inverse,
    origin,
    root: local(entry.posture.root),
    feet: { left: foot("left", 1), right: foot("right", -1) },
    frame: (t: number): IAutoMovieRigidTransform => carrier.frame(start + t),
    grip,
    travel: (articulation: string): number => entered?.[articulation] ?? 0,
  };
  return { success: true, value };
}
