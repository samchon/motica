import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { DEER_ANTLERS } from "../internal/quadruped-anatomy/DEER_ANTLERS";
import { DEER_CONSTRUCTION } from "../internal/quadruped-anatomy/DEER_CONSTRUCTION";
import type { DeerCohortsName } from "../internal/quadruped-anatomy/DeerCohortsName";
import { createDeerArchetype } from "../internal/quadruped-anatomy/createDeerArchetype";
import type { CreateCohortQuadrupedAffordance } from "../internal/quadruped-placement/CreateCohortQuadrupedAffordance";
import type { ICreateCohortQuadrupedParams as IcreateCohortQuadrupedParams } from "../internal/quadruped-placement/ICreateCohortQuadrupedParams";
import { type AutoMovieArchetypeQuadrupedBody } from "./AutoMovieArchetypeQuadrupedBody";

/** Public operations for Auto Movie Archetype Deer. */
export namespace AutoMovieArchetypeDeer {
  /**
   * A coarse adult Boso sika reference with sex-matched controls and male
   * antlers.
   *
   * Body and antler means come from the 1995 study's October 1992/1993 sample,
   * with different trait counts. The skeletal controls use the older animals in
   * the 1997 skull/limb study; these are not paired specimens. The main-beam
   * base disk is seated inside the head capsule. Source tip width remains the
   * coarse beam-axis tip spacing; the finite tube ends do not reconstruct the
   * measured antler's outer tip surfaces.
   *
   * @param params Optional fixed adult cohort, authored mass, antler presence,
   *   timing coordinate and lead.
   * @param seed Without a fixed cohort, draws whole adult references uniformly;
   *   seedless construction retains the male reference. An explicit antler
   *   request admits only the sourced male reference.
   * @returns The deer or independent findings for its cohort, antlers, mass, timing and lead.
   */
  export function create(
    params: AutoMovieArchetypeDeer.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    CreateCohortQuadrupedAffordance,
    AutoMovieArchetypeQuadrupedBody.Dimension
  > {
    return createDeerArchetype(params, seed);
  }

  /**
   * Explicit previous adult-male reference; its bare mass still comes from the
   * source row.
   */
  export const REFERENCE: Readonly<Required<Pick<IParams, "cohort">>> = {
    cohort: "boso-adult-male",
  };

  /**
   * Bare reference mass may be omitted; authored equipment requires explicit
   * complete mass.
   */
  export interface IParams extends IcreateCohortQuadrupedParams {
    /**
     * Fix male4+ or female2+; seeded omission draws adults and equipment must
     * fit the whole unfixed palette.
     */
    cohort?: DeerCohortsName;

    /** Optional complete kilograms; the bare cohort mean when absent. */
    mass?: number;
    /**
     * Male antlers default on for males and off for females; true with an
     * explicit female cohort is refused.
     */
    antlers?: boolean;
  }

  /**
   * Ochiai and Asada 1995, Chiba 3(2):223-232, Table 7, printed p. 227 (PDF p.
   * 5): Boso males age four or more, measured in October 1992/1993. Table 1
   * gives 24 deer for each antler trait; left/right lengths and base diameters
   * were averaged per deer. The curve length, tip-to-tip width and base ellipse
   * diameters below convert its centimetre means to metres. Curve length
   * follows the antler, not a straight root-to-tip distance.
   * http://www.chiba-muse.or.jp/NATURAL/cms/wp-content/uploads/2024/01/journal_03-2_11ochiai.pdf
   * The body study samples different trait counts. The separate 1997 skull and
   * limb references come from older animals.
   */
  export const ANTLERS: Readonly<IAntlers> = DEER_ANTLERS;

  /**
   * Authored tines per beam and their length/main-beam and radius/main-beam
   * ratios.
   */
  export const CONSTRUCTION: Readonly<IConstruction> = DEER_CONSTRUCTION;

  /** A mature Boso stag's measured antler sizes, the shape of `ANTLERS`. */
  export interface IAntlers {
    /** Curve length along the antler, not root to tip, metres. */
    curve: number;

    /** Tip-to-tip width, metres. */
    tipWidth: number;

    /** Long diameter of the base ellipse, metres. */
    baseLong: number;

    /** Short diameter of the base ellipse, metres. */
    baseShort: number;
  }

  /** The antlers' authored tine layout, the shape of `CONSTRUCTION`. */
  export interface IConstruction {
    /** How many tines branch from each main beam. */
    tines: number;

    /** Each tine's length over the main beam's length, a ratio. */
    tineLength: number;

    /** Each tine's radius over the main beam's radius, a ratio. */
    tineRadius: number;
  }
}
