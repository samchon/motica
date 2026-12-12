import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import { QUADRUPED_GAIT_LIMBS } from "./QUADRUPED_GAIT_LIMBS";
import { EQUINE_GAIT_FOLLOW } from "../equine-animation-data/EQUINE_GAIT_FOLLOW";
import { EQUINE_GAIT_TABLE } from "../equine-animation-data/EQUINE_GAIT_TABLE";
import { CAT_BODY_REFERENCE } from "../quadruped-anatomy/CAT_BODY_REFERENCE";
import { CAT_WALK_FORE_LAG } from "./CAT_WALK_FORE_LAG";
import { CAT_WALK_STRIDE } from "./CAT_WALK_STRIDE";

/*
 * The representative overground level walk of an adult domestic cat.
 *
 * Verdugo et al. 2013 (https://doi.org/10.1186/1746-6148-9-129), Table 3,
 * reports a 0.80 ± 0.09 s male fore stride at a cohort mean of 0.63 m/s, with
 * separately averaged fore and hind stance fractions of 59.51% and 54.87%. Both
 * fractions use the one representative clock here. Published hind stride
 * duration and independent absolute stance means are separate observations. The
 * measured trial window does not establish a speed response.
 *
 * Audet et al. 2026 (https://doi.org/10.1152/jn.00240.2026) report mean
 * overground same-side fore contact 20.60% of a cycle after hind contact across
 * speeds. Use half-cycle left/right symmetry and rebase to left fore. Farrell
 * et al. 2015 (https://doi.org/10.1152/jn.00510.2014), Figure 3, observes
 * alternating two- and three-paw support during unconstrained walking. Borrowed
 * fold, lift, bob and top-joint follow are construction proxies. Head rotation
 * is unanimated. The source clocks and body come from separate groups and are
 * used without stature scaling.
 */
/**
 * Level walking at the measured mean speed in metres per second, with
 * separate diagonal touchdown phases and fore and hind support fractions.
 */
export const CAT_GAIT_TABLE: AutoMovieArchetypeQuadrupedGait.ITable = {
  limbs: QUADRUPED_GAIT_LIMBS,
  order: ["walk"],
  gaits: {
    walk: {
      ...EQUINE_GAIT_TABLE.gaits.walk!,
      nod: { range: 0, timing: "support" },
      phases: {
        leftFore: 0,
        rightFore: 0.5,
        leftHind: 1 - CAT_WALK_FORE_LAG,
        rightHind: 0.5 - CAT_WALK_FORE_LAG,
      },
      rows: [
        {
          speed: 0.63,
          stride: CAT_WALK_STRIDE,
          deviation: 0.09,
          stance: CAT_WALK_STRIDE * 0.5951,
          hindStance: CAT_WALK_STRIDE * 0.5487,
        },
      ],
    },
  },
  reference: CAT_BODY_REFERENCE.withers,
  scaling: "absolute",
  hysteresis: 0,
  follow: EQUINE_GAIT_FOLLOW,
};
