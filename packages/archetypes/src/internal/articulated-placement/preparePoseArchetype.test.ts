import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { preparePoseArchetype } from "./preparePoseArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const ROUNDING: number = 1e-12;

/** A leaf hinged at (1, 0, 0), a latch on it at (2, 1, 0), and optionally a cord from the post to the latch. */
function door(cord: boolean): AutoMovieArchetype<"hinge" | "latch", never> {
  const builder: AutoMovieArchetypeBuilder<"hinge" | "latch", never> = new AutoMovieArchetypeBuilder<"hinge" | "latch", never>({
    name: "door",
    material: "wood",
    draw: new AutoMovieArchetypeDrawSession<never>("door", {}, undefined),
  })
    .box("post", { x: 0.1, y: 0.1, z: 0.1 }, { x: 0, y: 0, z: 0 })
    .box("leaf", { x: 0.1, y: 0.1, z: 0.1 }, { x: 2, y: 0, z: 0 })
    .affordance({
      id: "hinge",
      kind: "hinge",
      frame: AutoMovieArchetypeFrame.upright({ x: 1, y: 0, z: 0 }),
      extent: null,
      travel: 120,
      parts: ["leaf"],
    })
    .affordance({
      id: "latch",
      kind: "handle",
      frame: AutoMovieArchetypeFrame.upright({ x: 2, y: 1, z: 0 }),
      extent: null,
      rides: "hinge",
    });
  if (cord) builder.span("cord", { type: "part", part: "post", at: { x: 0, y: 0, z: 0 } }, { type: "affordance", affordance: "latch" }, 0.01);
  return builder.build(10);
}

function ends(part: IAutoMovieModelPart | undefined): readonly [IAutoMovieVector3, IAutoMovieVector3] {
  assert.ok(part?.geometry.type === "primitive" && part.geometry.shape.type === "cylinder" && part.transform);
  const half: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(part.transform.rotation, {
    x: 0,
    y: part.geometry.shape.height / 2,
    z: 0,
  });
  return [AutoMovieEngineVector3.subtract(part.transform.translation, half), AutoMovieEngineVector3.add(part.transform.translation, half)];
}

function near(actual: IAutoMovieVector3 | undefined, expected: IAutoMovieVector3): void {
  assert.ok(actual && Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= ROUNDING, JSON.stringify(actual));
}

test("lays a line between its ends after the articulation moves them, keeping each contact's id", (): void => {
  const model = door(true);
  const posed = requireArchetypeFixture(preparePoseArchetype(model)(new Map([["hinge", 90]])));
  // The latch swings from (2, 1, 0) to (1, 1, -1), and the cord from the post follows it.
  near(posed.affordances[1]?.frame.translation, { x: 1, y: 1, z: -1 });
  const [from, to] = ends(posed.parts.find(({ id }) => id === "cord"));
  near(from, { x: 0, y: 0, z: 0 });
  near(to, { x: 1, y: 1, z: -1 });
  assert.deepEqual(posed.affordances.map(({ id }) => id), ["hinge", "latch"]);
});

test("keeps the parts the articulation leaves when the model has no lines", (): void => {
  const model = door(false);
  const pose = preparePoseArchetype(model);
  assert.equal(requireArchetypeFixture(pose(new Map([["hinge", 30]]))).parts[0], model.parts[0]);
  assert.equal(requireArchetypeFixture(pose.project(new Map([["hinge", 30]]))).travels.get("hinge"), 30);
});
