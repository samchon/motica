import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createStageWeaponPropArchetype } from "../internal/seeded-parameters/createStageWeaponPropArchetype";
import { AutoMovieArchetypeStageHammerProp } from "./AutoMovieArchetypeStageHammerProp";
import { AutoMovieArchetypeStageLinkedProp } from "./AutoMovieArchetypeStageLinkedProp";
import { AutoMovieArchetypeStageMaceProp } from "./AutoMovieArchetypeStageMaceProp";
import { AutoMovieArchetypeStagePoleBladeProp } from "./AutoMovieArchetypeStagePoleBladeProp";
import { AutoMovieArchetypeStageShaftProp } from "./AutoMovieArchetypeStageShaftProp";

/** Constructs the stage weapon prop archetype from its recipe. */
export namespace AutoMovieArchetypeStageWeaponProp {
  /**
   * A digital stage prop with a padded silhouette. The mace has a round
   * ornament, the pike a narrow upright capsule, the shuo a wider elongated
   * oval, and the halberd a side ornament. Additional profiles provide blade
   * marks, an offset ornament, and a linked ornament with an authored hinge.
   * The model stands from the origin along +Y at rest. The round shaft's grip
   * is approached from -Z.
   *
   * @param params The outline, scene id and optional overall display height in
   *   metres.
   * @param seed A seed for the builder's draw session.
   * @returns The admitted screen prop or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeStageWeaponProp.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageWeaponProp.Affordance,
    AutoMovieArchetypeStageWeaponProp.Dimension
  > {
    return createStageWeaponPropArchetype(params, seed);
  }

  /* Authoring controls and affordance ids for the stage silhouettes. */
  /** The canonical factories for saved kinds, read after the catalogue loads. */
  export const PRODUCERS = {
    get mace(): typeof AutoMovieArchetypeStageMaceProp.create {
      return AutoMovieArchetypeStageMaceProp.create;
    },
    get pike(): typeof AutoMovieArchetypeStageShaftProp.create {
      return AutoMovieArchetypeStageShaftProp.create;
    },
    get shuo(): typeof AutoMovieArchetypeStageShaftProp.create {
      return AutoMovieArchetypeStageShaftProp.create;
    },
    get halberd(): typeof AutoMovieArchetypeStageShaftProp.create {
      return AutoMovieArchetypeStageShaftProp.create;
    },
    get longBlade(): typeof AutoMovieArchetypeStagePoleBladeProp.create {
      return AutoMovieArchetypeStagePoleBladeProp.create;
    },
    get crescentBlade(): typeof AutoMovieArchetypeStagePoleBladeProp.create {
      return AutoMovieArchetypeStagePoleBladeProp.create;
    },
    get sideBlade(): typeof AutoMovieArchetypeStagePoleBladeProp.create {
      return AutoMovieArchetypeStagePoleBladeProp.create;
    },
    get serpentBlade(): typeof AutoMovieArchetypeStagePoleBladeProp.create {
      return AutoMovieArchetypeStagePoleBladeProp.create;
    },
    get offsetHammer(): typeof AutoMovieArchetypeStageHammerProp.create {
      return AutoMovieArchetypeStageHammerProp.create;
    },
    get linked(): typeof AutoMovieArchetypeStageLinkedProp.create {
      return AutoMovieArchetypeStageLinkedProp.create;
    },
  } satisfies Readonly<Record<Kind, unknown>>;

  /**
   * The padded silhouette variants admitted by the factory and listed in the
   * catalogue.
   */
  export const KINDS: readonly Kind[] = [
    "mace",
    "pike",
    "shuo",
    "halberd",
    "longBlade",
    "crescentBlade",
    "sideBlade",
    "serpentBlade",
    "offsetHammer",
    "linked",
  ];

  /** The authored display silhouettes. */
  export type Kind =
    | "mace"
    | "pike"
    | "shuo"
    | "halberd"
    | "longBlade"
    | "crescentBlade"
    | "sideBlade"
    | "serpentBlade"
    | "offsetHammer"
    | "linked";

  /**
   * The affordance ids. Every form stands along `+Y` on its shaft's foot at the
   * origin, its silhouette in the `XY` plane; each kind builds the subset its
   * own producer lists:
   *
   * - `grip`: every form's hand grip at the shaft's middle, a handle one hand
   *   holds in a power grip round the shaft, at most 0.14 m long, with `+X` up
   *   the shaft and `+Y` toward `-Z`.
   * - `grip-lower`, `grip-upper`: a pole blade's two hand places at 0.3 and 0.7
   *   of the shaft's height, framed like `grip`.
   * - `shaft`: a pole blade's whole shaft, a bar both hands hold in a two-hand
   *   grip.
   * - `tip`: a pole blade's point at the form's top, a working surface whose `+Y`
   *   runs up along the form.
   * - `edge`: the middle of a pole blade's marked cutting edge on the outline's
   *   `+X` side, a working surface whose `+Y` is the edge's outward normal.
   * - `side-edge`: a side blade's ornament edge, framed like `edge`.
   * - `rear`: the back of a pole blade's marked edge cell on the outline's `-X`
   *   side, its `+Y` facing away from the edge, so a scene can tell the cutting
   *   side from the spine.
   * - `face`: an offset hammer's striking face on its block's `+X` side, 0.9 of
   *   the height up, its `+Y` along `+X`.
   * - `link`: a linked form's joint at the shaft's top, a hinge whose `+Y` axis
   *   points out of the silhouette along `+Z`, swinging the connector and
   *   ornament up to 180 degrees.
   * - `end`: a linked form's ornament top at the form's height, a working surface
   *   with `+Y` up at rest, riding `link`.
   */
  export type Affordance =
    | "grip"
    | "grip-lower"
    | "grip-upper"
    | "shaft"
    | "tip"
    | "edge"
    | "side-edge"
    | "rear"
    | "face"
    | "link"
    | "end";

  /** The overall display height in metres. */
  export type Dimension = "height";

  /** Stage outline, optional scale override, and scene identity. */
  export interface IParams {
    /** The padded outline. */
    kind: Kind;

    /** Scene-unique model id. */
    id?: string;

    /**
     * Overall display height in metres. Defaults to the outline's display
     * height.
     */
    height?: number;
  }
}
