import type { AutoMovieHumanoidBone } from "../skeleton/AutoMovieHumanoidBone";

/**
 * Particles of worn cloth skinned to one actor's bones, each kept within a
 * distance of its skinned position and out of a back-stop sphere behind the
 * body surface, so the cloth follows the body and cannot sink into it.
 *
 * The skinned constraint of Jolt Physics (MIT). A particle's skinned position
 * is the linear blend of its weighted bones, carrying its rest position from
 * the bones' frames at step 0 (the bind) to their frames at the step; the rest
 * mesh is therefore authored around the actor's pose at step 0. Its normal is
 * the normalized sum of the unit normals of the lattice triangles around it
 * whose three particles are all skinned, each oriented along the column
 * direction crossed with the row direction; author the lattice so that this
 * points away from the body. Every sweep pulls the particle within
 * `maxDistance` of its skinned position, then pushes it out of its back stop,
 * so it ends every sweep in front of the back stop. A held anchor overrides its
 * particle's skin.
 */
export interface IAutoMovieSoftSkin {
  /** Stable actor participant whose resolved bones place the skin. */
  actor: string;

  /** The skinned particles, each listed once. */
  particles: IAutoMovieSoftSkin.IParticle[];
}
/** Named shapes of `IAutoMovieSoftSkin`. */
export namespace IAutoMovieSoftSkin {
  /** One particle's skin binding and its limits. */
  export interface IParticle {
    /**
     * Row-major particle index; `0 <= particle < columns * rows`, and not an
     * anchor's.
     */
    particle: number;

    /** One to four weights on distinct bones, summing to 1. */
    weights: IWeight[];

    /**
     * How far the particle may move from its skinned position, metres; not
     * negative. `0` holds it exactly there, and `Infinity` leaves only the back
     * stop.
     */
    maxDistance: number;

    /**
     * The sphere behind the skinned surface the particle is kept out of, or
     * null or absent for none. It needs a skinned triangle around the particle
     * to give its normal, and it has no effect when `distance` is not below
     * `maxDistance`.
     */
    backStop?: IBackStop | null;
  }

  /** One bone's share of a particle's skinned position. */
  export interface IWeight {
    /** Humanoid bone of the skin's actor. */
    bone: AutoMovieHumanoidBone;

    /**
     * Share of the blend, in `(0, 1]`.
     *
     * @exclusiveMinimum 0
     * @maximum 1
     */
    weight: number;
  }

  /** The back-stop sphere behind one skinned particle. */
  export interface IBackStop {
    /**
     * How far behind the skinned position the sphere's surface begins, along
     * the negative normal, metres; not negative. `0` keeps the particle in
     * front of the skinned surface.
     */
    distance: number;

    /**
     * The sphere's radius, metres; positive. A large radius approximates the
     * tangent plane, as Jolt's default of 40 m does; a small one approximates a
     * rounded limb.
     */
    radius: number;
  }
}
