import type { IAutoMovieVector3 } from "@automovie/interface";

import { splitFractureArchetype } from "../internal/physical-properties/splitFractureArchetype";
import type { AutoMovieArchetype } from "./AutoMovieArchetype";

/**
 * How an archetype breaks: the sets of its parts a hit breaks off as fragments,
 * and what is left.
 *
 * A producer declares its fragment sets (`AutoMovieArchetypeBuilder.fracture`),
 * each a group of its own parts that leaves as one fragment, and a calibrated
 * `contact.fracture` energy. At or above it, each set becomes an archetype
 * carrying its parts' masses, declared static contacts, wholly departing
 * articulations and their riding contacts. The remainder keeps the other parts
 * and contacts; a partly surviving articulation binds only its surviving parts.
 * References to a carrier or driver in another piece are detached. Pieces use
 * authored neutral coordinates, not the current displayed pose: removing a
 * coupling can reset its nonzero default travel. No piece breaks again.
 * Fragments share momentum with common velocity p/M, the minimum-energy
 * allocation at fixed momentum, without an invented spread. This is not a
 * complete collision or fracture-work model. The same archetype and hit always
 * break the same way.
 */
export namespace AutoMovieArchetypeFracture {
  /** One fragment set: the parts that break off together. */
  export interface ISet {
    /** The fragment's id, unique among the archetype's sets. */
    id: string;

    /** The parts it carries away, by part id. */
    parts: readonly string[];

    /**
     * Static contacts on these parts, such as a bottle's body grip.
     * Articulations whose complete bound-part list belongs to the set, and
     * zero-part contacts riding them (or following them without a carrier),
     * transfer automatically. A declared contact cannot bind parts outside this
     * set; cross-piece rides/follows are detached in authored neutral
     * coordinates. Absent, no additional static contacts.
     */
    affordances?: readonly string[];
  }

  /** A hit on an archetype. */
  export interface IHit {
    /** The hit's finite nonnegative energy, joules. */
    energy: number;

    /**
     * The hit's finite-component momentum, kilogram metres per second, in the
     * archetype's space.
     */
    momentum: IAutoMovieVector3;
  }

  /** What a hit leaves of an archetype. */
  export interface IBroken<Id extends string, Dimension extends string> {
    /**
     * What stays, its parts and the affordances on them; null when every part
     * broke off.
     */
    remainder: AutoMovieArchetype.IProps<Id, Dimension> | null;

    /** Each fragment, its parts and mass, and the velocity it leaves with. */
    fragments: readonly IFragment<Dimension, Id>[];
  }

  /** One fragment's rest record and the velocity it leaves with. */
  export interface IFragment<
    Dimension extends string,
    Id extends string = never,
  > {
    /** The set's id. */
    id: string;

    /**
     * Its parts, mass and transferred contacts, in authored neutral
     * coordinates.
     */
    props: AutoMovieArchetype.IProps<Id, Dimension>;

    /** The velocity it leaves with, metres per second, in the archetype's space. */
    velocity: IAutoMovieVector3;
  }

  /**
   * What a hit leaves of an archetype, as archetypes: what
   * `AutoMovieArchetype.broken` returns.
   */
  export interface IPieces<Id extends string, Dimension extends string> {
    /** What stays; null when every part broke off. */
    remainder: AutoMovieArchetype<Id, Dimension> | null;

    /** Each fragment as an archetype, with its velocity. */
    fragments: IPiece<Dimension, Id>[];
  }

  /** One fragment as an archetype, and the velocity it leaves with. */
  export interface IPiece<Dimension extends string, Id extends string = never> {
    /** The set's id. */
    id: string;

    /**
     * The fragment with transferred contacts; detached couplings reset to
     * authored neutral coordinates.
     */
    archetype: AutoMovieArchetype<Id, Dimension>;

    /** The velocity it leaves with, metres per second, in the archetype's space. */
    velocity: IAutoMovieVector3;
  }

  /**
   * Split an archetype's rest record by a hit.
   *
   * @param rest The archetype's rest record.
   * @param hit The hit.
   * @returns The remainder and fragments with independently owned velocity
   *   records, or null when no sets or no calibrated threshold are declared, or
   *   the hit is below that threshold.
   * The failure reports these input findings. When the hit energy is negative, the
   *   threshold is not positive, departing mass is not positive or overflows
   *   its velocity, or the supplied energy cannot carry the fragment momentum.
   */
  export function split<Id extends string, Dimension extends string>(
    rest: AutoMovieArchetype.IProps<Id, Dimension>,
    hit: IHit,
  ): AutoMovieArchetype.IAdmission<IBroken<Id, Dimension> | null> {
    return splitFractureArchetype(rest, hit);
  }
}
