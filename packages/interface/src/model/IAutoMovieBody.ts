import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieBodyContact } from "./IAutoMovieBodyContact";
import type { IAutoMovieBodyDrag } from "./IAutoMovieBodyDrag";

/**
 * Authored mass and contact properties for physical-analysis helpers.
 *
 * `null` means no authored body, not a universal exemption: `detectFreeFall`
 * skips it; `detectBodyCollision` still observes proxy contacts but refuses a
 * requested physical response without mass and restitution; the centre of mass
 * still derives a primitive estimate. Units and ranges are enforced at runtime
 * by `@automovie/engine`, not by the type.
 */
export interface IAutoMovieBody {
  /**
   * Mass in kilograms, strictly positive.
   *
   * @exclusiveMinimum 0
   */
  mass: number;

  /**
   * Center of mass in the model's local frame, in metres, or `null` to derive
   * it from geometry as the volume-weighted centroid of the primitive parts at
   * uniform density. Declare it when mass is unevenly distributed.
   */
  centerOfMass: IAutoMovieVector3 | null;

  /**
   * Static Coulomb friction coefficient, dimensionless, `0` (frictionless) to
   * `1` (high grip). Absent when no source measured the contact pair.
   */
  friction?: number;

  /**
   * Kinetic Coulomb friction coefficient, dimensionless, `0` to `1`, no greater
   * than `friction`; present only with it. Absent when no measured pair gives
   * it.
   */
  kineticFriction?: number;

  /**
   * Declared normal coefficient of restitution, `0` (inelastic) to `1`
   * (elastic). Absent when unmeasured or unauthored; absence is unknown, not
   * zero. Requesting a collision response or rebound requires a declaration.
   */
  restitution?: number;

  /**
   * Air drag on the body in flight: its coefficient and the reference area it
   * is stated against. Absent when unmeasured; the flight then reads no drag
   * from the body.
   */
  drag?: IAutoMovieBodyDrag;

  /**
   * How the body ends a flight against what it strikes: how deep it sticks, how
   * it rolls on, how much speed it loses passing through.
   */
  contact?: IAutoMovieBodyContact;
}
