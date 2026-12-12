import type { IAutoMovieEnvironmentModule } from "@automovie/interface";

import type { AutoMovieArchetypeElevator } from "../../architecture/AutoMovieArchetypeElevator";
import type { AutoMovieArchetypeEnvironment } from "../../environments/AutoMovieArchetypeEnvironment";
import type { ILiftStopHeightsStop } from "./ILiftStopHeightsStop";

/*
 * The lift assembly's geometry input and portable result contracts.
 */
/**
 * The placed lift and the resolved dimensions shared by its staged members.
 * The context supplies the rigid world frame. The car supplies its aperture
 * and contacts at the original scale, and the stops give the sill
 * elevations.
 */
export interface IBuildLiftEnvironmentProps {
  /**
   * The upright module instance layout and ownership.
   */
  context: IAutoMovieEnvironmentModule.IContext;

  /**
   * The chosen car and its resolved aperture affordances.
   */
  car: NonNullable<ReturnType<typeof AutoMovieArchetypeElevator.create>["value"]>;

  /**
   * Clear sill gap, metres.
   */
  gap: number;

  /**
   * Fixed landing depth beyond the gap, metres.
   */
  landingDepth: number;

  /**
   * Local stop names and strictly increasing sill elevations.
   */
  stops: readonly ILiftStopHeightsStop[];

  /**
   * Door and cab state at film second zero.
   */
  first: AutoMovieArchetypeEnvironment.ILiftKey;
}
