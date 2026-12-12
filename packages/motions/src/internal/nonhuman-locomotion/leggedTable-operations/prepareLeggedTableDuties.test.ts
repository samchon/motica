import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieGaitTable } from "@automovie/interface";

import type { ILeggedTableReading } from "./ILeggedTableReading";
import { prepareLeggedTableDuties } from "./prepareLeggedTableDuties";

type Gait = "walk" | "trot" | "canter";

const QUADRUPED: IAutoMovieGaitTable.ILimb<string, string>[] = [
  { effector: "lf", pair: "fore", side: "left" },
  { effector: "rf", pair: "fore", side: "right" },
  { effector: "lh", pair: "hind", side: "left" },
  { effector: "rh", pair: "hind", side: "right" },
];

/** A gait over the stated rows and touchdown phases, with no bob, nod, fold or lift. */
function gait(
  rows: IAutoMovieGaitTable.IRow<string>[],
  phases: Record<string, number> = { lf: 0, rf: 0.5, lh: 0.5, rh: 0 },
  change?: IAutoMovieGaitTable.IChange,
): IAutoMovieGaitTable.IGait<string, string> {
  return {
    rows,
    phases,
    bob: 0,
    nod: { range: 0, timing: "bob" },
    fold: {},
    lift: {},
    ...(change === undefined ? {} : { change }),
  };
}

/** A quadruped reading over the stated gaits, in their stated order. */
function reading(
  gaits: Partial<Record<Gait, IAutoMovieGaitTable.IGait<string, string>>>,
  over: Partial<ILeggedTableReading<Gait, string>> = {},
): ILeggedTableReading<Gait, string> {
  return {
    table: {
      limbs: QUADRUPED,
      order: Object.keys(gaits) as Gait[],
      gaits,
      reference: 1,
      hysteresis: 0,
      follow: {},
    },
    pairs: ["fore", "hind"],
    quadruped: true,
    scale: 1,
    tempo: 0,
    hip: 1,
    mass: undefined,
    ...over,
  };
}

describe("prepareLeggedTableDuties", () => {
  const walk = gait([
    { speed: 1, stride: 1, deviation: 0, stance: 0.8, hindStance: 0.7 },
    { speed: 3, stride: 0.5, deviation: 0, stance: 0.2 },
  ]);

  test("reads each pair's stance over stride time at each row", () => {
    const duties = prepareLeggedTableDuties(reading({ walk }), "walk");
    assert.ok(duties.success);
    // Fore 0.8/1 and hind 0.7/1 at the first row; both 0.2/0.5 at the last.
    assert.deepEqual(duties.value(1), [0.8, 0.7]);
    assert.deepEqual(duties.value(3), [0.4, 0.4]);
  });

  test("interpolates linearly between rows at the reference speed and holds beyond them", () => {
    const duties = prepareLeggedTableDuties(reading({ walk }, { scale: 2 }), "walk");
    assert.ok(duties.success);
    // 4 m/s at a scale of 2 is 2 m/s at the reference: halfway between the rows.
    const [fore, hind] = duties.value(4);
    assert.ok(Math.abs(fore! - 0.6) <= 1e-12);
    assert.ok(Math.abs(hind! - 0.55) <= 1e-12);
    assert.deepEqual(duties.value(0), [0.8, 0.7]);
    assert.deepEqual(duties.value(100), [0.4, 0.4]);
  });

  test("takes a named pair's own stance over the row's", () => {
    const named = gait([{ speed: 1, stride: 1, deviation: 0, stance: 0.5, stances: { hind: 0.25 } }]);
    const duties = prepareLeggedTableDuties(reading({ walk: named }), "walk");
    assert.ok(duties.success);
    assert.deepEqual(duties.value(1), [0.5, 0.25]);
  });

  test("refuses a named stance that leaves no contact or no swing", () => {
    for (const stance of [0, 1, 1.5, Number.NaN]) {
      const named = gait([{ speed: 1, stride: 1, deviation: 0, stance: 0.5, stances: { fore: stance } }]);
      const duties = prepareLeggedTableDuties(reading({ walk: named }), "walk");
      assert.ok(!duties.success);
      assert.equal(duties.axis, "table.gaits.walk.rows[0].stances.fore");
    }
  });

  test.each(["stance", "hindStance"] as const)(
    "refuses %s in seconds when it exceeds the stride",
    (field): void => {
      const wrong = gait([{
        speed: 0.15, stride: 0.4, deviation: 0, stance: 0.25, [field]: 0.625,
      }]);
      const duties = prepareLeggedTableDuties(reading({ walk: wrong }), "walk");
      assert.ok(!duties.success);
      assert.equal(duties.axis, `table.gaits.walk.rows[0].${field}`);
      assert.equal(duties.value, 0.625);
      assert.deepEqual(duties.feasible, {
        kind: "range",
        minimum: 0,
        maximum: 0.4,
        unit: "s",
      });
    },
  );
});
