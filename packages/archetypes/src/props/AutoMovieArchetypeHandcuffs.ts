import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { HANDCUFFS_BANDS } from "../internal/wearable-geometry/HANDCUFFS_BANDS";
import { HANDCUFFS_MODELS } from "../internal/wearable-geometry/HANDCUFFS_MODELS";
import { HANDCUFFS_UNITS } from "../internal/wearable-geometry/HANDCUFFS_UNITS";
import { createHandcuffsArchetype } from "../internal/wearable-geometry/createHandcuffsArchetype";

/** Constructs a pair of chain handcuffs. */
export namespace AutoMovieArchetypeHandcuffs {
  /**
   * A pair of chain handcuffs lying flat, both cuffs closed: two rigid rings,
   * each a double strand and a single strand that swings on a pivot into the
   * lock box, joined box to box by their chain along `X`.
   *
   * The worn cuff lies at `-X` and the linked cuff at `+X`, each ring round
   * the vertical `Y`, its double strand on the `-Z` side and its single strand
   * on the `+Z` side, the chain's middle over the origin. The lock boxes stand
   * on Y = 0.
   *
   * @param params The model, the cuffs' closed inside perimeter and the scene
   *   identifier.
   * @param seed Draws the model when it is not given and the perimeter when it
   *   is free; absent, the `700C` closed to the middle of its ratchet's range.
   * @returns The admitted model or independent authored input findings.chain grip.

   */
  export function create(
    params: AutoMovieArchetypeHandcuffs.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeHandcuffs.Affordance,
    AutoMovieArchetypeHandcuffs.Dimension
  > {
    return createHandcuffsArchetype(params, seed);
  }

  /**
   * The affordance ids:
   *
   * - `wear`: the worn cuff's wrist socket, on the inner face midway along its
   *   double strand, `+Y` toward the ring's centre (into the wrist it closes
   *   on) and `+X` round the ring toward the lock box and the chain; the ring's
   *   axis, the forearm's line, is the frame's `Z`. A binding lays this socket
   *   on the wrist (`bindPartner`'s `point`).
   * - `linkedWear`: the linked cuff's wrist socket, the mirror of `wear`, for
   *   the other wrist the chain binds.
   * - `swing`, `linkedSwing`: each cuff's single strand on its pivot, a hinge
   *   about the ring's axis. The rest closes it into the lock box at the drawn
   *   perimeter; a positive travel swings it out, away from the double strand,
   *   to 180° at the widest opening.
   * - `hold`: the chain at its middle, `+X` along it, a power grip round the
   *   links; any turn about the chain is the same grasp.
   */
  export type Affordance =
    | "wear"
    | "linkedWear"
    | "swing"
    | "linkedSwing"
    | "hold";

  /**
   * The dimensions, metres unless stated:
   *
   * - `perimeter`: each closed cuff's inside perimeter, the wrist it holds.
   * - `chain`: the chain's free length between the lock boxes, the most the
   *   two wrists may separate, a binding's `slack`.
   * - `length`: the pair's overall length along `X`.
   * - `mass`: kilograms.
   */
  export type Dimension = "perimeter" | "chain" | "length" | "mass";

  /** Each dimension's unit, which its band and any model's figure share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = HANDCUFFS_UNITS;

  /**
   * Peerless chain handcuffs, each picked whole:
   *
   * - `700C`: the Model 700C, its cuffs joined by a short chain; the default.
   * - `700C-6X`: the Model 700C-6X, its extended chain.
   */
  export type Model = "700C" | "700C-6X";

  /**
   * Each model's chain and mass, metres and kilograms, the default first.
   * Retailers list the 700C at 10 oz and 9.3 in at most overall
   * (https://gideontactical.com/Peerless-Model-700C-Chain-Handcuffs), and the
   * 700C-6X at 10.5 oz and 12.5 in at most overall
   * (https://www.opticsplanet.com/peerless-handcuff-700c-6x-extended-chainlink-security-handcuff.html)
   * with 5.5 in between the cuffs
   * (https://www.copquest.com/peerless-handcuffs-model-700c-6x-chain-link-handcuff_19-3002.htm).
   * The 700C-6X's two cuffs therefore take 7 in at their widest, which leaves
   * the 700C 2.3 in of chain. A listing of an unnamed Peerless chain cuff
   * gives 8.9 in overall (https://curtisblueline.com/peerless-chain-link-handcuff),
   * the 730C Superlite's figure; the 700C-named listing, which the Model 750
   * on the same cuffs repeats, is taken.
   */
  export const MODELS: Readonly<
    Record<Model, Readonly<Record<"chain" | "mass", number>>>
  > = HANDCUFFS_MODELS;

  /** The parameters: the model, and the perimeter fixed inside its band. */
  export interface IParams extends Partial<Record<"perimeter", number>> {
    /** The scene identifier, `handcuffs` when absent. */
    id?: string;

    /** The Peerless model; drawn from the seed when absent. */
    model?: Model;
  }

  /** The band of the closed inside perimeter. */
  export const BANDS: Readonly<Record<"perimeter", IAutoMovieArchetypeBand>> =
    HANDCUFFS_BANDS;
}
