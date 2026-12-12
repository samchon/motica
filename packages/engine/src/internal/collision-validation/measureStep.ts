import type {
  IAutoMoviePlacedContinuity,
  IAutoMoviePlacedContinuityStepProps,
} from "@automovie/interface";

import { validateTransformScalars } from "../model-validation/validateTransformScalars";
import { angle as quaternionAngle } from "../rotation/quaternion/angle";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { distance as vectorDistance } from "../vectors/vector3/distance";
import { unsupportedPlacedCheck } from "./unsupportedPlacedCheck";

/**
 * Compare a continuous endpoint pair: admit both clocks, transforms and limits,
 * then measure translation distance in metres and shortest rotation in radians
 * against the limits. A cut or declared break is excluded and a missing
 * endpoint is unsupported.
 */
export function measureStep(
  props: IAutoMoviePlacedContinuityStepProps,
): IAutoMoviePlacedContinuity.IResult {
  const { path, boundary, before, after, maxDistance, maxAngle } = props;
  if (boundary === "cut" || boundary === "discontinuity")
    return { success: true, value: { type: "excluded" } };
  if (boundary === "unavailable" || before === undefined || after === undefined)
    return unsupportedPlacedCheck(path, "Two placed endpoints on a declared continuous boundary");

  const collector: AutoMovieEngineViolationCollector =
    new AutoMovieEngineViolationCollector();
  collector.range(
    `${path}.before.seconds`,
    before.seconds,
    0,
    Infinity,
    "outgoing film time",
  );
  collector.range(
    `${path}.after.seconds`,
    after.seconds,
    0,
    Infinity,
    "incoming film time",
  );
  if (after.seconds < before.seconds)
    collector.push(
      "temporal",
      `${path}.after.seconds`,
      "incoming film time must follow or coincide with outgoing film time",
      after.seconds,
    );
  validateTransformScalars({
    transform: before.transform,
    path: `${path}.before.transform`,
    label: "outgoing transform",
    collector,
  });
  validateTransformScalars({
    transform: after.transform,
    path: `${path}.after.transform`,
    label: "incoming transform",
    collector,
  });
  if (maxDistance !== undefined)
    collector.range(
      `${path}.maxDistance`,
      maxDistance,
      0,
      Infinity,
      "displacement limit",
    );
  if (maxAngle !== undefined)
    collector.range(
      `${path}.maxAngle`,
      maxAngle,
      0,
      Math.PI,
      "angular displacement limit",
    );
  if (collector.items.length !== 0)
    return { success: true, value: { type: "checked", violations: collector.items } };

  const distance: number = vectorDistance(
    before.transform.translation,
    after.transform.translation,
  );
  const angle: number = quaternionAngle(
    before.transform.rotation,
    after.transform.rotation,
  );
  collector.range(
    `${path}.distance`,
    distance,
    0,
    maxDistance ?? Infinity,
    "displacement in metres",
  );
  collector.range(
    `${path}.angle`,
    angle,
    0,
    maxAngle ?? Math.PI,
    "shortest angular displacement in radians",
  );
  return {
    success: true,
    value: { type: "checked", violations: collector.items, motion: { distance, angle } },
  };
}
