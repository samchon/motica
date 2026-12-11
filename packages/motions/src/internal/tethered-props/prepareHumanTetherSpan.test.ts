import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanTether,
} from "@automovie/interface";

import { AutoMovieMotionHumanPerformance } from "../../perform/AutoMovieMotionHumanPerformance";
import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import { prepareHumanTetherSpan } from "./prepareHumanTetherSpan";
import { requireMotionValue } from "../test/motions/requireMotionValue";

function socket(id: string, x: number, y: number, z: number): IAutoMovieAffordance {
  return {
    id,
    kind: "socket",
    frame: {
      translation: { x, y, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    },
    extent: null,
  };
}

describe("prepareHumanTetherSpan", async () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };
  const rod: IAutoMovieMotionHumanProp = {
    subject: "rod",
    fixed: true,
    frame: { position: { x: 0, y: 1, z: 0 }, rotation: identity },
    points: {},
    affordances: [socket("tip", 0, 0, 0)],
    tethers: [
      {
        id: "slack",
        from: "tip",
        to: { prop: "lure", point: "eye" },
        length: { kind: "free", metres: 3 },
      },
      {
        id: "tight",
        from: "tip",
        to: { prop: "lure", point: "eye" },
        length: { kind: "free", metres: 2 },
      },
    ],
  };
  const lure: IAutoMovieMotionHumanProp = {
    subject: "lure",
    fixed: true,
    frame: { position: { x: 2, y: 1, z: 0 }, rotation: identity },
    points: {},
    affordances: [socket("eye", 0, 0, 0)],
  };
  const { state } = await standingPerformanceState([rod, lure]);

  test("reports a taut straight two-point span when distance meets length, and a sagging catenary when slack", () => {
    const tight: IAutoMovieMotionHumanTether.ISpan = requireMotionValue(prepareHumanTetherSpan(state, "rod", "tight"))(0.5);
    assert.equal(tight.taut, true);
    assert.equal(tight.length, 2);
    assert.equal(tight.points.length, 2);
    assert.deepEqual(tight.from, { x: 0, y: 1, z: 0 });
    assert.deepEqual(tight.to, { x: 2, y: 1, z: 0 });

    const slack: IAutoMovieMotionHumanTether.ISpan = requireMotionValue(prepareHumanTetherSpan(state, "rod", "slack"))(0.5);
    assert.equal(slack.taut, false);
    assert.equal(slack.length, 3);
    assert.ok(slack.points.length > 2);
    // Midpoint of a horizontal slack catenary sags strictly below y = 1.
    const mid = slack.points[Math.floor(slack.points.length / 2)]!;
    assert.ok(mid.y < 1);
  });

  test("refuses an unknown tether id on the tether axis", () => {
    const missing: ReturnType<typeof prepareHumanTetherSpan> = prepareHumanTetherSpan(state, "rod", "missing");
    assert.ok(!missing.success);
    assert.equal(missing.value, null);
    assert.equal(missing.errors[0]?.axis, "tether");
    assert.equal(missing.errors[0]?.value, "missing");
  });

  test("rejects broken lines independently while a valid line still pulls its load", (): void => {
    const tight: IAutoMovieMotionHumanTether = rod.tethers![1]!;
    const source: IAutoMovieMotionHumanProp = {
      ...rod,
      tethers: [
        { ...tight, id: "empty", length: { kind: "free", metres: 0 } },
        { ...tight, id: "absent", to: { prop: "missing", point: "eye" } },
        { ...tight, id: "unbound", from: "lost" },
        {
          ...tight, id: "unpaid",
          length: { kind: "driven", metres: 3, articulation: { prop: "reel", point: "crank" }, per: 1 },
        },
        tight,
      ],
    };
    const load: IAutoMovieMotionHumanProp = {
      ...lure, fixed: false,
      frame: { ...lure.frame, position: { x: 5, y: 1, z: 0 } },
    };
    const result: ReturnType<typeof AutoMovieMotionHumanPerformance.prepare> =
      AutoMovieMotionHumanPerformance.prepare({
        seed: "independent-lines",
        performers: [],
        props: [source, load],
        composition: { type: "parallel", parts: [] },
      });
    assert.ok(!result.success);
    assert.deepEqual(result.errors.map((error: IAutoMovieMotionError): unknown => error.value),
      [0, "missing", "lost", "reel"]);
    for (const [id, value] of [
      ["empty", 0], ["absent", "missing"], ["unbound", "lost"], ["unpaid", "reel"],
    ] as const) {
      const refused: ReturnType<typeof result.value.tether> = result.value.tether(source.subject, id);
      assert.ok(!refused.success);
      assert.equal(refused.value, null);
      assert.equal(refused.errors[0]?.axis, "tether");
      assert.equal(refused.errors[0]?.value, value);
    }
    const read: (t: number) => IAutoMovieMotionHumanTether.ISpan =
      requireMotionValue(result.value.tether(source.subject, tight.id));
    for (const time of [0.5, 0, 0.5]) {
      const line: IAutoMovieMotionHumanTether.ISpan = read(time);
      assert.equal(line.taut, true);
      assert.deepEqual(line.to, { x: 2, y: 1, z: 0 });
      assert.deepEqual(result.value.prop(load.subject)(time).position, line.to);
    }
  });
});
