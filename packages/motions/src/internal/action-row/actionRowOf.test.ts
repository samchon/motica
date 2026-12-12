import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionLaw,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { actionRowOf } from "./actionRowOf";

interface IBaseParams {
  kind: "a" | "b";
  count: number;
  label?: string;
}

const POSTURE: IAutoMovieMotionHumanPosture = {
  root: { x: 0, y: 1, z: 0 },
  yaw: 0,
  pitch: 0,
  roll: 0,
  joints: {},
  limbs: {},
};

function stubPlan(): IAutoMovieMotionHumanActionPlan {
  return {
    end: 1,
    events: [],
    contacts: [],
    posture: (_t: number): IAutoMovieMotionHumanPosture => POSTURE,
  };
}

describe("actionRowOf", () => {
  test("fixes parameters over caller input, runs the owner resolver, and inherits family fallback", () => {
    const seen: IBaseParams[] = [];
    const base: IAutoMovieMotionHumanActionLaw<IBaseParams> = {
      name: "wave",
      resolve: (raw: object): IBaseParams => {
        const value: IBaseParams = raw as IBaseParams;
        seen.push(value);
        return { ...value, count: value.count * 2 };
      },
      interrupts: {},
      plan: (
        _context: IAutoMovieMotionHumanActionContext<IBaseParams>,
      ): ReturnType<IAutoMovieMotionHumanActionLaw<IBaseParams>["plan"]> =>
        ({ success: true, value: stubPlan() }),
    };

    const row = actionRowOf("salute", base, { kind: "b" });
    assert.equal(row.name, "salute");
    assert.equal(row.family, "wave");
    // Fixed keys override even if a caller passes them through raw input.
    const resolved: object = row.resolve!({ kind: "a", count: 3, label: "x" });
    assert.deepEqual(seen, [{ kind: "b", count: 3, label: "x" }]);
    assert.deepEqual(resolved, { kind: "b", count: 6, label: "x" });
    assert.equal("demands" in row, false);
    assert.equal("plants" in row, false);
    assert.equal("overlay" in row, false);
    assert.equal("accepts" in row, false);
    assert.equal("yields" in row, false);
    assert.equal("physical" in row, false);
    assert.equal("balance" in row, false);
  });

  test("preserves explicit family, optional metadata, demands, and plants when defined", () => {
    const plant: IAutoMovieMotionHumanActionLaw.IPlant = {
      prop: "pole",
      end: "tip",
      lean: 15,
    };
    const demands: readonly IAutoMovieMotionHumanActionLaw.IDemand[] = [];
    const base: IAutoMovieMotionHumanActionLaw<IBaseParams> = {
      name: "wave",
      family: "gesture",
      interrupts: {
        any: [
          {
            kind: "inertialize",
            entry: 0,
            window: { start: 0, end: 1 },
            blend: 0.2,
          },
        ],
      },
      accepts: {
        any: [
          {
            kind: "inertialize",
            entry: 0,
            window: { start: 0, end: 1 },
            blend: 0.1,
          },
        ],
      },
      yields: ["leftArm"],
      overlay: true,
      physical: true,
      balance: { by: "hips", weight: 1 },
      plan: (): ReturnType<IAutoMovieMotionHumanActionLaw<IBaseParams>["plan"]> =>
        ({ success: true, value: stubPlan() }),
      demands: (): readonly IAutoMovieMotionHumanActionLaw.IDemand[] => demands,
      plants: (): IAutoMovieMotionHumanActionLaw.IPlant => plant,
    };

    const row = actionRowOf("salute", base, { kind: "a" });
    assert.equal(row.family, "gesture");
    assert.deepEqual(row.accepts, base.accepts);
    assert.deepEqual(row.yields, ["leftArm"]);
    assert.equal(row.overlay, true);
    assert.equal(row.physical, true);
    assert.deepEqual(row.balance, { by: "hips", weight: 1 });
    assert.deepEqual(row.resolve!({ count: 5 }), { count: 5, kind: "a" });
    assert.equal(row.plants!({ count: 1 }), plant);
  });
});
