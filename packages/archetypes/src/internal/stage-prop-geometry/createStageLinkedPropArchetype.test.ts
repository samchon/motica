import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";

import { createStageLinkedPropArchetype } from "./createStageLinkedPropArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("hinges the connector and ball at the half-height shaft top and rides the end on the link", (): void => {
  for (const height of [0.95, 1.5]) {
    const linked = requireArchetypeFixture(createStageLinkedPropArchetype(height === 0.95 ? {} : { height }));
    const link = linked.affordance("link");
    assert.deepEqual(link.frame.translation, { x: 0, y: height / 2, z: 0 });
    assert.equal(link.travel, 180);
    assert.deepEqual(link.parts, ["connector", "ornament"]);
    assert.ok(vclose(AutoMovieEngineQuaternion.rotateVector(link.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 0, z: 1 }, 1e-12));
    const end = linked.affordance("end");
    assert.deepEqual(end.frame.translation, { x: 0, y: height, z: 0 });
    assert.equal(end.rides, "link");
  }
});

test("tops the ball at the height and thins the connector to 32% of the shaft", (): void => {
  const linked = requireArchetypeFixture(createStageLinkedPropArchetype({ height: 1.2 }));
  function shape(id: string) {
    const part = linked.parts.find((candidate): boolean => candidate.id === id);
    if (part?.geometry.type !== "primitive" || part.geometry.shape.type === "box" || part.geometry.shape.type === "plane" || part.transform === null) assert.fail(id);
    return { radius: part.geometry.shape.radius, y: part.transform.translation.y };
  }
  const ball = shape("ornament");
  assert.ok(Math.abs(ball.radius - 0.132) <= 1e-15);
  assert.ok(Math.abs(ball.y + ball.radius - 1.2) <= 1e-15);
  assert.ok(Math.abs(shape("connector").radius - 0.32 * shape("shaft").radius) <= 1e-17);
});
