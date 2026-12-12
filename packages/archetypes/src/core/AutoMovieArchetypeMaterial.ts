import type { AutoMovieAcousticMaterial } from "@automovie/interface";

import { MATERIAL_ELERT } from "../internal/physical-properties/MATERIAL_ELERT";
import { MATERIAL_OPENSTAX } from "../internal/physical-properties/MATERIAL_OPENSTAX";
import { admitMaterialArchetype } from "../internal/physical-properties/admitMaterialArchetype";
import { frictionMaterialArchetype } from "../internal/physical-properties/frictionMaterialArchetype";
import { restitutionMaterialArchetype } from "../internal/physical-properties/restitutionMaterialArchetype";
import type { AutoMovieArchetype } from "./AutoMovieArchetype";

/**
 * Resolves physical material names, measured friction and authored restitution.
 *
 * Friction is a property of an admitted pair. Normal restitution defaults to
 * unknown. An author can supply a finite ratio for the intended contact. Use
 * the separate restitution catalogue to inspect specimen measurements.
 */
export namespace AutoMovieArchetypeMaterial {
  /**
   * The physical material a model or surface declares. It selects the friction
   * pairs in `FRICTION` and the struck sound in `ACOUSTIC`.
   *
   * - `rubber`: natural or synthetic rubber, such as a tyre or a mat.
   * - `wood`: timber, plywood and other wood products.
   * - `steel`: steel and other ferrous structural metal.
   * - `leather`: tanned hide, such as a strap, a saddle or a glove.
   * - `teflon`: PTFE, the low-friction polymer.
   * - `sole`: the underside of a shoe.
   * - `hoof`: an animal's hoof or its horseshoe.
   * - `ice`: frozen water.
   * - `concrete`: cast concrete, mortar and grout.
   * - `asphalt`: road paving.
   * - `stone`: natural stone, such as granite or cobbles.
   * - `brick`: fired clay brick.
   * - `glass`: glass.
   * - `ceramic`: fired ceramic, such as porcelain or tile.
   * - `plastic`: moulded polymer other than PTFE.
   * - `paper`: paper and card.
   * - `fabric`: woven or knitted cloth.
   * - `foam`: soft cellular padding.
   * - `skin`: the skin of a living body, such as a quadruped's coat.
   * - `wax`: wax, such as a candle.
   * - `food`: edible matter.
   * - `aluminium`: aluminium and its alloys.
   * - `lead`: lead.
   * - `iron`: cast or wrought iron.
   * - `composite`: an actually mixed construction, whose producer declares how it
   *   sounds.
   * - `felt`: pressed fibre felt, such as a tennis ball's cover.
   */
  export type Kind =
    | "rubber"
    | "wood"
    | "steel"
    | "leather"
    | "teflon"
    | "sole"
    | "hoof"
    | "ice"
    | "concrete"
    | "asphalt"
    | "stone"
    | "brick"
    | "glass"
    | "ceramic"
    | "plastic"
    | "paper"
    | "fabric"
    | "foam"
    | "skin"
    | "wax"
    | "food"
    | "aluminium"
    | "lead"
    | "iron"
    | "composite"
    | "felt";

  /** The dimensionless coefficients and source conditions for one pair. */
  export interface IFriction {
    /** Static coefficient or range. The source describes any estimate. */
    readonly static: number | readonly [number, number];

    /** Dimensionless kinetic coefficient or range; null when unmeasured. */
    readonly kinetic: number | readonly [number, number] | null;

    /** The publication and the conditions represented by this pair. */
    readonly source: string;
  }

