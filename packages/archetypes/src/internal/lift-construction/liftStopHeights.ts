import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieEnvironmentModule,
  IAutoMovieError,
  IAutoMovieResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeEnvironment } from "../../environments/AutoMovieArchetypeEnvironment";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { ILiftStopHeightsStop } from "./ILiftStopHeightsStop";
import { LIFT_ALIGNMENT as ALIGNMENT } from "./LIFT_ALIGNMENT";

/**
 * Resolve named stops on an upright shaft, in increasing local height. A
 * referenced sill must coincide with the local vertical axis and its +Z
 * direction must face the same landing as the lift. A numeric stop gives its
 * local height directly. A result never changes the shaft's scale.
 */
export function liftStopHeights(
  context: IAutoMovieEnvironmentModule.IContext,
  stops: AutoMovieArchetypeEnvironment.ILiftProps["stops"],
  doorHeight: number,
): IAutoMovieResult<ILiftStopHeightsStop[], IAutoMovieError, null> {
  const errors: IAutoMovieError[] = [];
  const warnings: IAutoMovieError[] = [];
  function refuse(axis: string, value: unknown, reason: string, fix: string): void {
    errors.push(createArchetypeError({
      archetype: "lift", kind: "site", axis, path: `$input.${axis}`, value, reason, fix,
    }));
  }
  const up: IAutoMovieVector3 = AutoMovieEngineVector3.create(0, 1, 0);
  if (
    AutoMovieEngineVector3.distance(
      AutoMovieArchetypeFrame.axis(context.frame, "y"),
      up,
    ) > ALIGNMENT
  )
    refuse("frame.rotation", context.frame.rotation, `Lift ${context.id} must be upright.`, "Orient the shaft vertically.");
  const inverse: IAutoMovieTransform["rotation"] = AutoMovieEngineQuaternion.inverse(context.frame.rotation);
  const forward: IAutoMovieVector3 = AutoMovieArchetypeFrame.axis(
    context.frame,
    "z",
  );
  const result: ILiftStopHeightsStop[] = [];
  for (const [id, value] of Object.entries(stops)) {
      const label: string = `Lift ${context.id} stop ${id}`;
      if (id.trim() !== id || id.length === 0 || id.includes("/"))
        refuse(`stops[${JSON.stringify(id)}]`, id, `Lift ${context.id} has an invalid stop name: ${id}.`, "Use a nonempty stop name without slashes or surrounding whitespace.");
      let local: IAutoMovieVector3;
      if (typeof value === "number" || value.type === "height")
        local = AutoMovieEngineVector3.create(0, typeof value === "number" ? value : value.height, 0);
      else {
        const resolved: ReturnType<typeof context.anchor> = context.anchor(value.anchor);
        warnings.push(...(resolved.warnings ?? []));
        if (!resolved.success) {
          errors.push(...resolved.errors);
          continue;
        }
        const anchor: IAutoMovieTransform = resolved.value;
        if (
          AutoMovieEngineVector3.distance(
            AutoMovieArchetypeFrame.axis(anchor, "y"),
            up,
          ) > ALIGNMENT ||
          AutoMovieEngineVector3.distance(
            AutoMovieArchetypeFrame.axis(anchor, "z"),
            forward,
          ) > ALIGNMENT
        )
          refuse(`stops[${JSON.stringify(id)}].anchor`, value, `${label} sill must face the same upright landing as the shaft.`, "Align the sill with the upright shaft axis and landing direction.");
        local = AutoMovieEngineQuaternion.rotateVector(
          inverse,
          AutoMovieEngineVector3.subtract(
            anchor.translation,
            context.frame.translation,
          ),
        );
      }
      if (Math.hypot(local.x, local.z) > ALIGNMENT)
        refuse(`stops[${JSON.stringify(id)}].anchor`, value, `${label} sill must lie on the shaft's vertical axis.`, "Align the sill with the upright shaft axis and landing direction.");
      result.push({ id, height: local.y });
  }
  if (errors.length !== 0) return { success: false, value: null, errors, warnings };
  if (result.length < 2)
    refuse("stops", stops, `Lift ${context.id} requires at least two stops.`, "Declare at least two stops.");
  result.sort(
    (a: ILiftStopHeightsStop, b: ILiftStopHeightsStop): number =>
      a.height - b.height,
  );
  for (let i: number = 1; i < result.length; ++i) {
    const before: ILiftStopHeightsStop = result[i - 1]!;
    const next: ILiftStopHeightsStop = result[i]!;
    const rise: number = next.height - before.height;
    if (rise <= doorHeight)
      refuse(`stops[${JSON.stringify(next.id)}]`, rise, `Lift ${context.id} stops ${before.id} and ${next.id} need more than ${doorHeight} metres between sills for distinct openings.`, "Space the sills farther apart than the door height.");
  }
  if (errors.length !== 0) return { success: false, value: null, errors, warnings };
  return { success: true, value: result, warnings };
}
