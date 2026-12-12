import type { IAutoMovieHumanTonguePose } from "@automovie/interface";

/**
 * Optional tongue control weights for a typia validator or schema. Each signed
 * field pairs two opposite movements in [-1, 1]. Press runs from rest at
 * zero to full pressure at one.
 */
export type IAutoMovieHumanTonguePoseSchema = IAutoMovieHumanTonguePose & {
  /**
   * The whole tongue slid forward past the incisors (1), or drawn back (-1).
   *
   * @minimum -1
   * @maximum 1
   */
  protrusion?: number;

  /**
   * The dorsum raised toward the palate (1), or lowered to the floor of the mouth (-1).
   *
   * @minimum -1
   * @maximum 1
   */
  height?: number;

  /**
   * The whole tongue turned toward the person's left (1), or right (-1).
   *
   * @minimum -1
   * @maximum 1
   */
  lateral?: number;

  /**
   * The tip raised toward the alveolar ridge (1), or lowered (-1).
   *
   * @minimum -1
   * @maximum 1
   */
  tipElevation?: number;

  /**
   * The tip turned toward the person's left (1), or right (-1).
   *
   * @minimum -1
   * @maximum 1
   */
  tipLateral?: number;

  /**
   * The blade curled up and back (1), or down and under (-1).
   *
   * @minimum -1
   * @maximum 1
   */
  curl?: number;

  /**
   * The dorsum rolled to face the person's left (1), or right (-1).
   *
   * @minimum -1
   * @maximum 1
   */
  roll?: number;

  /**
   * The margins spread (1), or drawn together (-1).
   *
   * @minimum -1
   * @maximum 1
   */
  width?: number;

  /**
   * The dorsum pressed up against the palate (1).
   *
   * @minimum 0
   * @maximum 1
   */
  press?: number;
};
