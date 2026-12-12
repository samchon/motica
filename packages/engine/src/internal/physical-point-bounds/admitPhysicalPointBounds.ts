import type {
  IAutoMoviePhysicalPointBound,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalSimulationError,
  IAutoMovieResult,
} from "@automovie/interface";

import { isPhysicalActuatorChain } from "../physical-contact-targets/isPhysicalActuatorChain";
import { PHYSICAL_SIMULATION_ADMITTED } from "../physical-simulation/PHYSICAL_SIMULATION_ADMITTED";
import { refusePhysicalSimulation } from "../physical-simulation/refusePhysicalSimulation";
import type { ITaggedPhysicalPointReference } from "./ITaggedPhysicalPointReference";
import { tagPhysicalPointReference } from "./tagPhysicalPointReference";

/** Admit ordered point bounds against their body, bone, collider and actuator chain. */
export function admitPhysicalPointBounds(
  profiles: Readonly<Record<string, IAutoMoviePhysicalProfile>>,
  body: string,
  bounds: readonly IAutoMoviePhysicalPointBound[],
  ids: string[],
): IAutoMovieResult<null, IAutoMoviePhysicalSimulationError> {
  /*
   * Admit candidate-relative point intervals without inventing anatomy, axes or a
   * goal point.
   */
  if (bounds.length > 256)
    return refusePhysicalSimulation({
      kind: "budget", path: "$input.pointBounds", value: bounds.length,
      expected: "at most 256 point relationships",
      reason: "The requested point relationships exceed the target work budget.",
      fix: "Reduce the number of authored point relationships.",
      location: { subject: body },
    });
  const profile: IAutoMoviePhysicalProfile | undefined = Object.hasOwn(
    profiles,
    body,
  )
    ? profiles[body]
    : undefined;
  for (const [index, bound] of bounds.entries()) {
    const point: ITaggedPhysicalPointReference = tagPhysicalPointReference(
      bound.reference,
    );
    const reference: IAutoMoviePhysicalProfile | undefined = Object.hasOwn(
      profiles,
      point.body,
    )
      ? profiles[point.body]
      : undefined;
    if (
      !profile ||
      !bound.id.trim() ||
      ids.includes(bound.id) ||
      (point.type === "shape" &&
        !reference?.segments.some(
          (segment: IAutoMoviePhysicalSegment): boolean =>
            segment.bone === point.bone &&
            segment.shapes.some(
              (shape: IAutoMoviePhysicalShape): boolean =>
                shape.id === point.shape,
            ),
        )) ||
      !reference?.segments.some(
        (segment: IAutoMoviePhysicalSegment): boolean =>
          segment.bone === point.bone,
      ) ||
      !isPhysicalActuatorChain(profile, bound.chain, bound.source.bone) ||
      Math.abs(Math.hypot(bound.axis.x, bound.axis.y, bound.axis.z) - 1) >
        1e-6 ||
      (bound.minimum === undefined && bound.maximum === undefined) ||
      (bound.minimum ?? -Infinity) > (bound.maximum ?? Infinity) ||
      bound.iterations < 1 ||
      bound.iterations > 32 ||
      bound.tolerance <= 0
    )
      return refusePhysicalSimulation({
        kind: "relationship", path: `$input.pointBounds[${index}]`, value: bound,
        expected: "a unique id, declared source and reference geometry, a unit axis, and an ordered solve interval",
        reason: "The point relationship cannot be prepared for its declared bodies.",
        fix: "Correct the named geometry, actuator chain, axis or point interval.",
        location: { subject: body },
      });
    ids.push(bound.id);
  }
  return PHYSICAL_SIMULATION_ADMITTED;
}
