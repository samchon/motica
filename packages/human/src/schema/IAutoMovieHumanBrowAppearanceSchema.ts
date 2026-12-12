import type { IAutoMovieHumanBrowAppearance } from "@automovie/interface";

/**
 * One eyebrow's appearance for a typia validator or schema. Optional thickness
 * is a width multiplier. Optional density is a fraction of covered skin at the
 * full body of the brow.
 */
export type IAutoMovieHumanBrowAppearanceSchema =
  IAutoMovieHumanBrowAppearance & {
    /**
     * Multiplier on the brow's reference width, from 0.3 to 2.
     *
     * @minimum 0.3
     * @maximum 2
     */
    thickness?: number;

    /**
     * Skin coverage at the full body of the brow, from bare skin (0) to solid colour (1).
     *
     * @minimum 0
     * @maximum 1
     */
    density?: number;
  };
