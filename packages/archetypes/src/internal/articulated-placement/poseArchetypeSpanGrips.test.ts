import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeSpan } from "../../core/AutoMovieArchetypeSpan";
import { poseArchetypeSpanGrips } from "./poseArchetypeSpanGrips";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const ROUNDING: number = 128 * Number.EPSILON;
/** A line from the origin 4 m up +Y. */
const UPRIGHT: AutoMovieArchetypeSpan.IState = { from: { x: 0, y: 0, z: 0 }, to: { x: 0, y: 4, z: 0 }, length: 4, slack: false };
/** A line from the origin 3 m along +X. */
const LEVEL: AutoMovieArchetypeSpan.IState = { from: { x: 0, y: 0, z: 0 }, to: { x: 3, y: 0, z: 0 }, length: 3, slack: false };

function span(id: string, overhang: number | undefined): AutoMovieArchetypeSpan.ISpan {
  return {
    id,
    from: { type: "part", part: "post", at: { x: 0, y: 0, z: 0 } },
    to: overhang === undefined ? { type: "affordance", affordance: "grip" } : { type: "affordance", affordance: "grip", overhang },
    radius: 0.01,
    length: null,
  };
}

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= ROUNDING, JSON.stringify(actual));
}

const GRIP: IAutoMovieAffordance = { id: "grip", kind: "handle", frame: AutoMovieArchetypeFrame.upright({ x: 0, y: 2, z: 0 }), extent: null };

test("returns the contacts untouched when no span end holds one", (): void => {
  const contacts: IAutoMovieAffordance[] = [GRIP];
  assert.equal(requireArchetypeFixture(poseArchetypeSpanGrips("rope", [span("line", undefined)], [UPRIGHT], contacts)), contacts);
});

test("turns a held grip's +X onto the line at its own origin, keeping the side its +X faced", (): void => {
  const [held] = requireArchetypeFixture(poseArchetypeSpanGrips("rope", [span("line", 0.1)], [UPRIGHT], [GRIP]));
  assert.ok(held);
  near(held.frame.translation, GRIP.frame.translation);
  near(AutoMovieArchetypeFrame.axis(held.frame, "x"), { x: 0, y: 1, z: 0 });
  // A grip whose +X faced down the line turns to -Y instead.
  const flipped: IAutoMovieAffordance = { ...GRIP, frame: AutoMovieArchetypeFrame.facing({ x: 0, y: 2, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: -0.2, z: 0 }) };
  const [down] = requireArchetypeFixture(poseArchetypeSpanGrips("rope", [span("line", 0.1)], [UPRIGHT], [flipped]));
  assert.ok(down);
  near(AutoMovieArchetypeFrame.axis(down.frame, "x"), { x: 0, y: -1, z: 0 });
});

test("refuses one grip held by two lines along different axes", (): void => {
  assertArchetypeRefused(poseArchetypeSpanGrips("rope", [span("a", 0.1), span("b", 0.1)], [UPRIGHT, LEVEL], [GRIP]), {
    domain: "archetype",
    axis: "grip",
    feasible: null,
  });
});

test("refuses a rein whose held run does not fit on both sides of the hand", (): void => {
  // The hand sits 2 m along a 4 m line: a 4 m run fits exactly, a longer one does not.
  const rein = (length: number): IAutoMovieAffordance => ({ ...GRIP, kind: "rein", length });
  assert.equal(requireArchetypeFixture(poseArchetypeSpanGrips("rope", [span("line", 0.1)], [UPRIGHT], [rein(4)])).length, 1);
  assertArchetypeRefused(poseArchetypeSpanGrips("rope", [span("line", 0.1)], [UPRIGHT], [rein(4.01)]), { axis: "grip", value: 4.01 });
});

test("refuses a held grip whose frame is scaled", (): void => {
  const scaled: IAutoMovieAffordance = { ...GRIP, frame: { ...GRIP.frame, scale: { x: 2, y: 1, z: 1 } } };
  assertArchetypeRefused(poseArchetypeSpanGrips("rope", [span("line", 0.1)], [UPRIGHT], [scaled]), { axis: "grip" });
});
