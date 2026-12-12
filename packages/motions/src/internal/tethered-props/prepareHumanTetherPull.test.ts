import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import { prepareHumanTetherPull } from "./prepareHumanTetherPull";
import { isHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";

function socket(id: string): IAutoMovieAffordance {
  return {
    id,
    kind: "socket",
    frame: {
      translation: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    },
    extent: null,
  };
}

describe("prepareHumanTetherPull", async () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };
  const rod: IAutoMovieMotionHumanProp = {
    subject: "rod",
    fixed: true,
    frame: { position: { x: 0, y: 1, z: 0 }, rotation: identity },
    points: {},
    affordances: [socket("tip")],
    tethers: [
      {
        id: "line",
        from: "tip",
        to: { prop: "lure", point: "eye" },
        length: { kind: "free", metres: 2 },
      },
    ],
  };
  const lure: IAutoMovieMotionHumanProp = {
    subject: "lure",
    fixed: false,
    frame: { position: { x: 5, y: 1, z: 0 }, rotation: identity },
    points: {},
    affordances: [socket("eye")],
  };
  const freeBox: IAutoMovieMotionHumanProp = {
    subject: "box",
    fixed: false,
    frame: { position: { x: 1, y: 0, z: 0 }, rotation: identity },
    points: {},
  };
  const { state } = await standingPerformanceState([rod, lure, freeBox]);

  test("returns the rested transform untouched when no tether targets the prop or line is slack", () => {
    const boxState = state.props.find(({ prop }) => prop.subject === "box")!;
    const rested: IAutoMovieRigidTransform = { position: { x: 1, y: 0, z: 0 }, rotation: identity };
    assert.equal(prepareHumanTetherPull(state, boxState).apply(0.5, rested, undefined, []), rested);

    const lureState = state.props.find(({ prop }) => prop.subject === "lure")!;
    const within: IAutoMovieRigidTransform = { position: { x: 1.5, y: 1, z: 0 }, rotation: identity };
    assert.equal(prepareHumanTetherPull(state, lureState).apply(0.5, within, undefined, []), within);
  });

  test("pulls an over-extended prop straight along the line onto the tether length sphere", () => {
    const lureState = state.props.find(({ prop }) => prop.subject === "lure")!;
    const pull = prepareHumanTetherPull(state, lureState);
    // Rod tip at (0, 1, 0), lure rested at (5, 1, 0), length 2 => pulled to (2, 1, 0).
    const pulled = pull.apply(0.5, { position: { x: 5, y: 1, z: 0 }, rotation: identity }, undefined, []);
    assert.ok(Math.hypot(pulled.position.x - 2, pulled.position.y - 1, pulled.position.z) < 1e-12);
    assert.deepEqual(pulled.rotation, identity);
  });

  test("refuses a cyclic tether path at the same second", () => {
    const lureState = state.props.find(({ prop }) => prop.subject === "lure")!;
    const pull = prepareHumanTetherPull(state, lureState);
    assert.throws(
      () =>
        pull.apply(
          0.5,
          { position: { x: 5, y: 1, z: 0 }, rotation: identity },
          undefined,
          [{ subject: "lure", time: 0.5 }],
        ),
      (error: unknown): boolean =>
        isHumanMotionAbort(error) &&
        error.axis === "tether" &&
        error.value === "lure",
    );
  });
});
