import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMoviePhysicalShape } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createBellFrameArchetype } from "./createBellFrameArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const BELL = requireArchetypeFixture(createBellFrameArchetype({}, 71));
const SHAPES: IAutoMoviePhysicalShape[] = BELL.shapes();

test("lays the front step on the plinth strip clear of the posts, the plinth on the ground", (): void => {
  const step = BELL.affordance("step");
  assert.equal(step.kind, "surface");
  const plinth = archetypeExtent(SHAPES, "y", ["plinth"]);
  const across = archetypeExtent(SHAPES, "x", ["plinth"]);
  const posts: string[] = SHAPES.filter((shape): boolean => shape.id.startsWith("post-")).map((shape): string => shape.id);
  const at = step.frame.translation;
  near(at.y, plinth.high);
  near(at.x - (step.width ?? NaN) / 2, across.low);
  near(at.x + (step.width ?? NaN) / 2, across.high);
  near(at.z - (step.depth ?? NaN) / 2, archetypeExtent(SHAPES, "z", posts).high);
  near(at.z + (step.depth ?? NaN) / 2, archetypeExtent(SHAPES, "z", ["plinth"]).high);
  near(plinth.low, 0);
  near(archetypeExtent(SHAPES, "y").low, 0);
});

test("tops the frame with a canopy over a flared bell whose clapper hangs above the plinth", (): void => {
  const canopy = archetypeExtent(SHAPES, "y", ["canopy"]);
  near(canopy.high, archetypeExtent(SHAPES, "y").high);
  assert.ok(canopy.low > archetypeExtent(SHAPES, "y", ["bell-shoulder"]).high);
  assert.ok(archetypeExtent(SHAPES, "x", ["bell-flare"]).size > archetypeExtent(SHAPES, "x", ["bell-shoulder"]).size);
  assert.ok(archetypeExtent(SHAPES, "y", ["clapper"]).low > archetypeExtent(SHAPES, "y", ["plinth"]).high);
});

function near(got: number, wanted: number): void {
  assert.ok(nclose(got, wanted), `${got}, ${wanted} expected`);
}
