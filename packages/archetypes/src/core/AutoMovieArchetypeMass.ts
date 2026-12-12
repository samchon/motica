import type {
  IAutoMovieModelPart,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import { aboutMassArchetype } from "../internal/physical-properties/aboutMassArchetype";
import { combineMassArchetype } from "../internal/physical-properties/combineMassArchetype";
import { ofMassArchetype } from "../internal/physical-properties/ofMassArchetype";
import { partsMassArchetype } from "../internal/physical-properties/partsMassArchetype";
import { visualOnlyMassArchetype } from "../internal/physical-properties/visualOnlyMassArchetype";
import type { AutoMovieArchetypeConvexCell } from "./AutoMovieArchetypeConvexCell";

/**
 * The mass properties of primitive or convex-cell parts under one total mass.
 *
 * Each part is a uniform solid whose share of the total mass is its volume
 * times a relative density, 1 unless the producer states another, so a hollow
 * or light part can weigh less than its outline suggests; a producer whose
 * segment masses are measured states each part's share instead. A producer
 * states the total mass from its cited band; the distribution follows from the
 * geometry, which is what lets a test compare the result with a published
 * balance point or moment of inertia instead of reading a copied number back.
 */
export namespace AutoMovieArchetypeMass {
  /**
   * The symmetric inertia tensor about the centre of mass, in the model's axes,
   * kg m squared.
   */
  export interface IInertia {
    /** Moment about the model's X axis through the centre of mass. */
    xx: number;

    /** Moment about the model's Y axis through the centre of mass. */
    yy: number;

    /** Moment about the model's Z axis through the centre of mass. */
    zz: number;

    /**
     * Product of inertia, the tensor's XY component (minus the integral of x y
     * dm).
     */
    xy: number;

    /** Product of inertia, the tensor's XZ component. */
    xz: number;

    /** Product of inertia, the tensor's YZ component. */
    yz: number;
  }

  /** The mass properties of a whole archetype. */
  export interface IProperties {
    /** Total mass, kilograms. */
    mass: number;

    /** Centre of mass in the model's space, metres. */
    centerOfMass: IAutoMovieVector3;

    /** Inertia about the centre of mass. */
    inertia: IInertia;
  }

  /**
   * The mass properties of parts under a total mass.
   *
   * @param parts The model's parts at rest; a part without volume (a plane)
   *   weighs nothing.
   * @param mass The finite positive total mass, kilograms.
   * @param density Finite positive relative densities by part id; 1 for a part
   *   not listed.
   * @param shares Finite nonnegative weights replacing volume times density;
   *   when used, every part should be listed. At least one solid must have
   *   positive weight.
   * @param cells Explicit convex cells by part id; omitted for primitive-only
   *   inputs. Each record must identify its visible geometry.
   * @returns The centre of mass and the inertia about it.
   * @throws {Error} For invalid mass, density, share or dimensions, no positive
   *   solid weight, or unrepresentable local/derived mass properties.
   */
  export function of(
    parts: readonly IAutoMovieModelPart[],
    mass: number,
    density: Readonly<Record<string, number>> | undefined = undefined,
    shares: Readonly<Record<string, number>> | undefined = undefined,
    cells: AutoMovieArchetypeConvexCell.Table | undefined = undefined,
  ): IProperties {
    return ofMassArchetype(parts, mass, density, shares, cells);
  }

  /**
   * Each part's own mass under a total mass, by the same weights `of` shares it
   * by.
   *
   * @param parts The model's parts at rest.
   * @param mass The total mass, kilograms.
   * @param density Relative densities by part id; 1 for a part not listed.
   * @param shares Finite nonnegative weights replacing volume times density, as
   *   `of` takes them.
   * @param cells Explicit convex cells bound to their visible parts, as of
   *   takes them.
   * @returns Each part's mass by id, kilograms; a part without solid volume
   *   weighs nothing, including an inventory with no solids.
   * @throws {Error} For invalid mass/weights/dimensions, solids with no
   *   positive weight or unrepresentable local properties.
   */
  export function parts(
    parts: readonly IAutoMovieModelPart[],
    mass: number,
    density: Readonly<Record<string, number>> | undefined = undefined,
    shares: Readonly<Record<string, number>> | undefined = undefined,
    cells: AutoMovieArchetypeConvexCell.Table | undefined = undefined,
  ): Record<string, number> {
    return partsMassArchetype(parts, mass, density, shares, cells);
  }

  /** A rigid body's mass properties placed in a common space. */
  export interface IPlaced {
    /** The body's mass properties in its own space. */
    properties: IProperties;

    /** Where its space sits in the common one. */
    placement: IPlacedPlacement;
  }

  /**
   * Where a body's own space sits in the common space: a rigid move with unit
   * scale.
   */
  export type IPlacedPlacement = {
    /** The body's origin in the common space, metres. */
    translation: IAutoMovieVector3;

    /** The unit quaternion that turns the body's axes into the common space. */
    rotation: IAutoMovieQuaternion;
  };

  /**
   * The mass properties of rigid bodies placed together, such as the members of
   * an assembly.
   *
   * @param bodies Each body's mass properties in its own space and its
   *   placement in the common space, with unit scale.
   * @returns The total mass, the common centre of mass and the inertia about
   *   it, in the common space.
   * @throws {Error} For an empty list, invalid source records or an
   *   unrepresentable total mass, placed centre or tensor.
   */
  export function combine(bodies: readonly IPlaced[]): IProperties {
    return combineMassArchetype(bodies);
  }

  /**
   * The refusal for the moment of a visual-only model.
   *
   * @param archetype The producer's name.
   * @returns The refusal to throw.
   */
  export function visualOnly(archetype: string): IAutoMovieArchetypeError {
    return visualOnlyMassArchetype(archetype);
  }

  /**
   * The moment of inertia about a line, such as the axis a bat is swung about
   * through the hands.
   *
   * @param properties The mass properties.
   * @param through A point of the line, in the model's space, metres.
   * @param direction The finite nonzero direction, normalized after
   *   largest-component scaling.
   * @returns The moment, kg m squared.
   * @throws {Error} For invalid mass properties, point or direction, or an
   *   unrepresentable line moment.
   */
  export function about(
    properties: IProperties,
    through: IAutoMovieVector3,
    direction: IAutoMovieVector3,
  ): number {
    return aboutMassArchetype(properties, through, direction);
  }
}
