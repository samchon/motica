import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieArchetypeError, IAutoMovieMotionHumanProp } from "@automovie/interface";

import type { IHumanPerformancePropSnapshot } from "../material-contact/site/IHumanPerformancePropSnapshot";
import { HumanPerformanceState } from "../performance-state/HumanPerformanceState";
import { prepareHumanPropSite } from "./prepareHumanPropSite";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { assertDeepClose } from "../test/motions/assertDeepClose";

describe("prepareHumanPropSite", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };

  test("composes articulated affordances, point overrides, and fallbacks, and refuses unknown points without fallback", () => {
    const worldFrame = { position: { x: 1, y: 0, z: 2 }, rotation: identity };
    const bike: IAutoMovieMotionHumanProp = {
      subject: "bike",
      frame: worldFrame,
      points: {
        seat: { point: { x: 0, y: 0.9, z: -0.2 }, normal: { x: 0, y: 1, z: 0 } },
      },
      point: (id) => (t, travel) =>
        id === "pedal"
          ? {
              point: { x: 1.1, y: 0.25 + (travel.crank ?? 0) + 0.01 * t, z: 2.1 },
              normal: { x: 0, y: 1, z: 0 },
            }
          : undefined,
    };
    const self = new HumanPerformanceState({
      seed: "unit",
      performers: [],
      props: [bike],
      composition: { type: "parallel", parts: [] },
    });
    const state = self.props[0]!;
    state.travel = () => ({ crank: 0.05 });

    const readSeat: ReturnType<typeof prepareHumanPropSite> = prepareHumanPropSite(state, state.frame, "seat");
    assert.ok(vclose(requireMotionValue(readSeat(0)).position, { x: 1, y: 0.9, z: 1.8 }, 1e-12));

    const warning: IAutoMovieArchetypeError = {
      domain: "archetype", archetype: "bike", kind: "articulation", severity: "warning",
      axis: "crank", path: "bike.crank", value: 1, feasible: null,
      expected: "a turn inside the crank range", reason: "the crank reached its limit",
      fix: "reduce the crank travel",
    };
    const snapshot: IHumanPerformancePropSnapshot = {
      frame: worldFrame, posed: { affordances: [] }, external: false,
      traveled: true, travel: { crank: 1 }, diagnostics: [warning],
    };
    const advised: ReturnType<typeof readSeat> = readSeat(2, snapshot);
    assert.equal(advised.success, true);
    assert.equal(advised.warnings?.[0]?.source, warning);
    const error: IAutoMovieArchetypeError = { ...warning, severity: "error" };
    const partial: ReturnType<typeof readSeat> = readSeat(3, {
      ...snapshot, diagnostics: [warning, error],
    });
    assert.equal(partial.success, false);
    assertDeepClose(partial.value, advised.value, "the retained site is stationary", 0);
    assert.ok(partial.value !== null && vclose(partial.value.position, { x: 1, y: 0.9, z: 1.8 }, 1e-12));
    assert.equal(partial.warnings?.[0]?.source, warning);
    assert.equal(partial.errors[0]?.source, error);
    assert.equal(partial.errors[0]?.location?.filmTime, 3);

    const readPedal: ReturnType<typeof prepareHumanPropSite> = prepareHumanPropSite(state, state.frame, "pedal");
    assert.ok(vclose(requireMotionValue(readPedal(2)).position, { x: 1.1, y: 0.32, z: 2.1 }, 1e-12));
    const moving: ReturnType<typeof readPedal> = readPedal(2, {
      ...snapshot, diagnostics: [warning, error],
    });
    assert.ok(!moving.success && moving.value !== null);
    assert.equal(moving.errors[0]?.source, error);
    assert.equal(moving.warnings?.[0]?.source, warning);
    assert.ok(vclose(moving.value.position, { x: 1.1, y: 1.27, z: 2.1 }, 1e-12));

    const readWithFallback: ReturnType<typeof prepareHumanPropSite> = prepareHumanPropSite(
      state,
      state.frame,
      "missing",
      (): ReturnType<typeof readSeat> => ({ success: true, value: { position: { x: 9, y: 8, z: 7 }, rotation: identity } }),
    );
    assert.ok(vclose(requireMotionValue(readWithFallback(0)).position, { x: 9, y: 8, z: 7 }, 1e-12));

    const readMissing: ReturnType<typeof prepareHumanPropSite> = prepareHumanPropSite(state, state.frame, "missing");
    const absent: ReturnType<typeof readMissing> = readMissing(0);
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(absent);
    assert.equal(absent.value, null);
    assert.equal(finding.axis, "point");
    assert.equal(finding.location?.filmTime, 0);
  });
});
