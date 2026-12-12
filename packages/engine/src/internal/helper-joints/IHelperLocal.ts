import type { IAutoMovieTransform } from "@automovie/interface";

/**
 * One helper's posed local frame relative to its parent, and the scale of the
 * skin it carries about its origin.
 */
export type IHelperLocal = Pick<
  IAutoMovieTransform,
  "translation" | "rotation" | "scale"
>;
