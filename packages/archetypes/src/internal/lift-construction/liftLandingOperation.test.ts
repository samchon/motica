import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieArchetypeElevator } from "../../architecture/AutoMovieArchetypeElevator";
import { liftBoxPart } from "./liftBoxPart";
import { liftLandingOperation } from "./liftLandingOperation";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const CAR = requireArchetypeFixture(AutoMovieArchetypeElevator.create(undefined, 5));

test("states both leaves as prismatic panels the size of their leaf boxes, sliding by their travel", (): void => {
  const operation = liftLandingOperation(CAR, "lift/ground/doors", false);
  assert.deepEqual(
    operation.panels.map((panel): [string, string] => [panel.id, panel.element]),
    [
      ["leftDoor", "lift/ground/doors/leftDoor"],
      ["rightDoor", "lift/ground/doors/rightDoor"],
    ],
  );
  for (const panel of operation.panels) {
    const leaf = liftBoxPart(CAR, `${panel.id}-leaf`).geometry.shape;
    assert.equal(panel.width, leaf.width);
    assert.equal(panel.height, leaf.height);
    assert.equal(panel.motion.kind, "prismatic");
    assert.equal(panel.motion.min, 0);
    assert.ok(panel.motion.max > 0);
  }
});

test("slides the two leaves apart", (): void => {
  const [left, right] = liftLandingOperation(CAR, "doors", false).panels;
  assert.ok(left?.motion.kind === "prismatic" && right?.motion.kind === "prismatic");
  assert.ok(left.motion.axis.x * right.motion.axis.x < 0, JSON.stringify([left.motion.axis, right.motion.axis]));
});

test("lists closed at zero and open at each leaf's full travel, standing in the stop's state", (): void => {
  const closed = liftLandingOperation(CAR, "doors", false);
  const open = liftLandingOperation(CAR, "doors", true);
  assert.equal(closed.state, "closed");
  assert.equal(open.state, "open");
  assert.deepEqual(
    closed.states.map((state): string => state.id),
    ["closed", "open"],
  );
  assert.deepEqual(
    closed.states[0]?.panels.map((value): number => value.value),
    [0, 0],
  );
  assert.deepEqual(
    closed.states[1]?.panels.map((value): number => value.value),
    closed.panels.map((panel): number => panel.motion.max),
  );
  assert.deepEqual(closed.hardware, []);
});
