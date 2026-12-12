import type { IAutoMovieHumanActionUnitActivation } from "@automovie/interface";

/**
 * One facial action code and anatomical side selection, with a normalized
 * intensity in [0, 1]. Use this type when generating a typia validator or
 * schema for expression inputs.
 */
export type IAutoMovieHumanActionUnitActivationSchema =
  IAutoMovieHumanActionUnitActivation & {
    /**
     * Normalized intensity from rest (0) to maximum (1).
     *
     * @minimum 0
     * @maximum 1
     */
    intensity: number;
  };
