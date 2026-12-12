import type {
  IAutoMovieRecoveryPreparedInput,
  IAutoMovieRecoveryRegisteredInput,
  IAutoMovieRecoveryRegistration,
  IAutoMovieRecoveryResult,
} from "@automovie/interface";

import { completeRecovery } from "../operation-results/completeRecovery";

/**
 * Borrow an already evaluated triangle mesh with its declared applied
 * registration and observation policy.
 */
export function prepareRecoveryMeshInput(
  input: IAutoMovieRecoveryRegisteredInput,
): IAutoMovieRecoveryResult<IAutoMovieRecoveryPreparedInput> {
  const operator: IAutoMovieRecoveryResult<never>["operator"] =
    "registered-triangles-v1";
  const registration: IAutoMovieRecoveryRegistration = input.registration;
  return completeRecovery<IAutoMovieRecoveryPreparedInput>(
    operator,
    "complete",
    {
      observation: {
        ...input.policy,
        verticesMm: input.verticesMm,
        triangles: input.triangles,
      },
      registration,
    },
    registration.uncertainty.slice(),
  );
}
