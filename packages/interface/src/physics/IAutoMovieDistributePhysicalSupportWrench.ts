import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieWorldWrench } from "./IAutoMovieWorldWrench";

/**
 * Allocation of a requested world wrench over measured floor contacts, within
 * each contact's friction pyramid and a total normal-force cap.
 *
 * Unilateral normal forces and the inscribed pyramid |fx| + |fz| <= mu * fy
 * imply Coulomb friction even for diagonal demand. Moments use each contact's
 * lever, including yaw. It follows Caron et al. 2015, Eqs. 2-7, which separate
 * these conditions from the center of pressure alone.
 *
 * This is a bounded virtual-model allocation, not full inverse dynamics. The
 * simulator's constraints and motor caps still decide the response.
 */
export namespace IAutoMovieDistributePhysicalSupportWrench {
  /** The wrench to allocate, where it acts, the force cap and the contacts. */
  export interface IInput extends IAutoMovieWorldWrench {
    /** Finite world point where the requested root wrench acts, metres. */
    origin: IAutoMovieVector3;

    /**
     * Finite nonnegative cap on total upward normal force, newtons; zero
     * returns no allocations.
     *
     * @minimum 0
     */
    maximumForce: number;

    /**
     * Contact points; at most 1024.
     *
     * @maxItems 1024
     */
    points: readonly IContact[];
  }

  /** One floor contact a carrier bone offers. */
  export interface IContact {
    /** Carrier bone identity, copied into the allocation row. */
    bone: string;

    /** Finite world point in metres, kept by reference in the output row. */
    point: IAutoMovieVector3;

    /**
     * Finite nonnegative coefficient mu for |fx| + |fz| <= mu * fy.
     *
     * @minimum 0
     */
    friction: number;
  }

  /**
   * The allocated wrench, one force per contact, and the unmet demand. A
   * nonzero residual exposes infeasible demand instead of invented support.
   */
  export interface IResult extends IAutoMovieWorldWrench {
    /** New rows in input order; empty for no contacts or a zero cap. */
    forces: IForce[];

    /** Requested minus allocated wrench; nonzero parts are unmet demand. */
    residual: IAutoMovieWorldWrench;
  }

  /** The force allocated to one contact. */
  export interface IForce {
    /** The contact's carrier bone. */
    bone: string;

    /** The contact's world point in metres, by reference. */
    point: IAutoMovieVector3;

    /** Allocated world force in newtons, after friction and cap projection. */
    force: IAutoMovieVector3;

    /** The contact's dimensionless friction coefficient. */
    friction: number;
  }
}
