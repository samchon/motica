import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { IArchetypeTowingPlane } from "./IArchetypeTowingPlane";

/**
 * Reads the ground under a world point given by its horizontal coordinates
 * `x` and `z`, in metres. A single-axle tow uses it to set its wheels on
 * sloped ground. The plane may slope along the tow's heading but not across
 * the axle.
 */
export type ArchetypeTowingGround = (x: number, z: number) =>
  IArchetypeTowingPlane | AutoMovieArchetype.IAdmission<IArchetypeTowingPlane>;
