import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import { BIN_UNITS } from "../internal/mounted-fixtures/BIN_UNITS";
import { createBinArchetype } from "../internal/mounted-fixtures/createBinArchetype";
import { BIN_MODELS } from "../internal/street-fixtures/BIN_MODELS";

/** Constructs the bin archetype from its recipe. */
export namespace AutoMovieArchetypeBin {
  /**
   * A waste container standing on the ground: a two-wheeled bin or a front-load
   * dumpster.
   *
   * Each stands on `y = 0` with its front toward `+Z` and its lid hinged along
   * its back top edge. It is one of its maker's two models read, whole: the
   * model given, or one drawn from the seed. A wheeled bin is its body, its lid
   * and two wheels at its back's foot; `handle` is the bar behind its body by
   * the sheet's difference of total and bin depth, at the bin's height, where
   * it is gripped to tip the bin onto its wheels and haul it. A dumpster is its
   * body, narrower at the base than at the lid, under a lid level at its mean
   * height. `lid` is the lid's hinge on both; it states no travel, since no
   * source read gives how far a lid opens. `front` is the front face a person
   * pushes.
   *
   * A dumpster rests on its steel body: steel on concrete
   * (`AutoMovieArchetypeFriction`).
   *
   * @param params The kind, and the model if the author fixes it.
   * @param seed The seed that draws the model when it is not given; absent, the
   *   kind's first.
   * @returns The container or a finding for a kind or catalogue model.
   */
  export function create(
    params: AutoMovieArchetypeBin.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeBin.Affordance,
    AutoMovieArchetypeBin.Dimension
  > {
    return createBinArchetype(params, seed);
  }

  /* The bin's companion types and constants. */
  /**
   * The kinds of container:
   *
   * - `wheelieBin`: a two-wheeled bin with a haul handle behind its body.
   * - `dumpster`: a front-load dumpster, narrower at the base than at the lid.
   */
  export type Kind = "wheelieBin" | "dumpster";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["wheelieBin", "dumpster"];

  /**
   * The affordance ids:
   *
   * - `lid`: the lid's hinge along the back top edge, its axis along `-X`.
   * - `front`: the front face, pushed to move the container.
   * - `handle`: a wheeled bin's handle behind its back, a bar.
   */
  export type Affordance = "lid" | "front" | "handle";

  /**
   * The models read, each picked whole:
   *
   * - `240L`, `360L`: SULO's 240 and 360 litre wheeled bins, for the `wheelieBin`
   *   kind.
   * - `2yd`, `3yd`: Wastequip's 2 and 3 cubic yard front-load containers, for the
   *   `dumpster` kind.
   */
  export type Model = "240L" | "360L" | "2yd" | "3yd";

  /**
   * The dimensions, each its model's, metres unless stated: `width`, `depth`
   * and `height`, a wheeled bin's body's or a dumpster's length across the
   * front, depth at the lid and height at the front; `top`, a wheeled bin's
   * height with its lid or a dumpster's height at the back; `reach`, a wheeled
   * bin's depth with its handle or a dumpster's depth at the base; `handle`, a
   * wheeled bin's handle width; `wheel`, a wheeled bin's wheels' diameter;
   * `mass`, kilograms. A dumpster has no `handle` or `wheel`.
   */
  export type Dimension =
    | "width"
    | "depth"
    | "height"
    | "top"
    | "reach"
    | "handle"
    | "wheel"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = BIN_UNITS;

  /** Each kind's models with their figures, its default first. */
  export const MODELS: typeof BIN_MODELS =
    BIN_MODELS;

  /** The parameters: the kind, and the model if fixed. */
  export type IParams = IWheelieBinParams | IDumpsterParams;

  /** A wheelie bin with one of its litre-rated models. */
  export interface IWheelieBinParams extends ISharedParams {
    /** Selects a two-wheeled kerbside wheelie bin. */
    kind: "wheelieBin";

    /** The litre-rated model; drawn from the seed when absent. */
    model?: "240L" | "360L";
  }

  /** A dumpster with one of its cubic-yard models. */
  export interface IDumpsterParams extends ISharedParams {
    /** Selects a dumpster, the large lidded skip. */
    kind: "dumpster";

    /** The cubic-yard model; drawn from the seed when absent. */
    model?: "2yd" | "3yd";
  }

  /** The parameters both kinds of container share. */
  interface ISharedParams {
    /** Which container. */
    kind: Kind;

    /** Which of the kind's models; drawn from the seed when absent. */
    model?: Model;

    /** The model's id, unique in a scene; `bin` when absent. */
    id?: string;
  }
}
