import type {
  IAutoMovieCaptureAdmissionError,
  IAutoMovieInspectionSweepProps,
  IAutoMovieInspectionSweepUnit,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { refuseCaptureAdmission } from "../capture-host/refuseCaptureAdmission";
import { matchInspectionPath } from "../inspection-identity/matchInspectionPath";
import { COLLISION_AXES } from "./COLLISION_AXES";
import { corner } from "./corner";

/**
 * Expand a sweep pattern into its units, each with the selection that draws it
 * alone and the selection that draws it with the neighbours it touches, so the
 * whole, each unit alone and each unit with its neighbours are planned in one
 * run.
 *
 * `objects` are drawn objects by path with their world-space boxes in metres,
 * one entry per path. A unit is a path the pattern matches whose parent paths
 * it does not match, so a pattern that takes a subtree yields the subtree's top
 * as one unit; the unit holds every object at or beneath its path, and its box
 * is the union of theirs. A neighbour is an object outside the unit whose box
 * intersects the unit's box grown by `margin` metres on every side, touching
 * included. Units come in the order their first object appears, and neighbours
 * in the objects' order.
 *
 * `alone` is the unit's path, and `neighbours` the paths of its neighbours;
 * drawing the unit with its neighbours selects both. A unit with no neighbour
 * within the margin has an empty `neighbours`, so its neighbour cell equals its
 * alone cell and a planner need not draw it twice.
 *
 * It reports a negative margin, a box whose corners are not ordered and
 * a pattern that matches no object.
 *
 * ```ts
 * expandInspectionSweep({
 *   objects,
 *   pattern: "hero/*",
 *   margin: 0.02,
 * });
 * ```
 */
export function expandInspectionSweep(
  props: IAutoMovieInspectionSweepProps,
): IAutoMovieResult<IAutoMovieInspectionSweepUnit[], IAutoMovieCaptureAdmissionError, null> {
  if (!Number.isFinite(props.margin) || props.margin < 0)
    return refuseCaptureAdmission(
      "selection", "margin", props.margin, "A finite nonnegative sweep margin.",
      `Sweep margin ${props.margin} is negative`, "Choose a nonnegative distance in metres.",
    );
  for (const [index, object] of props.objects.entries())
    for (const axis of COLLISION_AXES)
      if (object.min[axis] > object.max[axis])
        return refuseCaptureAdmission(
          "selection", `objects[${index}]`, { axis, path: object.path, min: object.min[axis], max: object.max[axis] },
          "An ordered world-space box along every axis.",
          `Sweep object "${object.path}" has no ordered box along ${axis}`,
          "Give the drawable its original ordered bounding box.",
        );

  // A unit is a matched path whose parents are not matched.
  const units: string[] = [];
  for (const object of props.objects) {
    if (!matchInspectionPath(object.path, props.pattern)) continue;
    const names: string[] = object.path === "" ? [] : object.path.split("/");
    let unit: string = object.path;
    for (let depth: number = 0; depth < names.length; depth++) {
      const parent: string = names.slice(0, depth).join("/");
      if (matchInspectionPath(parent, props.pattern)) {
        unit = parent;
        break;
      }
    }
    if (!units.includes(unit)) units.push(unit);
  }
  if (units.length === 0)
    return refuseCaptureAdmission(
      "selection", "pattern", props.pattern, "At least one matching drawable.",
      `Sweep pattern "${props.pattern}" matches no object`,
      "Choose a pattern matching a path in the subject.",
    );

  const value: IAutoMovieInspectionSweepUnit[] = units.map(
    (unit: string): { unit: string; alone: string[]; neighbours: string[] } => {
      function inside(path: string): boolean {
        return unit === "" || path === unit || path.startsWith(`${unit}/`);
      }
      const members: typeof props.objects = props.objects.filter(
        (object: (typeof props.objects)[number]): boolean =>
          inside(object.path),
      );
      const low: IAutoMovieVector3 = corner(members, "min");
      const high: IAutoMovieVector3 = corner(members, "max");
      const neighbours: string[] = props.objects
        .filter(
          (object: (typeof props.objects)[number]): boolean =>
            !inside(object.path) &&
            COLLISION_AXES.every(
              (axis: "x" | "y" | "z"): boolean =>
                object.max[axis] >= low[axis] - props.margin &&
                object.min[axis] <= high[axis] + props.margin,
            ),
        )
        .map((object: (typeof props.objects)[number]): string => object.path);
      return { unit, alone: [unit], neighbours };
    },
  );
  return { success: true, value };
}
