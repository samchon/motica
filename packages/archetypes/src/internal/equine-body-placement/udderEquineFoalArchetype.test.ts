import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { posedQuadrupedBarrel } from "../quadruped-anatomy/posedQuadrupedBarrel";
import { EQUINE_FOAL_UDDER_SHARE } from "./EQUINE_FOAL_UDDER_SHARE";
import { udderEquineFoalArchetype } from "./udderEquineFoalArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("udderEquineFoalArchetype", (): void => {
  const archetype = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 7));
  const identity = { translation: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } };
  const trunk = posedQuadrupedBarrel(archetype, "trunk");
  const axis: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(trunk.to, trunk.from);

  test("hangs under the trunk at its share of the trunk's length, square to the trunk", (): void => {
    const udder: IAutoMovieVector3 = udderEquineFoalArchetype({ archetype, placement: identity });
    const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(udder, trunk.from);
    const along: number = AutoMovieEngineVector3.dot(offset, axis) / AutoMovieEngineVector3.dot(axis, axis);
    assert.ok(Math.abs(along - EQUINE_FOAL_UDDER_SHARE) <= 1e-9);
    const centre: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(trunk.from, trunk.to)(EQUINE_FOAL_UDDER_SHARE);
    assert.ok(udder.y < centre.y - trunk.section.halfDepth * 0.5, "below the trunk's centre line");
    assert.ok(Math.abs(udder.x - centre.x) <= 1e-9, "on the median plane");
  });

  test("moves with the mare's placement", (): void => {
    const placement = {
      translation: { x: 4, y: 0, z: -1 },
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(135),
      scale: { x: 1, y: 1, z: 1 },
    };
    const still: IAutoMovieVector3 = udderEquineFoalArchetype({ archetype, placement: identity });
    const moved: IAutoMovieVector3 = udderEquineFoalArchetype({ archetype, placement });
    assert.ok(AutoMovieEngineVector3.distance(moved, AutoMovieArchetypeFrame.point(placement, still)) <= 1e-12);
  });
});
