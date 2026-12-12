import type {
  IAutoMovieConstructionView,
  IAutoMovieHumanTrunkBuild,
  IAutoMovieViewPart,
} from "@automovie/interface";

/**
 * A built mass.
 */
export interface IHumanTrunkBuildMass {
  /**
   * Which pair it belongs to.
   */
  kind: "breast" | "gluteal";

  /**
   * Its law, this side's.
   */
  law: IAutoMovieHumanTrunkBuild.IMassLaw;

  /**
   * Identical original view part, used by source tape cuts.
   */
  source: IAutoMovieViewPart;

  /**
   * Its view node.
   */
  view: IAutoMovieConstructionView;

  /**
   * The fold's width cap, mm.
   */
  cap: number;
}
