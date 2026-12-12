import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { prepareEquineBodyPose } from "../equine-body-placement/prepareEquineBodyPose";
import type { IEquineStanceRowsState } from "../equine-footing/IEquineStanceRowsState";
import { EQUINE_COMFORT_LOAD } from "./EQUINE_COMFORT_LOAD";
import { planEquineComfortRows } from "./planEquineComfortRows";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("planEquineComfortRows", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 45));
  const body = requireArchetypeFixture(prepareEquineBodyPose(horse));
  const nowhere: IAutoMovieVector3 = { x: Number.NaN, y: Number.NaN, z: Number.NaN };
  const start: IEquineStanceRowsState = {
    trunk: { rotation: AutoMovieEngineQuaternion.identity(), translation: { x: 0, y: 0, z: 0 } },
    anchors: {
      leftFore: body.chains.leftFore[4] ?? nowhere,
      rightFore: body.chains.rightFore[4] ?? nowhere,
      leftHind: body.chains.leftHind[4] ?? nowhere,
      rightHind: body.chains.rightHind[4] ?? nowhere,
    },
  };
  const phases = { from: 0, entry: 0.5, hold: 1, exit: 0.5 };

  test("plans each row by its own planner, returning to the start", (): void => {
    const shake = planEquineComfortRows(body, start, { kind: "shake", ...phases });
    assert.equal(shake.fixedGoal, true);
    assert.deepEqual(shake.keys, [1]);
    const rest = planEquineComfortRows(body, start, { kind: "rest", side: "right", ...phases });
    assert.deepEqual(rest.keys, [EQUINE_COMFORT_LOAD, (1 + EQUINE_COMFORT_LOAD) / 2, 1]);
    assert.ok(rest.events.some((event): boolean => event.label === "rightHindToe"));
    for (const plan of [shake, rest]) assert.equal(plan.end, start);
  });

  test("refuses a paw whose strokes are not a positive whole number", (): void => {
    for (const strokes of [0, 1.5])
      assert.throws((): unknown => planEquineComfortRows(body, start, { kind: "paw", side: "left", strokes, ...phases }), RangeError, `strokes ${strokes}`);
  });
});
