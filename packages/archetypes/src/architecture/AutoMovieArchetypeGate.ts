import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { GATE_BANDS } from "../internal/building-openings/GATE_BANDS";
import { GATE_PASSAGES } from "../internal/building-openings/GATE_PASSAGES";
import { GATE_UNITS } from "../internal/building-openings/GATE_UNITS";
import { createGateArchetype } from "../internal/building-openings/createGateArchetype";

/** Constructs a static turnstile or speed-gate proxy with an alignment aperture. */
export namespace AutoMovieArchetypeGate {
  /**
   * Build a turnstile with one cabinet and an arm, or a speed gate with opposed
   * cabinets and two wings.
   *
   * The floor-level `passage` records the nominal lane span. The `top` surface
   * occupies the `-X` cabinet at its measured height.
   *
   * @param params Required gate kind, optional lane selection and scene ID, and
   *   applicable dimensions. The default ID is `gate`.
   * @param seed Numeric seed for omitted settings. Omission uses lane `457` for
   *   a turnstile or `615` for a speed gate and the band midpoints.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeGate.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeGate.Affordance,
    AutoMovieArchetypeGate.Dimension
  > {
    return createGateArchetype(params, seed);
  }

  /** Selects a one-cabinet `turnstile` or two-cabinet `speedGate`. */
  export type Kind = "turnstile" | "speedGate";

  /** The admitted gate kinds in turnstile then speed-gate order. */
  export const KINDS: readonly Kind[] = ["turnstile", "speedGate"];

  /**
   * Width labels in millimetres. Turnstiles use `457`, `508` or `559` and speed
   * gates use `615` or `915`.
   */
  export type Passage = "457" | "508" | "559" | "615" | "915";

  /** Catalogue nominal lane spans recorded in metres by kind and width label. */
  export const PASSAGES: Readonly<
    Record<
      Kind,
      Readonly<
        Partial<Record<Passage, Readonly<Partial<Record<Dimension, number>>>>>
      >
    >
  > = GATE_PASSAGES;

  /** Floor-level nominal `passage` aperture and `top` of the cabinet at `-X`. */
  export type Affordance = "passage" | "top";

  /**
   * Lane span, cabinet width, height and length, barrier height and turnstile
   * arm reach and diameter in metres. Mass is in kilograms.
   */
  export type Dimension =
    | "passage"
    | "width"
    | "height"
    | "length"
    | "barrier"
    | "reach"
    | "arm"
    | "mass";

  /** Metres for physical gate dimensions and kilograms for mass. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = GATE_UNITS;

  /**
   * Required gate kind, optional lane and scene ID, and dimensions applicable
   * to that kind.
   */
  export interface IParams extends Partial<
    Record<Exclude<Dimension, "passage">, number>
  > {
    /** Selects the cabinet and barrier arrangement and its measurement bands. */
    kind: Kind;

    /** Selects a nominal lane width from the chosen kind's catalogue. */
    lane?: Passage;

    /** Scene object ID, defaulting to `gate`. */
    id?: string;
  }

  /**
   * Free dimensions by gate kind. The lane width comes from the catalogue
   * selection.
   */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = GATE_BANDS;
}
