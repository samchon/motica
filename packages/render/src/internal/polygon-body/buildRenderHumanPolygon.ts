import type { IAutoMovieHumanSkeleton } from "@automovie/interface";

import type { AutoMovieRenderHumanPolygon } from "../../scene/AutoMovieRenderHumanPolygon";
import { buildHumanPolygon } from "./buildHumanPolygon";

/**
 * Build a rigid polygon drawing from Human-frame rest bones and placements.
 *
 * Every module is procedural and comes from the skeleton alone: joint
 * positions, tips and skin girth radii, never the Human's skin surfaces, so the
 * polygon figure keeps working however the realistic skin is built. The
 * engine's `resolveHumanoidRingModules` owns the rings and their
 * points, which the physical profile also takes its colliders from. Modules use
 * eight-sided sections at their selected levels. Joint spans set torso, palm
 * and foot breadth; girth radii set thickness. Stock chin and heel landmarks
 * shape their existing modules without changing the joint transforms. Each
 * rest-space module is moved once by its bone's world placement. Adjacent rigid
 * modules can overlap or separate when posed; this is not skin binding or a
 * watertight skin.
 *
 * The shoulder section and hinge bevels preserve the octagonal module style.
 *
 * The head attachment uses the head joint's rest axes: +X forward, +Y up and +Z
 * left. Its bounds describe the emitted polygon, before the posed transform.
 * The caller may attach a face to `head.object` in that same local frame.
 *
 * @param output Generated bones and placements.
 * @param options Display colours and the body's contact profile.
 * @returns Owned surface, actual bone/mesh registries, pose/palette ports,
 *   generating sections, head attachment and cleanup. Local probe points use
 *   registered rest point minus the corresponding rest joint; actor-root
 *   placement belongs to the parent.
 *   For a stock head with both rest eye joints, the attachment includes
 *   facial sites for the optional cartoon marks.
 * @throws {Error} When required bones, placements or dimensions are invalid.
 */
export const buildRenderHumanPolygon = function build(
  output: Pick<IAutoMovieHumanSkeleton.IOutput, "bones" | "posed">,
  options: AutoMovieRenderHumanPolygon.IBuildOptions = {},
): AutoMovieRenderHumanPolygon.IDrawing {
  return buildHumanPolygon(output, options);
};
