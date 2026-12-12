import type { IAutoMovieGaitTable } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import { QUADRUPED_GAIT_LIMBS } from "../quadruped-gait/QUADRUPED_GAIT_LIMBS";
import { EQUINE_GAIT_FOLLOW } from "./EQUINE_GAIT_FOLLOW";
import { EQUINE_GAIT_FROUDE } from "./EQUINE_GAIT_FROUDE";
import { EQUINE_GAIT_GAITS } from "./EQUINE_GAIT_GAITS";
import { EQUINE_GAIT_GALLOP } from "./EQUINE_GAIT_GALLOP";
import { EQUINE_GAIT_HYSTERESIS } from "./EQUINE_GAIT_HYSTERESIS";
import { EQUINE_GAIT_PHASES } from "./EQUINE_GAIT_PHASES";
import { EQUINE_GAIT_REFERENCE } from "./EQUINE_GAIT_REFERENCE";
import { EQUINE_GAIT_WARMBLOOD } from "./EQUINE_GAIT_WARMBLOOD";
import { gatherEquineGait } from "./gatherEquineGait";

/**
 * The horse's gait table, built once: walk to trot at `FROUDE`, trot to canter
 * at `GALLOP` for the horse's mass, and canter to gallop at the middle of the
 * two gaits' overlapping measured ranges. Passage and piaffe are explicit-only
 * and collected out of the trot, and the rein-back is the explicit-only
 * backward gait.
 *
 * @returns The gait table.
 */
export function createEquineGaitTable(): AutoMovieArchetypeQuadrupedGait.ITable {
  /*
   * Reduction of the dressage horses' clocks to `REFERENCE` by the table's own
   * dynamic similarity: their heights are not reported, so the warmblood
   * `WARMBLOOD` height stands for them, provisional.
   */
  const DRESSAGE: number = Math.sqrt(
    EQUINE_GAIT_WARMBLOOD / EQUINE_GAIT_REFERENCE,
  );

  /*
   * The collected diagonal gaits' shared clock rows, reduced to `REFERENCE` by
   * `DRESSAGE`. Piaffe: stride 1.11 s (SD 0.10) and stride length 0.37 m, so
   * 0.333 m/s; passage: stride 1.09 s (SD 0.14) and 1.67 m, so 1.532 m/s; both
   * the means of four Grand Prix horses (Andersson 2020, Kinematic gait
   * analysis of horses performing piaffe, passage and extended trot, SLU, Table
   * 1, https://stud.epsilon.slu.se/15818/). Piaffe stance 0.60 s fore and 0.65
   * s hind (Clayton and Hobbs 2021, Animals 11:436, Table 1, seven horses).
   * Passage stance is derived from its 52 ms aerial phase (Clayton 1997, as
   * Clayton and Hobbs 2019 report it, Animals 9:763,
   * https://doi.org/10.3390/ani9100763): two equal diagonal stances fill the
   * stride less two suspensions, (1.09 - 2 × 0.052) / 2 = 0.493 s. The speeds
   * between the two rows interpolate the measured piaffe and passage, the
   * continuum a horse passes through in their transitions.
   */
  const COLLECTED: readonly IAutoMovieGaitTable.IRow[] = [
    {
      speed: 0.37 / 1.11 / DRESSAGE,
      stride: 1.11 / DRESSAGE,
      deviation: 0.1 / DRESSAGE,
      stance: 0.6 / DRESSAGE,
      hindStance: 0.65 / DRESSAGE,
    },
    {
      speed: 1.67 / 1.09 / DRESSAGE,
      stride: 1.09 / DRESSAGE,
      deviation: 0.14 / DRESSAGE,
      stance: 0.493 / DRESSAGE,
      hindStance: 0.493 / DRESSAGE,
    },
  ];

  /*
   * One collected diagonal gait: the shared `COLLECTED` clock, the trot's
   * carriage, fold and lift ranges, and the FEI hoof heights. The FEI's
   * guideline (as Clayton and Hobbs 2019 quote it) raises the fore toe level
   * with the middle of the supporting fore cannon and the hind toe just above
   * the fetlock in both passage and piaffe, so the elevation is 0.5 fore and 0
   * hind along the cannon.
   * @param phases When each hoof lands, from the left fore's landing.
   * @returns The gait.
   */
  function collected(
    phases: Readonly<Record<AutoMovieArchetypeQuadrupedBody.Limb, number>>,
  ): AutoMovieArchetypeQuadrupedGait.IGait {
    return {
      ...gatherEquineGait("trot", "bob"),
      rows: COLLECTED,
      phases,
      elevation: { fore: 0.5, hind: 0 },
    };
  }

  return {
    limbs: QUADRUPED_GAIT_LIMBS,
    order: EQUINE_GAIT_GAITS,
    explicit: ["passage", "piaffe", "reinBack"],
    backward: "reinBack",
    collected: { passage: "trot", piaffe: "trot" },
    gaits: {
      walk: gatherEquineGait("walk", "support"),
      trot: gatherEquineGait("trot", "bob", {
        type: "froude",
        froude: EQUINE_GAIT_FROUDE,
      }),
      canter: gatherEquineGait("canter", "lead", {
        type: "mass",
        ...EQUINE_GAIT_GALLOP,
      }),
      gallop: gatherEquineGait("gallop", "lead", { type: "overlap" }),
      passage: collected({
        leftFore: 0,
        rightFore: 0.5,
        leftHind: 0.47,
        rightHind: 0.97,
      }),
      piaffe: collected(EQUINE_GAIT_PHASES.trot),
      reinBack: {
        ...gatherEquineGait("walk", "support"),
        phases: EQUINE_GAIT_PHASES.trot,
      },
    },
    reference: EQUINE_GAIT_REFERENCE,
    hysteresis: EQUINE_GAIT_HYSTERESIS,
    follow: EQUINE_GAIT_FOLLOW,
  };
}
