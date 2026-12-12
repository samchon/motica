import type { IQuadrupedBarrelSection } from "./IQuadrupedBarrelSection";

/**
 * The solid's volume: the elliptic cylinder and the two half-ellipsoid ends.
 *
 * @param section The section.
 * @param length The axis's length between the ends' centres, metres.
 * @param capDepth Depth of each cap along the axis, metres.
 * @returns Cubic metres.
 */
export function volumeQuadrupedBarrel(section: IQuadrupedBarrelSection, length: number, capDepth: number = section.halfDepth): number {
  const area: number = Math.PI * section.halfWidth * section.halfDepth;
  return area * length + (4 / 3) * area * capDepth;
}
