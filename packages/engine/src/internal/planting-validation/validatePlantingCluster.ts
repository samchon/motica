import type {
  IAutoMovieValidatePlantingCluster,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { PLANTING_MAX_ATTEMPTS } from "../planting-limits/PLANTING_MAX_ATTEMPTS";
import { PLANTING_MAX_MEMBERS } from "../planting-limits/PLANTING_MAX_MEMBERS";
import { validateSoftInteger } from "../soft-body-validation/validateSoftInteger";
import { validateSoftNumeric } from "../soft-body-validation/validateSoftNumeric";
import { validateSoftVector } from "../soft-body-validation/validateSoftVector";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";

/**
 * Admit a typed cluster's region, positive scale intervals, safe seed and
 * bounded member and attempt counts.
 */
export function validatePlantingCluster(
  props: IAutoMovieValidatePlantingCluster.IProps,
): IAutoMovieConstraintValidation {
  const { cluster }: typeof props = props;
  const out: IAutoMovieViolationCollector = new AutoMovieEngineViolationCollector();
  const root: string = "$input";

  validateSoftInteger(
    out,
    `${root}.count`,
    "member count",
    cluster.count,
    1,
    PLANTING_MAX_MEMBERS,
  );
  validateSoftVector(out, `${root}.anchor`, cluster.anchor);
  validateSoftNumeric(
    out,
    `${root}.extent.x`,
    "extent x",
    cluster.extent.x,
    0,
    false,
    Infinity,
  );
  validateSoftNumeric(
    out,
    `${root}.extent.z`,
    "extent z",
    cluster.extent.z,
    0,
    false,
    Infinity,
  );
  const seed: number = Math.trunc(cluster.seed);
  if (seed !== cluster.seed || Math.abs(seed) > Number.MAX_SAFE_INTEGER)
    out.push(
      "type",
      `${root}.seed`,
      "cluster seed must be a safe integer",
      cluster.seed,
    );
  validateSoftNumeric(
    out,
    `${root}.minSpacing`,
    "minimum spacing",
    cluster.minSpacing,
    0,
    false,
    Infinity,
  );
  validateSoftInteger(
    out,
    `${root}.attempts`,
    "placement attempts",
    cluster.attempts,
    1,
    PLANTING_MAX_ATTEMPTS,
  );
  for (const axis of ["x", "y", "z"] as const) {
    validateSoftNumeric(
      out,
      `${root}.scale.min.${axis}`,
      `minimum scale ${axis}`,
      cluster.scale.min[axis],
      0,
      true,
      Infinity,
    );
    validateSoftNumeric(
      out,
      `${root}.scale.max.${axis}`,
      `maximum scale ${axis}`,
      cluster.scale.max[axis],
      cluster.scale.min[axis],
      false,
      Infinity,
    );
  }
  validateSoftNumeric(
    out,
    `${root}.yawJitter`,
    "yaw jitter",
    cluster.yawJitter,
    0,
    false,
    1,
  );

  return out.toValidation();
}
