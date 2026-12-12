import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeEquineGait } from "../../animals/AutoMovieArchetypeEquineGait";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import { prepareTimingQuadrupedGaitArchetype } from "../quadruped-gait/prepareTimingQuadrupedGaitArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { EQUINE_GAIT_GAITS } from "./EQUINE_GAIT_GAITS";
import { EQUINE_GAIT_PHASES } from "./EQUINE_GAIT_PHASES";
import { EQUINE_GAIT_REFERENCE } from "./EQUINE_GAIT_REFERENCE";
import { EQUINE_GAIT_TABLE } from "./EQUINE_GAIT_TABLE";
import { EQUINE_GAIT_WARMBLOOD } from "./EQUINE_GAIT_WARMBLOOD";
import { createEquineGaitTable } from "./createEquineGaitTable";

describe("createEquineGaitTable", (): void => {
  test("builds the table the single owner stores and publishes once", (): void => {
    assert.equal(AutoMovieArchetypeEquineGait.TABLE, EQUINE_GAIT_TABLE);
    assert.deepEqual(createEquineGaitTable(), EQUINE_GAIT_TABLE);
  });

  test("orders the measured gaits slowest first and keeps the explicit-only gaits out of that order", (): void => {
    const table = createEquineGaitTable();
    assert.deepEqual(table.order, EQUINE_GAIT_GAITS);
    assert.deepEqual(table.explicit, ["passage", "piaffe", "reinBack"]);
    assert.equal(table.backward, "reinBack");
    assert.equal(table.reference, EQUINE_GAIT_REFERENCE);
  });

  test("reduces both collected gaits to one shared clock by dynamic similarity", (): void => {
    const gaits = createEquineGaitTable().gaits;
    assert.ok(gaits.passage !== undefined && gaits.piaffe !== undefined);
    assert.equal(gaits.passage.rows, gaits.piaffe.rows);
    const dressage: number = Math.sqrt(EQUINE_GAIT_WARMBLOOD / EQUINE_GAIT_REFERENCE);
    const [piaffe, passage] = gaits.passage.rows;
    assert.ok(piaffe !== undefined && passage !== undefined);
    assert.ok(Math.abs(piaffe.speed - 0.37 / 1.11 / dressage) <= 1e-12);
    assert.ok(Math.abs(passage.speed - 1.67 / 1.09 / dressage) <= 1e-12);
    assert.deepEqual(gaits.passage.phases, { leftFore: 0, rightFore: 0.5, leftHind: 0.47, rightHind: 0.97 });
    assert.deepEqual(gaits.piaffe.phases, EQUINE_GAIT_PHASES.trot);
  });

  // Work-count guard on the prepared-data model of ozz-animation
  // `src/animation/runtime/sampling_job.cc:SamplingJob::Run`: preparation reads
  // the gait table once; repeated, reversed, shuffled and interleaved sampling
  // reads incur zero further table or row lookups.
  test("reads the prepared equine gait table once at preparation and zero times during sampling", (): void => {
    let tableReads: number = 0;
    let gaitReads: number = 0;
    const raw: AutoMovieArchetypeQuadrupedGait.ITable = EQUINE_GAIT_TABLE;
    const counted: AutoMovieArchetypeQuadrupedGait.ClockSource = {
      archetype: "horse",
      get table(): AutoMovieArchetypeQuadrupedGait.ITable {
        tableReads++;
        return {
          ...raw,
          get gaits(): AutoMovieArchetypeQuadrupedGait.ITable["gaits"] {
            gaitReads++;
            return raw.gaits;
          },
        };
      },
    };
    const walk: AutoMovieArchetypeQuadrupedGait.TimingReader = requireArchetypeFixture(
      prepareTimingQuadrupedGaitArchetype(counted, "walk", 0, EQUINE_GAIT_REFERENCE),
    );
    const trot: AutoMovieArchetypeQuadrupedGait.TimingReader = requireArchetypeFixture(
      prepareTimingQuadrupedGaitArchetype(counted, "trot", 0, EQUINE_GAIT_REFERENCE),
    );
    const afterPrepareTableReads: number = tableReads;
    const afterPrepareGaitReads: number = gaitReads;
    assert.equal(afterPrepareGaitReads, 2);

    const walkSpeeds: readonly number[] = [1.4, 1.7, 1.55, 1.7, 1.4];
    const trotSpeeds: readonly number[] = [3.0, 4.5, 3.8, 4.5, 3.0];
    for (let i: number = 0; i < walkSpeeds.length; ++i) {
      const w: AutoMovieArchetypeQuadrupedGait.ITiming = requireArchetypeFixture(walk(walkSpeeds[i]!));
      const t: AutoMovieArchetypeQuadrupedGait.ITiming = requireArchetypeFixture(trot(trotSpeeds[walkSpeeds.length - 1 - i]!));
      assert.ok(w.stride > 0 && t.stride > 0);
    }
    assert.equal(tableReads, afterPrepareTableReads);
    assert.equal(gaitReads, afterPrepareGaitReads);
  });
});
