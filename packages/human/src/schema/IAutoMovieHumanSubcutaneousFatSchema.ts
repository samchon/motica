import type { IAutoMovieHumanSubcutaneousFat } from "@automovie/interface";

/**
 * Ten regional subcutaneous fat thicknesses for typia validation, in
 * millimetres. Measure each site over the named landmark or muscle region.
 */
export type IAutoMovieHumanSubcutaneousFatSchema =
  IAutoMovieHumanSubcutaneousFat & {
    /**
     * Over the rectus abdominis, beside and below the navel.
     *
     * @minimum 0
     * @maximum 150
     */
    abdomen: number;

    /**
     * Over the external oblique, above the iliac crest at the side.
     *
     * @minimum 0
     * @maximum 150
     */
    flank: number;

    /**
     * Over the pectoralis major, above any breast.
     *
     * @minimum 0
     * @maximum 150
     */
    chest: number;

    /**
     * Over the back below the scapula.
     *
     * @minimum 0
     * @maximum 150
     */
    back: number;

    /**
     * Over the biceps brachii at mid upper arm.
     *
     * @minimum 0
     * @maximum 100
     */
    upperArmFront: number;

    /**
     * Over the triceps brachii at mid upper arm.
     *
     * @minimum 0
     * @maximum 100
     */
    upperArmBack: number;

    /**
     * Over the forearm's muscle bellies below the elbow.
     *
     * @minimum 0
     * @maximum 100
     */
    forearm: number;

    /**
     * Over the quadriceps at mid thigh.
     *
     * @minimum 0
     * @maximum 150
     */
    thighFront: number;

    /**
     * Over the hamstrings at mid thigh.
     *
     * @minimum 0
     * @maximum 150
     */
    thighBack: number;

    /**
     * Over the gastrocnemius at the calf's greatest girth.
     *
     * @minimum 0
     * @maximum 100
     */
    calf: number;
  };
