/** One bar of a skin chain: the joint part it follows and its section. */
export interface IQuadrupedSkinBar {
  /** The bar's place in the skin's joints. */
  joint: number;

  /** The section's semi-axis across the body, metres. */
  across: number;

  /** Its other semi-axis, metres. */
  along: number;
}
