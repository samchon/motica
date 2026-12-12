import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createStageBladePropArchetype } from "../internal/seeded-parameters/createStageBladePropArchetype";
import { AutoMovieArchetypeStageFencingProp } from "./AutoMovieArchetypeStageFencingProp";
import { AutoMovieArchetypeStagePracticeSwordProp } from "./AutoMovieArchetypeStagePracticeSwordProp";
import { AutoMovieArchetypeStageTwoHandedSwordProp } from "./AutoMovieArchetypeStageTwoHandedSwordProp";

/** Constructs the stage blade prop archetype from its recipe. */
export namespace AutoMovieArchetypeStageBladeProp {
  /**
   * A digital padded blade silhouette for sport or theatrical staging. The handle
   * starts at the origin and the broad rounded end points along +Y. The color
   * bands identify the visual ends of the inert shaft. The point and, on the
   * cutting silhouettes, the edge of the striking part are the contact regions a
   * touch or a strike reads.
   *
   * @param params The silhouette, scene id, and optional overall length in
   *   metres.
   * @param seed The optional draw seed.
   * @returns The admitted screen prop or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeStageBladeProp.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageBladeProp.Affordance,
    AutoMovieArchetypeStageBladeProp.Dimension
  > {
    return createStageBladePropArchetype(params, seed);
  }

  /* Authoring controls for the padded blade silhouette. */
  /** The canonical factories for saved kinds, read after the catalogue loads. */
  export const PRODUCERS = {
    get foil(): typeof AutoMovieArchetypeStageFencingProp.create {
      return AutoMovieArchetypeStageFencingProp.create;
    },
    get epee(): typeof AutoMovieArchetypeStageFencingProp.create {
      return AutoMovieArchetypeStageFencingProp.create;
    },
    get sabre(): typeof AutoMovieArchetypeStageFencingProp.create {
      return AutoMovieArchetypeStageFencingProp.create;
    },
    get shinai(): typeof AutoMovieArchetypeStagePracticeSwordProp.create {
      return AutoMovieArchetypeStagePracticeSwordProp.create;
    },
    get longsword(): typeof AutoMovieArchetypeStageTwoHandedSwordProp.create {
      return AutoMovieArchetypeStageTwoHandedSwordProp.create;
    },
  } satisfies Readonly<Record<Kind, unknown>>;

  /** Ordered silhouette names in the digital prop catalogue. */
  export const KINDS: readonly Kind[] = [
    "foil",
    "epee",
    "sabre",
    "shinai",
    "longsword",
  ];

  /** A foil, épée, sabre, shinai or longsword display silhouette. */
  export type Kind = "foil" | "epee" | "sabre" | "shinai" | "longsword";

  /**
   * The affordance ids:
   *
   * - `grip`: the shaft handle for posing the performer, approached from `-Z`.
   * - `point`: the tip of the end cap, facing along `+Y`, the contact a thrust or
   *   a touch is read from.
   * - `edge`: on a sabre and a shinai only, the striking part's edge on the `+Z`
   *   side, facing `+Z`, as long as that part.
   */
  export type Affordance = "grip" | "point" | "edge";

  /** Length in metres along the prop's +Y axis. */
  export type Dimension = "length";

  /** A stage silhouette, optional size and model identity. */
  export interface IParams {
    /** The padded silhouette. */
    kind: Kind;

    /** Scene-unique model id. */
    id?: string;

    /** Overall length in metres. Defaults to the selected silhouette's length. */
    length?: number;
  }
}
