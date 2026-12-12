import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";

import { createShowerArchetype } from "./createShowerArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

test("turns the valve the pressure-balance cartridge's 150 degrees about its own +Y, in place", (): void => {
  const shower = requireArchetypeFixture(createShowerArchetype({}, 6));
  const valve = shower.affordance("control");
  assert.equal(valve.travel, 150);
  const hot = requireArchetypeFixture(shower.articulate({ control: 150 })).affordance("control").frame;
  const turn = AutoMovieEngineQuaternion.multiply(AutoMovieEngineQuaternion.inverse(valve.frame.rotation), hot.rotation);
  assert.ok(AutoMovieEngineQuaternion.angle(turn, AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(150)) <= 1e-9);
  assert.ok(AutoMovieEngineVector3.distance(hot.translation, valve.frame.translation) <= 1e-9);
});

test("refuses a turn past full hot", (): void => {
  const shower = requireArchetypeFixture(createShowerArchetype({}, 6));
  assertArchetypeRefused(shower.articulate({ control: 151 }), {});
});
