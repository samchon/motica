import type { AutoMovieEnginePlanarSupport } from "../../kinematics/AutoMovieEnginePlanarSupport";

/** The shell's vertical reach below the lower axis endpoint. */
export function readPlanarSupportRadialExtent(
  link: AutoMovieEnginePlanarSupport.ILink,
  sine: number,
): number {
  return link.radius * (link.type === "capsule" ? 1 : Math.abs(sine));
}
