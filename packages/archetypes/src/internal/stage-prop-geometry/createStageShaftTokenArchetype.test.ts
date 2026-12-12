import type { IAutoMovieResult } from "@automovie/interface";

import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";

import { createStageShaftTokenArchetype } from "./createStageShaftTokenArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

interface IShaftInterval {
  radius: number;
  from: number;
  to: number;
}

function rod(token: Extract<ReturnType<typeof createStageShaftTokenArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"], id: string): IShaftInterval {
  const part = token.parts.find((candidate): boolean => candidate.id === id);
  if (part?.geometry.type !== "primitive" || part.geometry.shape.type !== "cylinder" || part.transform === null) assert.fail(id);
  const half: number = part.geometry.shape.height / 2;
  return { radius: part.geometry.shape.radius, from: part.transform.translation.y - half, to: part.transform.translation.y + half };
}

test("heads the Met's bolt with its 66 mm, 19 mm wide steel head over a shaft to the head's base", (): void => {
  const bolt = requireArchetypeFixture(createStageShaftTokenArchetype({ kind: "bolt", model: "met33754" }));
  const shaft = rod(bolt, "shaft");
  const head = rod(bolt, "head");
  assert.ok(Math.abs(shaft.from) <= 1e-17);
  assert.ok(Math.abs(shaft.to - (0.437 - 0.066)) <= 1e-15);
  assert.ok(Math.abs(head.from - shaft.to) <= 1e-15);
  assert.ok(Math.abs(head.to - 0.437) <= 1e-15);
  assert.ok(Math.abs(head.radius - 0.0095) <= 1e-17);
  assert.ok(Math.abs((bolt.affordance("shaft").length ?? Number.NaN) - (0.437 - 0.066)) <= 1e-15);
  assert.equal(bolt.properties.mass, 0.074);
});

test("runs an arrow's shaft the whole length, the tip at its end and the nock at its foot facing down", (): void => {
  const arrow = requireArchetypeFixture(createStageShaftTokenArchetype({ kind: "arrow", model: "westminster" }, 1));
  const length: number | undefined = arrow.dimensions.length;
  assert.ok(length !== undefined);
  assert.equal(arrow.parts.some((part): boolean => part.id === "head"), false);
  assert.ok(Math.abs(rod(arrow, "shaft").to - length) <= 1e-15);
  assert.ok(Math.abs(rod(arrow, "shaft").radius - 0.0055) <= 1e-17);
  assert.deepEqual(arrow.affordance("tip").frame.translation, { x: 0, y: length, z: 0 });
  const nock = arrow.affordance("nock");
  assert.deepEqual(nock.frame.translation, { x: 0, y: 0, z: 0 });
  assert.ok(vclose(AutoMovieEngineQuaternion.rotateVector(nock.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: -1, z: 0 }, 1e-12));
  assert.equal(arrow.affordance("nockGrip").frame.translation.y, arrow.affordance("nockGrip").length);
});