  /** Immutable cited friction pairs keyed by their sorted material names. */
  export const FRICTION: Readonly<Record<string, IFriction>> = {
    "concrete/felt": {
      static: 0.65,
      kinetic: [0.61, 0.65],
      source:
        "ITF Approved Tennis Balls, Classified Court Surfaces & Recognised Courts: Court Pace Rating = 100(1 - mu) + 150(0.81 - e), Category 3 (medium) 35 to 39, so a tennis ball's felt sliding on a medium hard court has mu 0.61 to 0.65 at the reference e = 0.81. The rating measures sliding during the bounce; no static value is published, so the static coefficient is the largest sliding value, 0.65, the least a static coefficient can be since it is never below the kinetic one (provisional).",
    },
    "concrete/rubber": {
      static: 1,
      kinetic: 0.7,
      source: `${MATERIAL_OPENSTAX}: rubber on dry concrete`,
    },
    "wood/wood": {
      static: 0.5,
      kinetic: 0.3,
      source: `${MATERIAL_OPENSTAX}: wood on wood`,
    },
    "steel/wood": {
      static: 0.5,
      kinetic: 0.3,
      source: `${MATERIAL_OPENSTAX}: metal on wood`,
    },
    "steel/steel": {
      static: 0.6,
      kinetic: 0.3,
      source: `${MATERIAL_OPENSTAX}: steel on steel, dry`,
    },
    "steel/teflon": {
      static: 0.04,
      kinetic: 0.04,
      source: `${MATERIAL_OPENSTAX}: Teflon on steel`,
    },
    "sole/wood": {
      static: 0.9,
      kinetic: 0.7,
      source: `${MATERIAL_OPENSTAX}: shoes on wood`,
    },
    "ice/sole": {
      static: 0.1,
      kinetic: 0.05,
      source: `${MATERIAL_OPENSTAX}: shoes on ice`,
    },
    "ice/ice": {
      static: 0.1,
      kinetic: 0.03,
      source: `${MATERIAL_OPENSTAX}: ice on ice`,
    },
    "ice/steel": {
      static: 0.04,
      kinetic: 0.02,
      source: `${MATERIAL_OPENSTAX}: steel on ice`,
    },
    "asphalt/rubber": {
      static: [0.84, 0.98],
      kinetic: 0.72,
      source: `${MATERIAL_ELERT}: car tyre on asphalt, after the American Journal of Physics (https://doi.org/10.1119/1.1321812)`,
    },
    "concrete/hoof": {
      static: 0.48,
      kinetic: 0.47,
      source: `${MATERIAL_ELERT}: horseshoe on concrete (https://doi.org/10.1017/S1478061506617234)`,
    },
    "asphalt/hoof": {
      static: 0.44,
      kinetic: 0.42,
      source: `${MATERIAL_ELERT}: horseshoe on asphalt (https://doi.org/10.1017/S1478061506617234)`,
    },
    "hoof/stone": {
      static: 0.42,
      kinetic: 0.38,
      source: `${MATERIAL_ELERT}: horseshoe on cobblestone (https://doi.org/10.1017/S1478061506617234)`,
    },
    "hoof/rubber": {
      static: 0.68,
      kinetic: 0.67,
      source: `${MATERIAL_ELERT}: horseshoe on rubber (https://doi.org/10.1017/S1478061506617234)`,
    },
    "steel/stone": {
      static: [0.3, 0.7],
      kinetic: null,
      source: `${MATERIAL_ELERT}: iron on stone, after the Handbook of Chemistry and Physics, 8th edition (1920)`,
    },
    "brick/wood": {
      static: 0.6,
      kinetic: null,
      source: `${MATERIAL_ELERT}: wood on brick, after the Handbook of Chemistry and Physics, 8th edition (1920)`,
    },
    "stone/wood": {
      static: 0.4,
      kinetic: null,
      source: `${MATERIAL_ELERT}: wood on stone, after W. J. M. Rankine, A Manual of Applied Mechanics (1858)`,
    },
    "leather/steel": {
      static: 0.56,
      kinetic: null,
      source: `${MATERIAL_ELERT}: leather on metals, after the Handbook of Chemistry and Physics, 8th edition (1920)`,
    },
    "concrete/wood": {
      static: [0.61, 0.88],
      kinetic: null,
      source:
        "Araki, Lee, Endo, Yoshida and Uetani 2009, AIJ Journal of Technology and Design 15(30):405-409, case D, eq. (4): hinoki on an untreated concrete block, 0.88 at the first loading and 0.61 at the second (https://www.jstage.jst.go.jp/article/aijt/15/30/15_30_405/_pdf/-char/ja)",
    },
    "concrete/steel": {
      static: 0.52,
      kinetic: 0.46,
      source:
        "static: Ikenaga et al. 2008, Proceedings of the 14th World Conference on Earthquake Engineering, section 2.2, mill-scale steel on non-shrink mortar, with Rabbat and Russell 1985 (ASCE Journal of Structural Engineering 111(3):505, read at its abstract only, 0.57 to 0.70) as corroboration; kinetic: Gomez, Kanvinde and Deierlein 2011, AISC Engineering Journal Q4, Table 1, sliding after the bond breaks (https://ej.aisc.org/index.php/engj/article/download/1021/1020). Both primaries measure steel on grout or mortar, not on bare concrete",
    },
    "concrete/stone": {
      static: 0.57,
      kinetic: 0.53,
      source:
        "Badika et al. 2022, Applied Sciences 12:5643 (https://doi.org/10.3390/app12115643), p. 6: a smooth saw-cut granite-concrete interface, peak friction angle 29.7 degrees and residual 27.9 degrees, their tangents, bonding negligible per the authors. It is a cast interface tested in direct shear at 0.5 to 1.5 MPa normal stress, not a loose stone on a slab; a stone resting under its own weight sees far lower stress, so the row is the best measured analogue, not an exact match",
    },
    "leather/wood": {
      static: [0.27, 0.38],
      kinetic: null,
      source: `${MATERIAL_ELERT}: leather on wood, after the Handbook of Chemistry and Physics, 8th edition (1920)`,
    },
  };

