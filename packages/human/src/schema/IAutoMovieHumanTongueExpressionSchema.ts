import type { IAutoMovieHumanTongueExpression } from "@automovie/interface";

/**
 * Optional tongue positions for a typia validator or schema. Tip elevation,
 * protrusion and lateral motion and dorsum height use signed normalized
 * values. Dorsum backing uses a fraction from rest to maximum.
 */
export type IAutoMovieHumanTongueExpressionSchema =
  IAutoMovieHumanTongueExpression & {
    /**
     * Tip elevation toward the alveolar ridge and palate (1), or depression to the floor of the mouth (-1).
     *
     * @minimum -1
     * @maximum 1
     */
    tipElevation?: number;

    /**
     * Tip protrusion past the incisors (1), or retraction into the mouth (-1).
     *
     * @minimum -1
     * @maximum 1
     */
    tipProtrusion?: number;

    /**
     * Tip deviation toward the person's left mouth corner (1) or right (-1).
     *
     * @minimum -1
     * @maximum 1
     */
    tipLateral?: number;

    /**
     * Dorsum height: raised against the palate (1), as for /k/, or lowered (-1), as for an open vowel.
     *
     * @minimum -1
     * @maximum 1
     */
    dorsumHeight?: number;

    /**
     * Dorsum backing toward the pharyngeal wall, from rest (0) to maximum (1), as for back vowels.
     *
     * @minimum 0
     * @maximum 1
     */
    dorsumBacking?: number;
  };
