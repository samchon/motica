import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import { QUADRUPED_GAIT_LIMBS } from "./QUADRUPED_GAIT_LIMBS";
import { EQUINE_GAIT_FOLLOW } from "../equine-animation-data/EQUINE_GAIT_FOLLOW";
import { EQUINE_GAIT_TABLE } from "../equine-animation-data/EQUINE_GAIT_TABLE";
import { DEER_COHORTS_DEFAULT } from "../quadruped-anatomy/DEER_COHORTS_DEFAULT";
import { DEER_COHORTS_MEASURES } from "../quadruped-anatomy/DEER_COHORTS_MEASURES";
import { DEER_WALK_FORE_DUTY } from "./DEER_WALK_FORE_DUTY";
import { DEER_WALK_FORE_PHASE } from "./DEER_WALK_FORE_PHASE";
import { DEER_WALK_HIND_DUTY } from "./DEER_WALK_HIND_DUTY";
import { DEER_WALK_OPPOSITE_FORE_PHASE } from "./DEER_WALK_OPPOSITE_FORE_PHASE";
import { DEER_WALK_STRIDE } from "./DEER_WALK_STRIDE";

/*
 * An observed sika walking clock, with explicit construction-only pose data.
 *
 * Catavitello, Ivanenko and Lacquaniti (2018), eLife 7:e38190, Table 1 and
 * Figure 2–figure supplement 2 source data B/C/D, recorded three sika deer
 * freely walking in Nara, Japan, at 0.78 m/s: six hindlimb and six forelimb
 * strides. Published numerical tables were joined by Cervusnippon row name,
 * because B/C/D have different row populations and ordering.
 * https://doi.org/10.7554/eLife.38190
 * https://cdn.elifesciences.org/articles/38190/elife-38190-fig2-figsupp2-data1-v2.zip
 *
 * D gives the mean stride period in seconds, C the fore/hind stance
 * percentages, and B both fore onsets relative to the camera-facing hindlimb.
 * The stance seconds below combine that common representative period and each
 * reported fraction; they are not directly reported mean stance times. Values
 * are averaged over strides then animals. Unreported stride SD is left unknown:
 * zero deviation means authored deterministic variation.
 *
 * The camera-facing side is assigned to model left and its fore onset rebased
 * to zero. Both measured fore delays are preserved; the opposite hind contact
 * is authored half a stride later under the paper's roughly symmetric walk
 * description. The Boso body reference and the Nara timing observations come
 * from separate populations. Absolute timing leaves the observed clock
 * unscaled. Fold, lift, bob and top-joint follow remain named horse
 * construction proxies, and nod is authored zero. A sika's faster rotary gallop
 * needs independent timing and phase data; this walking-only table does not
 * substitute the horse's transverse gallop.
 */
/**
 * One measured walking point with no invented faster-gait clock or stride
 * spread.
 */
export const DEER_GAIT_TABLE: AutoMovieArchetypeQuadrupedGait.ITable = {
  limbs: QUADRUPED_GAIT_LIMBS,
  order: ["walk"],
  gaits: {
    walk: {
      ...EQUINE_GAIT_TABLE.gaits.walk!,
      nod: { range: 0, timing: "support" },
      phases: {
        leftFore: 0,
        rightFore: DEER_WALK_OPPOSITE_FORE_PHASE - DEER_WALK_FORE_PHASE,
        leftHind: 1 - DEER_WALK_FORE_PHASE,
        rightHind: 0.5 - DEER_WALK_FORE_PHASE,
      },
      rows: [
        {
          speed: 0.78,
          stride: DEER_WALK_STRIDE,
          deviation: 0,
          stance: DEER_WALK_STRIDE * DEER_WALK_FORE_DUTY,
          hindStance: DEER_WALK_STRIDE * DEER_WALK_HIND_DUTY,
        },
      ],
    },
  },
  reference: DEER_COHORTS_MEASURES[DEER_COHORTS_DEFAULT].withers,
  scaling: "absolute",
  hysteresis: 0,
  follow: EQUINE_GAIT_FOLLOW,
};
