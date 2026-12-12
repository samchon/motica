import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieBodyMeasure } from "@automovie/interface";

import type { AutoMovieArchetypeArmour } from "../../weapons/AutoMovieArchetypeArmour";
import { admitCostumeMeasure } from "./admitCostumeMeasure";

const FITTING: Partial<IAutoMovieBodyMeasure> = {
  headRadius: 0.1,
  chestBreadth: 0.34,
  chestDepth: 0.24,
  shoulderHeight: 1.45,
  waistHeight: 1.05,
  forearmRadius: 0.04,
  hand: 0.19,
  forearm: 0.27,
  shankRadius: 0.05,
  shank: 0.42,
};

function refusedAxis(
  kind: AutoMovieArchetypeArmour.Kind,
  measure: Partial<IAutoMovieBodyMeasure>,
): string | null {
  return admitCostumeMeasure(kind, measure)[0]?.axis ?? null;
}

describe("admitCostumeMeasure", (): void => {
  test("admits each kind with only the fields it fits to", (): void => {
    const only: readonly [AutoMovieArchetypeArmour.Kind, Partial<IAutoMovieBodyMeasure>][] = [
      ["openHelmet", { headRadius: 0.1 }],
      ["mail", { chestBreadth: 0.34, chestDepth: 0.24 }],
      ["gauntlet", { forearmRadius: 0.04, hand: 0.19 }],
      ["vambrace", { forearmRadius: 0.04, forearm: 0.27 }],
      ["greave", { shankRadius: 0.05, shank: 0.42 }],
      ["cuirass", FITTING],
    ];
    for (const [kind, measure] of only) assert.equal(refusedAxis(kind, measure), null, kind);
  });

  test("refuses a missing or non-positive field the kind fits to", (): void => {
    assert.equal(refusedAxis("closedHelmet", {}), "measure.headRadius");
    assert.equal(
      refusedAxis("greave", { ...FITTING, shank: 0 }),
      "measure.shank",
    );
    assert.equal(
      refusedAxis("vambrace", { ...FITTING, forearmRadius: -0.01 }),
      "measure.forearmRadius",
    );
  });

  test("refuses a cuirass whose shoulders do not stand above its waist", (): void => {
    for (const shoulderHeight of [1.05, 1])
      assert.equal(
        refusedAxis("cuirass", { ...FITTING, shoulderHeight }),
        "measure.shoulderHeight",
      );
    assert.equal(refusedAxis("mail", { ...FITTING, shoulderHeight: 1 }), null);
  });
});
