import type { IAutoMovieHumanVisemeWeights } from "@automovie/interface";

/**
 * Sparse weights for the 15 named visemes. Use this type to generate a typia
 * validator or schema. Each supplied weight is in [0, 1]. Consumers may blend
 * several visemes.
 */
export type IAutoMovieHumanVisemeWeightsSchema =
  IAutoMovieHumanVisemeWeights & {
    /**
     * Silence, the closed resting mouth.
     *
     * @minimum 0
     * @maximum 1
     */
    sil?: number;

    /**
     * p, b, m: lips pressed together ("put", "bat", "mat").
     *
     * @minimum 0
     * @maximum 1
     */
    PP?: number;

    /**
     * f, v: lower lip against the upper teeth ("fat", "vat").
     *
     * @minimum 0
     * @maximum 1
     */
    FF?: number;

    /**
     * th: tongue tip between the teeth ("think", "that").
     *
     * @minimum 0
     * @maximum 1
     */
    TH?: number;

    /**
     * t, d: tongue tip on the alveolar ridge ("tip", "doll").
     *
     * @minimum 0
     * @maximum 1
     */
    DD?: number;

    /**
     * k, g: tongue dorsum against the soft palate ("call", "gas").
     *
     * @minimum 0
     * @maximum 1
     */
    kk?: number;

    /**
     * ch, j, sh: rounded, protruded lips ("chair", "join", "she").
     *
     * @minimum 0
     * @maximum 1
     */
    CH?: number;

    /**
     * s, z: teeth nearly closed ("sir", "zeal").
     *
     * @minimum 0
     * @maximum 1
     */
    SS?: number;

    /**
     * n, l: tongue tip up, mouth slightly open ("lot", "not").
     *
     * @minimum 0
     * @maximum 1
     */
    nn?: number;

    /**
     * r ("red").
     *
     * @minimum 0
     * @maximum 1
     */
    RR?: number;

    /**
     * Open vowel as in "car".
     *
     * @minimum 0
     * @maximum 1
     */
    aa?: number;

    /**
     * Vowel as in "bed".
     *
     * @minimum 0
     * @maximum 1
     */
    E?: number;

    /**
     * Vowel as in "tip".
     *
     * @minimum 0
     * @maximum 1
     */
    I?: number;

    /**
     * Rounded vowel as in "toe".
     *
     * @minimum 0
     * @maximum 1
     */
    O?: number;

    /**
     * Close rounded vowel as in "book".
     *
     * @minimum 0
     * @maximum 1
     */
    U?: number;
  };
