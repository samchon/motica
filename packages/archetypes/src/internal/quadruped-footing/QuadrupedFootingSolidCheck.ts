import type { IAutoMovieArchetypeError, IAutoMovieTransform } from "@automovie/interface";

/**
 * Refuse one part's solid at a world placement where it enters a named
 * surface or a pole's clearance.
 */
export type QuadrupedFootingSolidCheck = (world: IAutoMovieTransform) => IAutoMovieArchetypeError | undefined;