  /**
   * Requires a recognized physical material name.
   *
   * @param material The producer's physical reference material.
   * @param archetype The producer named by a refusal.
   * @returns The physical material or, for a missing or unknown name,
   *   the finding with the available material names.
   */
  export function admit(material: Kind | undefined, archetype: string): AutoMovieArchetype.IAdmission<Kind> {
    return admitMaterialArchetype(material, archetype);
  }

  /**
   * The acoustic class each homogeneous physical material sounds as when
   * struck, or null for `composite`, whose class its producer declares.
   *
   * Metals ring as `metal` and masonry, ceramic and paving as `stone`. Ice and
   * glass are stiff, brittle and lightly damped, so ice rings as `glass`.
   * Teflon, hoof keratin and moulded polymers share the polymer's low wave
   * speed and moderate damping of `plastic`. Every pliant or fibrous material
   * damps its own waves within a period and sounds as `soft`.
   */
  export const ACOUSTIC: Readonly<
    Record<Kind, AutoMovieAcousticMaterial | null>
  > = {
    rubber: "soft",
    wood: "wood",
    steel: "metal",
    leather: "soft",
    teflon: "plastic",
    sole: "soft",
    hoof: "plastic",
    ice: "glass",
    concrete: "stone",
    asphalt: "stone",
    stone: "stone",
    brick: "stone",
    glass: "glass",
    ceramic: "stone",
    plastic: "plastic",
    paper: "soft",
    fabric: "soft",
    foam: "soft",
    skin: "soft",
    wax: "soft",
    food: "soft",
    aluminium: "metal",
    lead: "metal",
    iron: "metal",
    composite: null,
    felt: "soft",
  };

  /**
   * Accepts a finite normal restitution ratio or returns null for omission.
   *
   * The caller chooses the applicable ratio. The material name identifies a
   * refusal and leaves the ratio unknown when the caller omits it.
   *
   * @param material The admitted physical material, named in a refusal.
   * @param explicit An authored normal speed ratio; absence means unknown.
   * @param archetype The producer named by invalid-coefficient refusals.
   * @returns The declared ratio from zero through one, or null when absent.
   * The failure reports these input findings. When an explicit ratio lies outside
   *   zero through one.
   */
  export function restitution(
    material: Kind,
    explicit: number | undefined,
    archetype: string,
  ): AutoMovieArchetype.IAdmission<number | null> {
    return restitutionMaterialArchetype(material, explicit, archetype);
  }

  /**
   * Finds the catalogued friction for two surfaces in either order.
   *
   * @param a One physical surface.
   * @param b The other physical surface.
   * @param archetype The producer named by an unsupported-pair refusal.
   * @returns The borrowed immutable coefficients and their source conditions.
   * The failure reports these input findings. When the catalogue lacks that pair.
   */
  export function friction(a: Kind, b: Kind, archetype: string): AutoMovieArchetype.IAdmission<IFriction> {
    return frictionMaterialArchetype(a, b, archetype);
  }

  // Freeze nested ranges and rows as well as the catalogue itself: these
  // measured constants are borrowed by every producer and part query.
  for (const row of Object.values(FRICTION)) {
    // Freezing a bare number is a no-op, so only ranges are changed.
    Object.freeze(row.static);
    if (row.kinetic !== null) Object.freeze(row.kinetic);
    Object.freeze(row);
  }

  Object.freeze(FRICTION);
}
