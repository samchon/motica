import type { IAutoMovieHumanLipExpression } from "@automovie/interface";

import type { IAutoMovieHumanLipIntensityPairSchema } from "./IAutoMovieHumanLipIntensityPairSchema";

/**
 * Named lip and cheek action intensities for a typia validator or schema.
 * Side-specific actions supply separate left and right values. Other actions
 * use a single intensity. All supplied values lie in [0, 1].
 */
export type IAutoMovieHumanLipExpressionSchema =
  IAutoMovieHumanLipExpression & {
    /** AU10, levator labii superioris: the upper lip rises. */
    upperLipRaiser?: IAutoMovieHumanLipIntensityPairSchema;

    /** AU12, zygomaticus major: the mouth corner pulls up and back. */
    lipCornerPuller?: IAutoMovieHumanLipIntensityPairSchema;

    /** AU15, depressor anguli oris: the mouth corner lowers. */
    lipCornerDepressor?: IAutoMovieHumanLipIntensityPairSchema;

    /** AU20, risorius with platysma: the mouth corner stretches sideways. */
    lipStretcher?: IAutoMovieHumanLipIntensityPairSchema;

    /** AU16, depressor labii inferioris: the lower lip lowers. */
    lowerLipDepressor?: IAutoMovieHumanLipIntensityPairSchema;

    /**
     * AU17, mentalis: the chin's skin and the lower lip push up, as when the lower lip meets the upper teeth for /f/.
     *
     * @minimum 0
     * @maximum 1
     */
    chinRaiser?: number;

    /**
     * AU18, incisivus labii: the lips push forward and gather (pucker).
     *
     * @minimum 0
     * @maximum 1
     */
    lipPucker?: number;

    /**
     * AU22, orbicularis oris: the lips funnel outward.
     *
     * @minimum 0
     * @maximum 1
     */
    lipFunneler?: number;

    /**
     * AU23, orbicularis oris: the lips tighten and thin.
     *
     * @minimum 0
     * @maximum 1
     */
    lipTightener?: number;

    /**
     * AU24, orbicularis oris: the lips press together.
     *
     * @minimum 0
     * @maximum 1
     */
    lipPressor?: number;

    /**
     * AU25: the lips part, without requiring the jaw to drop.
     *
     * @minimum 0
     * @maximum 1
     */
    lipsPart?: number;

    /**
     * AU28, orbicularis oris: the lips are sucked in over the teeth.
     *
     * @minimum 0
     * @maximum 1
     */
    lipSuck?: number;

    /**
     * AU34, cheek puff: air inflates the cheeks with the lips closed.
     *
     * @minimum 0
     * @maximum 1
     */
    cheekPuff?: number;
  };
