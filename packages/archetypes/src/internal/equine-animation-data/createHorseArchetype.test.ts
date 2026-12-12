import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import { createHorseArchetype } from "./createHorseArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("lays the saddled stirrup's 50 mm tread on its own iron", (): void => {
  const horse = requireArchetypeFixture(createHorseArchetype({ tack: "saddle" }));
  assert.equal(horse.affordance("leftStirrup").materialPart, "stirrup-left");
  const depth: number = AutoMovieEngineVector3.distance(
    horse.site("leftStirrup", 0.5, 0).translation,
    horse.site("leftStirrup", 0.5, 1).translation,
  );
  assert.ok(Math.abs(depth - 0.05) <= 1e-12, `tread depth ${depth} m`);
});

test("reports each independently authored dimension that the selected bands refuse", (): void => {
  const result = createHorseArchetype({ withersHeight: 0, stirrupDrop: 0, tempo: 10 });
  assert.equal(result.success, false);
  assert.deepEqual(result.errors.map((error) => error.path).sort(), [
    "$input.stirrupDrop",
    "$input.tempo",
    "$input.withersHeight",
  ]);
});
