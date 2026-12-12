import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import { QUADRUPED_GAIT_LIMBS } from "./QUADRUPED_GAIT_LIMBS";
import { EQUINE_GAIT_FOLLOW } from "../equine-animation-data/EQUINE_GAIT_FOLLOW";
import { EQUINE_GAIT_TABLE } from "../equine-animation-data/EQUINE_GAIT_TABLE";
import { OX_BODY_MEASURES } from "../quadruped-anatomy/OX_BODY_MEASURES";
import { OX_WALK_FORE_DUTY } from "./OX_WALK_FORE_DUTY";
import { OX_WALK_FORE_PHASE } from "./OX_WALK_FORE_PHASE";
import { OX_WALK_HIND_DUTY } from "./OX_WALK_HIND_DUTY";
import { OX_WALK_OPPOSITE_FORE_PHASE } from "./OX_WALK_OPPOSITE_FORE_PHASE";
import { OX_WALK_STRIDE } from "./OX_WALK_STRIDE";

/*
 * An ox walk with one observed species-specific speed and clock.
 *
 * Catavitello, Ivanenko and Lacquaniti (2018), eLife 7:e38190, Table 1 and
 * Figure 2–figure supplement 2 source data B/C/D, observed two Bos taurus at
 * 0.71 m/s, with six hindlimb and five forelimb strides. D supplies the mean
 * period in seconds; C supplies fore/hind stance percentages; B gives the two
 * fore touchdown delays relative to the camera-facing hindlimb.
 * https://doi.org/10.7554/eLife.38190
 * https://cdn.elifesciences.org/articles/38190/elife-38190-fig2-figsupp2-data1-v2.zip
 *
 * The original readme names every variable. Each MATLAB table has explicit
 * species row names; B/C/D have 36/48/54 rows, so their row numbers differ. The
 * stance seconds below are a representative period times its reported fraction,
 * not separately reported mean stance times. Source means first average
 * strides, then animals. No stride SD is supplied in these tables; zero
 * deviation declares an authored deterministic clock, not zero variance.
 *
 * Assign the camera-facing pair to model left and rebase its fore contact to
 * zero. Both observed fore delays are retained. The opposite hind contact is
 * authored at half a stride because the source describes roughly symmetric
 * gaits but publishes no separate contralateral-hind phase here. The gait
 * cohort is distinct from the Kathani body reference. Absolute scaling
 * preserves the observed clock without inventing a shared experimental height.
 * Horse fold, clearance, bob and top-joint follow are explicit construction
 * proxies. Neck nod is authored zero; faster ox gaits and a continuous speed
 * range remain unsupported by this walking point.
 */
/**
 * The observed walk point; zero timing spread is an authored deterministic
 * choice.
 */
export const OX_GAIT_TABLE: AutoMovieArchetypeQuadrupedGait.ITable = {
  limbs: QUADRUPED_GAIT_LIMBS,
  order: ["walk"],
  gaits: {
    walk: {
      ...EQUINE_GAIT_TABLE.gaits.walk!,
      nod: { range: 0, timing: "support" },
      phases: {
        leftFore: 0,
        rightFore: OX_WALK_OPPOSITE_FORE_PHASE - OX_WALK_FORE_PHASE,
        leftHind: 1 - OX_WALK_FORE_PHASE,
        rightHind: 0.5 - OX_WALK_FORE_PHASE,
      },
      rows: [
        {
          speed: 0.71,
          stride: OX_WALK_STRIDE,
          deviation: 0,
          stance: OX_WALK_STRIDE * OX_WALK_FORE_DUTY,
          hindStance: OX_WALK_STRIDE * OX_WALK_HIND_DUTY,
        },
      ],
    },
  },
  reference: OX_BODY_MEASURES.withers,
  scaling: "absolute",
  hysteresis: 0,
  follow: EQUINE_GAIT_FOLLOW,
};
