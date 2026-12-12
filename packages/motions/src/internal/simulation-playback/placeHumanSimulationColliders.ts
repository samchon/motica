import {
  AutoMovieEnginePhysicalHullFaces,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMoviePhysicalMaterial,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeBounds,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPerformanceProp } from "../human-performance-reading/prepareHumanPerformanceProp";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import type { IBox as IPlaceHumanSimulationCollidersBox } from "./place-human-simulation-colliders/IBox";
import type { IClock as IPlaceHumanSimulationCollidersClock } from "./place-human-simulation-colliders/IClock";
import type { IResult as IPlaceHumanSimulationCollidersResult } from "./place-human-simulation-colliders/IResult";
import { bounds } from "./place-human-simulation-colliders/bounds";
import { carried } from "./place-human-simulation-colliders/carried";
import { grown } from "./place-human-simulation-colliders/grown";
import { prepareFrame } from "./place-human-simulation-colliders/prepareFrame";
import { prepareWithin } from "./place-human-simulation-colliders/prepareWithin";
import { solid } from "./place-human-simulation-colliders/solid";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * The scene's solids a simulated window can strike, as kinematic bodies of the
 * window's world: every prop with colliders and every obstacle whose bounds
 * over the window come within the bodies' reach, so a body that falls onto a
 * table or against a wall rests on it instead of passing through.
 *
 * A prop moves as the performance places it at each step
 * (`AutoMovieMotionHumanPerformance.prop`); a prop a simulated performer grips or wears during
 * the window rides that performer's hand or bone and is left out, since a
 * kinematic body cannot follow a solved hand. An obstacle is the prism over its
 * footprint from its bottom to its top, placed by its motion when it moves
 * (`HumanObstacleMotion`). The scene declares no contact material for a prop or
 * an obstacle, so each takes the simulated bodies' own (`material`), and a
 * contact pair then combines that one value. A kinematic body's mass never
 * enters the solve, so each carries a unit mass and inertia only for profile
 * admission.
 * Parameter state: The resolved performance.
 * Parameter subjects: The simulated performers.
 * Parameter clock: The window's first film second, interval count and rate.
 * Parameter reach: The bodies' swept world box over the window, metres.
 * Parameter material: The simulated bodies' contact material.
 * Returns: The kinematic bodies and the box widened to contain them.
 * When an obstacle with openings comes within reach: one
 * convex solid cannot keep its openings open.
 */
export function placeHumanSimulationColliders(
  state: IHumanPerformanceState,
  subjects: readonly string[],
  clock: IPlaceHumanSimulationCollidersClock,
  reach: IPlaceHumanSimulationCollidersBox,
  material: IAutoMoviePhysicalMaterial,
): IAutoMovieResult<IPlaceHumanSimulationCollidersResult, IAutoMovieMotionError, null> {
  let box: IPlaceHumanSimulationCollidersBox = {
    minimum: { ...reach.minimum },
    maximum: { ...reach.maximum },
  };
  const bodies: IAutoMoviePhysicalSimulationInput.IBody[] = [];
  const errors: IAutoMovieMotionError[] = [];
  const times: readonly number[] = Array.from(
    { length: clock.count + 1 },
    (_: unknown, step: number): number => clock.start + step / clock.rate,
  );
  const meets: (bounds: IAutoMoviePhysicalShapeBounds.IResult) => boolean =
    prepareWithin(reach);
  for (const { prop } of state.props) {
    if (prop.shapes === undefined || prop.shapes.length === 0) continue;
    if (prop.soft !== undefined || carried(state, prop, subjects, clock))
      continue;
    const displayed: ReturnType<typeof prepareHumanPerformanceProp> =
      prepareHumanPerformanceProp(state, prop.subject);
    const frames: IAutoMovieRigidTransform[] = times.map(
      (t: number): IAutoMovieRigidTransform => displayed(t),
    );
    const placed: readonly IAutoMoviePhysicalShape[] = prop.shapes;
    const swept: readonly IAutoMoviePhysicalShapeBounds.IResult[] = bounds(
      frames,
      placed,
    );
    if (!swept.some(meets)) continue;
    box = swept.reduce(grown, box);
    bodies.push(solid(`prop:${prop.subject}`, frames, placed, material));
  }
  for (const obstacle of state.obstacles) {
    const frames: IAutoMovieRigidTransform[] = times.map(
      prepareFrame(obstacle),
    );
    const prismPoints: IAutoMovieVector3[] = [
      obstacle.bottom,
      obstacle.top,
    ].flatMap((y: number): IAutoMovieVector3[] =>
      obstacle.footprint.map(
        (corner: IAutoMovieVector3): IAutoMovieVector3 => ({
          x: corner.x,
          y,
          z: corner.z,
        }),
      ),
    );
    const prism: IAutoMoviePhysicalShape[] = [
      {
        id: "solid",
        material: material.id,
        transform: {
          position: { x: 0, y: 0, z: 0 },
          rotation: AutoMovieEngineQuaternion.identity(),
        },
        kind: "hull",
        points: prismPoints,
        hull: AutoMovieEnginePhysicalHullFaces.build(prismPoints),
      },
    ];
    const swept: readonly IAutoMoviePhysicalShapeBounds.IResult[] = bounds(
      frames,
      prism,
    );
    if (!swept.some(meets)) continue;
    if (obstacle.apertures !== undefined && obstacle.apertures.length > 0) {
      errors.push(toHumanMotionError({
        kind: "parameter",
        axis: "window",
        value: obstacle.subject,
        feasible: null,
        reason: `the obstacle ${obstacle.subject} has openings within the window's reach, and one convex solid would close them`,
        fix: "simulate a window whose bodies stay clear of the obstacle, or describe its solid parts as obstacles without openings",
      }));
      continue;
    }
    box = swept.reduce(grown, box);
    bodies.push(solid(`obstacle:${obstacle.subject}`, frames, prism, material));
  }
  return errors.length === 0
    ? { success: true, value: { bodies, box } }
    : { success: false, value: null, errors };
}
