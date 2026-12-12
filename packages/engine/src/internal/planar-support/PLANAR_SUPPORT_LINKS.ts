import type { AutoMovieEnginePlanarSupport } from "../../kinematics/AutoMovieEnginePlanarSupport";

/** Link names in the chain's fixed proximal-to-distal order. */
export const PLANAR_SUPPORT_LINKS: readonly (keyof AutoMovieEnginePlanarSupport.ILinkValues<unknown>)[] = [
  "first",
  "second",
  "third",
  "fourth",
];
