import {
  AutoMovieEngineSolidVector,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMoviePlaneFrame,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";

/**
 * Build a right-handed orthonormal cutting frame from finite Cartesian
 * tuples.
 */
export function createRecoveryPlaneFrame(
  origin: AutoMovieVector3Tuple,
  normal: AutoMovieVector3Tuple,
  reference: AutoMovieVector3Tuple,
  normalPath: string = "$input.normal",
): IAutoMovieResult<IAutoMoviePlaneFrame, IAutoMovieRecoveryError.IAdmission, null> {
  if (AutoMovieEngineSolidVector.norm(normal) === 0)
    return refuseRecoveryAdmission(normalPath, normal, "A nonzero plane normal.",
      "Cutting plane normal is zero", "Supply the registered sweep direction.");
  const n: AutoMovieVector3Tuple = AutoMovieEngineVector3.normalizeTuple(normal);
  const projected: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
    reference,
    AutoMovieEngineSolidVector.scale(
      n,
      AutoMovieEngineSolidVector.dot(reference, n),
    ),
  );
  const projectedLength: number = AutoMovieEngineSolidVector.norm(projected);
  if (projectedLength < 1e-6)
    return refuseRecoveryAdmission("$input.reference", { reference, projectedLength },
      "An in-plane reference projection at least 0.000001 long.",
      "Plane reference is parallel to its normal", "Choose a reference direction away from the normal.");
  const v: AutoMovieVector3Tuple = AutoMovieEngineVector3.normalizeTuple(
    projected,
  );
  return { success: true, value: { origin, n, u: AutoMovieEngineSolidVector.cross(v, n), v } };
}
