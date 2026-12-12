import type { IAutoMovieError } from "@automovie/interface";

import { ArchetypeRegistry } from "../../archetypes/ArchetypeRegistry";
import type { IPlaygroundRefusal } from "../structures/IPlaygroundRefusal";
import { PlaygroundConstraintRefusal } from "./PlaygroundConstraintRefusal";
import { PlaygroundMotionRefusal } from "./PlaygroundMotionRefusal";

/**
 * Retain all SDK findings and expose the first finding's editor fields.
 *
 * @throws {Error} When a failure reaches the boundary without an error finding.
 */
export function playgroundRefusal(
  errors: readonly IAutoMovieError[],
  warnings?: readonly IAutoMovieError[],
): IPlaygroundRefusal {
  const error = errors[0];
  if (error === undefined)
    throw new Error("A playground refusal needs at least one error finding");
  const feasible = "feasible" in error ? error.feasible : null;
  return {
    kind: error.domain === "constraint" && error.path === PlaygroundConstraintRefusal.MISSING_ACTION_PATH
      ? "dependency"
      : error.kind,
    message: errors.map((finding) =>
      finding.domain === "motion" ? PlaygroundMotionRefusal.describe(finding)
        : finding.domain === "archetype" ? ArchetypeRegistry.describeError(finding)
          : `${finding.path}: ${finding.reason}. ${finding.fix}`,
    ).join("\n"),
    performer: error.domain === "motion" ? error.performer : error.location?.subject ?? "",
    act: error.domain === "motion" ? error.act : error.location?.act ?? "",
    instance: error.domain === "motion" ? error.instance : error.location?.instance ?? 0,
    axis: error.domain === "motion" || error.domain === "archetype" ? error.axis : error.path,
    value: error.value,
    feasible: feasible == null ? null : error.expected,
    alternatives: feasible?.kind === "alternatives" ? [...feasible.values] : [],
    fix: error.fix,
    errors,
    ...(warnings === undefined ? {} : { warnings }),
  };
}
