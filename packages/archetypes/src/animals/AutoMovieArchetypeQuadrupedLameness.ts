import type {
  IAutoMovieModelPart,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IEquinePitchTilt } from "../internal/equine-body-placement/IEquinePitchTilt";
import { headQuadrupedLamenessArchetype } from "../internal/equine-body-placement/headQuadrupedLamenessArchetype";
import { pelvisQuadrupedLamenessArchetype } from "../internal/equine-body-placement/pelvisQuadrupedLamenessArchetype";
import { prepareQuadrupedLamenessArchetype } from "../internal/equine-body-placement/prepareQuadrupedLamenessArchetype";
import type { IQuadrupedStridePlanPlan } from "../internal/quadruped-gait/IQuadrupedStridePlanPlan";
import type { AutoMovieArchetypeQuadruped } from "./AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedBody } from "./AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedGait } from "./AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";

/**
 * An authored forelimb or hindlimb lameness at the walk or trot: the head and
 * pelvis movement asymmetry of a lame horse.
 *
 * Rhodin et al. 2018 (Vertical movement symmetry of the withers in horses with
 * induced forelimb and hindlimb lameness at trot, Equine Vet J 50:818,
 * https://pmc.ncbi.nlm.nih.gov/articles/PMC6175082/) describe the pattern this
 * follows:
 *
 * - A lame forelimb shows as the head dropping less during that limb's stance
 *   (head asymmetry HDmin);
 * - A lame hindlimb shows as the pelvis dropping less during that limb's stance
 *   (PDmin), with the withers moving 0.55 mm toward the contralateral side per
 *   mm of PDmin;
 * - A compensatory head nod can mimic an ipsilateral forelimb lameness.
 *
 * A forelimb case nods the head up about the neck's root, peaking at the lame
 * fore's mid-stance. A hindlimb case pitches the trunk nose-down during the
 * lame hind's stance about the lateral axis that gives that withers-to-pelvis
 * ratio of −0.55. That pitch lowers the head too, by its lever ahead of the
 * axis; the head asymmetry the literature measures is the head's whole vertical
 * movement (a poll sensor), so a compensatory nod supplies only the measured
 * head asymmetry less that passive part. The grade's rows are in `head` and
 * `pelvis`. Its stance timing is left as the gait's: Rhodin et al. report no
 * stance-duration change.
 */
export namespace AutoMovieArchetypeQuadrupedLameness {
  /** The lameness grades. */
  export type Grade = "subtle" | "mild" | "moderate";

  /** An authored lameness. */
  export interface ILameness {
    /** The lame limb. */
    limb: AutoMovieArchetypeQuadrupedBody.Limb;
    /** How lame the limb is: `subtle`, `mild` or `moderate`. */
    grade: Grade;
    /** For a hindlimb, also nod the head as if the ipsilateral fore were lame. */
    compensation?: boolean;
  }

  /**
   * The head's vertical asymmetry of a forelimb grade, metres. The subtle grade
   * is Rhodin et al.'s 6 mm HDmin inclusion threshold; mild and moderate are
   * its double and quadruple, authored and provisional, because the paper
   * scores grades subjectively and reports no per-grade values.
   *
   * @param grade The grade.
   * @returns Metres.
   */
  export function head(grade: Grade): number {
    return headQuadrupedLamenessArchetype(grade);
  }

  /**
   * The pelvis's vertical asymmetry of a hindlimb grade, metres. The subtle
   * grade is Rhodin et al.'s 3 mm PDmin inclusion threshold; mild and moderate
   * are its double and quadruple, authored and provisional.
   *
   * @param grade The grade.
   * @returns Metres.
   */
  export function pelvis(grade: Grade): number {
    return pelvisQuadrupedLamenessArchetype(grade);
  }

  /** The head nod and trunk tilt of a lame stride at one phase. */
  export interface IOffset {
    /** Nod change, degrees, positive nose-down. */
    nod: number;
    /** Trunk tilt. */
    tilt: IEquinePitchTilt;
  }

  /** A prepared lameness for one animal's ride. */
  export type Offset = (
    strides: Pick<IQuadrupedStridePlanPlan, "landing" | "latest">,
    phase: number,
    timing: AutoMovieArchetypeQuadrupedGait.ITiming,
  ) => IOffset;

  /**
   * Admit a lameness and prepare its offsets from the animal's neutral
   * geometry.
   *
   * @param archetype The archetype name, for refusals.
   * @param lameness The authored lameness, if any.
   * @param legs The trajectory's legs.
   * @param fallback The gait an unnamed leg is checked as: the ride's gait,
   *   else the fastest it could reach.
   * @param parts The animal's neutral parts.
   * @param limbs The neutral limb chains.
   * @returns The offset reader, or undefined without a lameness.
   * The failure reports these input findings. For a gait other than walk or trot, an
   *   unknown grade or a malformed record.
   */
  export function prepare(
    archetype: string,
    lameness: ILameness | undefined,
    legs: readonly AutoMovieArchetypeQuadruped.IRideLeg[],
    fallback: AutoMovieArchetypeQuadrupedGait.Gait,
    parts: readonly IAutoMovieModelPart[],
    limbs: Readonly<
      Record<AutoMovieArchetypeQuadrupedBody.Limb, readonly IAutoMovieVector3[]>
    >,
  ): AutoMovieArchetype.IAdmission<Offset | undefined> {
    return prepareQuadrupedLamenessArchetype(
      archetype,
      lameness,
      legs,
      fallback,
      parts,
      limbs,
    );
  }
}
