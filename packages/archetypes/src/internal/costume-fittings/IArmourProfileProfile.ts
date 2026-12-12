import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeArmour } from "../../weapons/AutoMovieArchetypeArmour";

/**
 * Source record, admitted fitting boundary and coarse wall dimensions.
 */
export interface IArmourProfileProfile {
  /**
   * Public kind and selected original museum record.
   */
  kind: AutoMovieArchetypeArmour.Kind;
  /**
   * Selected original museum record, including its partial-artifact scope.
   */
  model: AutoMovieArchetypeArmour.Model;
  /**
   * Whether an admitted body boundary was supplied.
   */
  fitted: boolean;
  /**
   * Literal record width, height and depth, unchanged in the public
   * dimensions.
   */
  record: IAutoMovieVector3;
  /**
   * Nominal covered-section width/height/depth; a mail shirt's record keeps
   * its independent spread.
   */
  outer: IAutoMovieVector3;
  /**
   * Cavity width, height and depth; radial fitted guards use half its width
   * as body radius.
   */
  inner: IAutoMovieVector3;
  /**
   * Plate band value: exact fitted normal gauge, minimum on unfitted
   * elliptical walls; zero for mail.
   */
  plate: number;
  /**
   * Existing provisional modern helmet pad; zero outside helmets.
   */
  pad: number;
  /**
   * Positive wall gauge, a minimum on unfitted ellipses, or mail's explicit
   * equivalent wall.
   *
   * @exclusiveMinimum 0
   */
  wall: number;
}
