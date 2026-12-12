import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { HUMAN_GUARD_LEVEL_TOLERANCE } from "./HUMAN_GUARD_LEVEL_TOLERANCE";
import { readHumanGuardStance } from "./readHumanGuardStance";


/** A performer facing yaw 0 with the given ankles, both planted unless said. */
function stance(left: IAutoMovieVector3, right: IAutoMovieVector3, planted: readonly [boolean, boolean] = [true, true]) {
  return readHumanGuardStance({
    entry: {
      posture: { yaw: 0 },
      feet: { left: { ankle: left, planted: planted[0] }, right: { ankle: right, planted: planted[1] } },
    },
  });
}

const FORWARD: IAutoMovieVector3 = AutoMovieEngineVector3.fromHeading(0);

test("leads with the foot ahead along the heading and lines the stance from rear to lead ankle", () => {
  // The right ankle 0.3 m ahead and 0.4 m aside of the left.
  const ahead: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    AutoMovieEngineVector3.scale(FORWARD, 0.3),
    AutoMovieEngineVector3.scale(AutoMovieEngineVector3.cross({ x: 0, y: 1, z: 0 }, FORWARD), 0.4),
  );
  const right = stance({ x: 0, y: 0.1, z: 0 }, { ...ahead, y: 0.12 });
  assert.deepEqual([right.lead, right.rear], ["right", "left"]);
  assert.ok(Math.abs(right.length - 0.5) < 1e-12);
  assert.ok(AutoMovieEngineVector3.distance(right.line, AutoMovieEngineVector3.scale(ahead, 2)) < 1e-12);
  const left = stance({ ...ahead, y: 0 }, { x: 0, y: 0, z: 0 });
  assert.deepEqual([left.lead, left.rear], ["left", "right"]);
  assert.ok(AutoMovieEngineVector3.distance(left.line, AutoMovieEngineVector3.scale(ahead, 2)) < 1e-12);
});

test("calls a stance within the level tolerance square, leading left along the heading", () => {
  const aside: IAutoMovieVector3 = AutoMovieEngineVector3.cross({ x: 0, y: 1, z: 0 }, FORWARD);
  const level = stance(
    { x: 0, y: 0, z: 0 },
    AutoMovieEngineVector3.add(AutoMovieEngineVector3.scale(aside, 0.3), AutoMovieEngineVector3.scale(FORWARD, HUMAN_GUARD_LEVEL_TOLERANCE / 2)),
  );
  assert.deepEqual([level.lead, level.line], ["left", FORWARD]);
  assert.ok(Math.abs(level.length - Math.hypot(0.3, HUMAN_GUARD_LEVEL_TOLERANCE / 2)) < 1e-12);
  // Coincident ankles keep the heading too.
  assert.deepEqual(stance({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }).line, FORWARD);
});

test("stands the stance on the planted foot alone when the other is lifted", () => {
  // A chambered right knee: its ankle hangs ahead and up of the planted left.
  const chambered: IAutoMovieVector3 = { ...AutoMovieEngineVector3.scale(FORWARD, 0.3), y: 0.5 };
  const lifted = stance({ x: 0, y: 0.08, z: 0 }, chambered, [true, false]);
  assert.deepEqual([lifted.lead, lifted.rear, lifted.line, lifted.length], ["right", "left", FORWARD, 0]);
  // The same ankles with the left lifted behind lead with the lifted left.
  const back = stance(chambered, { x: 0, y: 0.08, z: 0 }, [false, true]);
  assert.deepEqual([back.lead, back.rear, back.length], ["left", "right", 0]);
  // With both feet in the air, both ankles are read.
  assert.equal(stance({ x: 0, y: 0.5, z: 0 }, chambered, [false, false]).lead, "right");
});
