import { HUMAN_MOUTH_PRIOR_ARCH_POWER } from "../internal/head/mouth-prior/HUMAN_MOUTH_PRIOR_ARCH_POWER";
import { HUMAN_MOUTH_PRIOR_BUCCAL_OVERJET } from "../internal/head/mouth-prior/HUMAN_MOUTH_PRIOR_BUCCAL_OVERJET";
import { HUMAN_MOUTH_PRIOR_DISPLAY_FEMININE } from "../internal/head/mouth-prior/HUMAN_MOUTH_PRIOR_DISPLAY_FEMININE";
import { HUMAN_MOUTH_PRIOR_DISPLAY_MASCULINE } from "../internal/head/mouth-prior/HUMAN_MOUTH_PRIOR_DISPLAY_MASCULINE";
import { HUMAN_MOUTH_PRIOR_GINGIVA } from "../internal/head/mouth-prior/HUMAN_MOUTH_PRIOR_GINGIVA";
import { HUMAN_MOUTH_PRIOR_INTERMOLAR } from "../internal/head/mouth-prior/HUMAN_MOUTH_PRIOR_INTERMOLAR";
import { HUMAN_MOUTH_PRIOR_LIP_THICKNESS } from "../internal/head/mouth-prior/HUMAN_MOUTH_PRIOR_LIP_THICKNESS";
import { HUMAN_MOUTH_PRIOR_LOWER } from "../internal/head/mouth-prior/HUMAN_MOUTH_PRIOR_LOWER";
import { HUMAN_MOUTH_PRIOR_MUCOSA } from "../internal/head/mouth-prior/HUMAN_MOUTH_PRIOR_MUCOSA";
import { HUMAN_MOUTH_PRIOR_OCCLUSAL_CANT } from "../internal/head/mouth-prior/HUMAN_MOUTH_PRIOR_OCCLUSAL_CANT";
import { HUMAN_MOUTH_PRIOR_OVERBITE } from "../internal/head/mouth-prior/HUMAN_MOUTH_PRIOR_OVERBITE";
import { HUMAN_MOUTH_PRIOR_OVERJET } from "../internal/head/mouth-prior/HUMAN_MOUTH_PRIOR_OVERJET";
import { HUMAN_MOUTH_PRIOR_UPPER } from "../internal/head/mouth-prior/HUMAN_MOUTH_PRIOR_UPPER";

/**
 * Published anatomy the mouth's interior is generated from, shared by every
 * person. Lengths are millimetres of an adult; a person's own head sets where
 * they stand, never their size, because the permanent teeth vary little
 * between adults and do not grow with stature.
 *
 * - Teeth: crown dimensions of the permanent dentition from the standard table
 *   of Wheeler's Dental Anatomy (Nelson and Ash, Wheeler's Dental Anatomy,
 *   Physiology and Occlusion, 9th ed., 2010, Table 1-1), central incisor to
 *   second molar of one quadrant. Third molars are left out, as they are often
 *   absent or unerupted.
 * - Arch: teeth stand side by side along the beta-function arch of Braun et
 *   al. (1998, Angle Orthod 68:29-36), whose width is set so that the first
 *   molars' mesiobuccal cusps stand the adult intermolar width apart.
 * - Occlusion: overjet and overbite of a normal occlusion, about 2 to 3 mm
 *   each (Proffit, Contemporary Orthodontics, 6th ed., ch. 1); the occlusal
 *   plane rises backward from the Frankfort plane by Downs' mean cant (Downs
 *   1948, Am J Orthod 34:812-840).
 * - Lips over the teeth: the upper incisal edge shows below the upper lip at
 *   rest by 3.40 mm in women and 1.91 mm in men (Vig and Brundo 1978, J
 *   Prosthet Dent 39:502-504); the soft tissue over the upper incisors is
 *   about 13 to 15 mm thick at the vermilion (Holdaway 1983, Am J Orthod
 *   84:1-28).
 */
export namespace AutoMovieHumanMouthPrior {
  /** Maxillary quadrant, central incisor first (Wheeler Table 1-1). */
  export const UPPER = HUMAN_MOUTH_PRIOR_UPPER;

  /** Mandibular quadrant, central incisor first (Wheeler Table 1-1). */
  export const LOWER = HUMAN_MOUTH_PRIOR_LOWER;

  /**
   * Distance between the maxillary first molars' mesiobuccal cusp tips of
   * adults, about 52 to 55 mm in the arch-width norms orthodontics uses
   * (the adult series of Bishara et al. 1997, Am J Orthod Dentofacial Orthop
   * 111:401-409, whose tables were not read here); the middle of that range.
   * The arch's intercanine width follows from it and the teeth, and the mouth
   * test reads it against the same norms' 33 to 35 mm.
   */
  export const INTERMOLAR = HUMAN_MOUTH_PRIOR_INTERMOLAR;

  /** Beta-function exponent of the arch (Braun et al. 1998). */
  export const ARCH_POWER = HUMAN_MOUTH_PRIOR_ARCH_POWER;

  /** Horizontal overlap of the upper incisors over the lower, mm. */
  export const OVERJET = HUMAN_MOUTH_PRIOR_OVERJET;

  /** Vertical overlap of the upper incisors over the lower, mm. */
  export const OVERBITE = HUMAN_MOUTH_PRIOR_OVERBITE;

  /**
   * How far the upper buccal cusps stand outside the lower ones at the
   * molars, mm: half a molar's buccolingual depth less the overjet's share,
   * so the lower buccal cusps sit in the upper central fossae.
   */
  export const BUCCAL_OVERJET = HUMAN_MOUTH_PRIOR_BUCCAL_OVERJET;

  /** Rise of the occlusal plane backward from the Frankfort plane, degrees (Downs 1948). */
  export const OCCLUSAL_CANT = HUMAN_MOUTH_PRIOR_OCCLUSAL_CANT;

  /** Upper incisal edge below the upper lip at rest, women, mm (Vig and Brundo 1978). */
  export const DISPLAY_FEMININE = HUMAN_MOUTH_PRIOR_DISPLAY_FEMININE;

  /** Upper incisal edge below the upper lip at rest, men, mm (Vig and Brundo 1978). */
  export const DISPLAY_MASCULINE = HUMAN_MOUTH_PRIOR_DISPLAY_MASCULINE;

  /** Soft tissue over the upper incisors' labial faces at the vermilion, mm (Holdaway 1983). */
  export const LIP_THICKNESS = HUMAN_MOUTH_PRIOR_LIP_THICKNESS;

  /**
   * Gum over a tooth's neck, mm: the free gingiva rises about 1 mm over the
   * cervical line and the attached gingiva some 3 to 5 mm beyond it before
   * the vestibule turns (Lindhe, Clinical Periodontology and Implant
   * Dentistry, ch. 1).
   */
  export const GINGIVA = HUMAN_MOUTH_PRIOR_GINGIVA;

  /** Clearance of the lining outside the teeth and gums, mm: the mucosa's own thickness. */
  export const MUCOSA = HUMAN_MOUTH_PRIOR_MUCOSA;
}
