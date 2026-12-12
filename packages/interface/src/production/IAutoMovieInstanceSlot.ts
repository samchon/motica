import type { IAutoMovieQuaternion } from "../geometry/IAutoMovieQuaternion";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/** One exactly regenerated member of a non-formation instance set. */
export interface IAutoMovieInstanceSlot {
  /** Zero-based deterministic slot index. */
  slot: number;

  /** Compiler-owned stable instance id. */
  node: string;

  /** Id of the model group this member draws. */
  model: string;

  /** Selected prototype id; `default` when the set declares no prototypes. */
  prototype: string;

  /** Compiler-derived world position in meters. */
  position: IAutoMovieVector3;

  /** Compiler-derived world-space heading in degrees. */
  facingDeg: number;

  /**
   * Positive sampled uniform scale; `scale3` is the scale placement uses.
   *
   * @exclusiveMinimum 0
   */
  scale: number;

  /**
   * World rotation placement uses: the set's heading composed with the slot's
   * explicit or seeded rotation, or the heading alone when the set varies
   * none.
   */
  rotation: IAutoMovieQuaternion;

  /**
   * Local-axis scale placement uses: explicit, seeded from the set's `scale3`
   * variation, or `scale` on every axis when the set has neither.
   */
  scale3: IAutoMovieVector3;

  /** Explicit or seeded visibility; `true` when the set declares neither. */
  visible: boolean;

  /** Selected exact sRGB palette value. */
  palette: string;

  /** Seed-derived numeric traits keyed by declared name. */
  traits: Record<string, number>;
}
