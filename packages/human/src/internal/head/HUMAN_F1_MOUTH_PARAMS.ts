import { HUMAN_F1_TRUNK_LENGTH_NECK } from "../trunk/f1-trunk-length/HUMAN_F1_TRUNK_LENGTH_NECK";
import type { IHumanMouthConstructionParams } from "./mouth-construction/IHumanMouthConstructionParams";

/**
 * Specimen parameter preset for F1's mouth.
 *
 * Basis and provisional status:
 * - `sex` reads F1 as feminine: F1 carries breasts, and its nasal prior is
 *   the female one (`AutoMovieHumanF1FacePriors.ALAR_WALL_FEMALE_MM`).
 * - `mentonStationMm` is F1's neck front, where the trunk's front leaves the
 *   throat for the chin (`AutoMovieHumanF1TrunkLength.NECK`).
 * - The valley's 16 places, its 6 mm search, the sac's 0.25 mm step, its 0.8
 *   shoulder (a cavity squarer than an ellipse, as MetaHuman Ada's lining is
 *   seen in section behind the vestibule), its 2 mm dome clearance, dome
 *   shares and 2 mm arch step (under a third of a premolar's width), the
 *   port's 32 rails and 64 columns, and the parts' 0.5 mm step (also the
 *   band's row step) and 0.05 mm chord are `Own` sampling choices, checked
 *   on F1 by the realized fissure's watertight rim and folds.
 * - The port's collar reaches 3.2 mm: F1's host skin, a loft whose sections
 *   run across the lips' contact line, fills their groove with a valley
 *   whose sides turn convex up to 2.6 mm out (the upper lip's, at the
 *   midline; 0.9 mm on the lower lip). Its first ring at 0.15 mm is the
 *   rims' quadratic into the crease, and its rings step about 0.3 mm beyond,
 *   the host's own row pitch. Both are `Own` sampling choices.
 */
export const HUMAN_F1_MOUTH_PARAMS: IHumanMouthConstructionParams = {
  sex: 1,
  mentonStationMm: HUMAN_F1_TRUNK_LENGTH_NECK.front,
  contactSamples: 16,
  valleyReachMm: 6,
  sac: {
    stepMm: 0.25,
    shoulder: 0.8,
    domeClearanceMm: 2,
    domeShares: [1, 0.7, 0.5, 0.35, 0.25, 0.16, 0.1, 0.06, 0.03, 0.012],
    archStepMm: 2,
    order: 32,
    samples: 128,
  },
  port: { rails: 32, columns: 64, collarMm: [0.15, 0.3, 0.5, 0.75, 1.05, 1.4, 1.8, 2.25, 2.7, 3.2] },
  partStepMm: 0.5,
  partChordMm: 0.05,
};
