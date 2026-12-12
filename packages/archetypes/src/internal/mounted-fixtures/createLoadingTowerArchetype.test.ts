import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMoviePhysicalShape } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import type { AutoMovieArchetypeLoadingTower } from "../../architecture/AutoMovieArchetypeLoadingTower";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createLoadingTowerArchetype } from "./createLoadingTowerArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const TOWER = requireArchetypeFixture(createLoadingTowerArchetype({}, 3));
const SHAPES: IAutoMoviePhysicalShape[] = TOWER.shapes();

test("lays each walking surface level on its own slab's top face", (): void => {
  for (const id of ["boarding", "platform", "gangway"] satisfies AutoMovieArchetypeLoadingTower.Affordance[]) {
    const surface = TOWER.affordance(id);
    assert.equal(surface.kind, "surface");
    const x = archetypeExtent(SHAPES, "x", [id]);
    const y = archetypeExtent(SHAPES, "y", [id]);
    const z = archetypeExtent(SHAPES, "z", [id]);
    const at = surface.frame.translation;
    const width: number = surface.width ?? NaN;
    const depth: number = surface.depth ?? NaN;
    near(at.x - width / 2, x.low);
    near(at.x + width / 2, x.high);
    near(at.y, y.high);
    near(at.z - depth / 2, z.low);
    near(at.z + depth / 2, z.high);
    const up = AutoMovieArchetypeFrame.axis(surface.frame, "y");
    const across = AutoMovieArchetypeFrame.axis(surface.frame, "x");
    near(up.y, 1);
    near(across.x, 1);
  }
});

test("meets the boarding area and the gangway with their floors", (): void => {
  const top = (id: string): number => archetypeExtent(SHAPES, "y", [id]).high;
  near(archetypeExtent(SHAPES, "z", ["boarding"]).high, archetypeExtent(SHAPES, "z", ["lower-floor"]).low);
  near(top("boarding"), top("lower-floor"));
  near(archetypeExtent(SHAPES, "z", ["platform"]).high, archetypeExtent(SHAPES, "z", ["gangway"]).low);
  near(top("gangway"), top("platform"));
});

test("fits the door aperture to the clear opening between the jambs and under the lintel", (): void => {
  const door = TOWER.affordance("door");
  assert.equal(door.kind, "aperture");
  const threshold = door.frame.translation;
  near(archetypeExtent(SHAPES, "x", ["front-jamb-left"]).high, threshold.x - (door.width ?? NaN) / 2);
  near(archetypeExtent(SHAPES, "x", ["front-jamb-right"]).low, threshold.x + (door.width ?? NaN) / 2);
  near(archetypeExtent(SHAPES, "y", ["door-lintel"]).low, threshold.y + (door.height ?? NaN));
  near(threshold.y, archetypeExtent(SHAPES, "y", ["platform"]).high);
  near(threshold.z, archetypeExtent(SHAPES, "z", ["gangway"]).low);
  near(AutoMovieArchetypeFrame.axis(door.frame, "z").z, 1);
});

test("stands its wheels on the ground", (): void => {
  near(archetypeExtent(SHAPES, "y").low, 0);
});

function near(got: number, wanted: number): void {
  assert.ok(nclose(got, wanted), `${got}, ${wanted} expected`);
}
