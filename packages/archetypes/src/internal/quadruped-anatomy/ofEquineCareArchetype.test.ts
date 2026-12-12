import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieAffordance,
  IAutoMovieModelPart,
  IAutoMovieTransform,
} from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { ofEquineCareArchetype } from "./ofEquineCareArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const HORSE = requireArchetypeFixture(AutoMovieArchetypeHorse.create());
const IDENTITY: IAutoMovieTransform = {
  translation: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};

function close(
  actual: IAutoMovieTransform,
  expected: IAutoMovieTransform,
  label: string,
): void {
  for (const key of ["x", "y", "z"] as const)
    assert.ok(
      Math.abs(actual.translation[key] - expected.translation[key]) < 1e-12,
      label,
    );
  for (const key of ["x", "y", "z", "w"] as const)
    assert.ok(
      Math.abs(actual.rotation[key] - expected.rotation[key]) < 1e-12,
      label,
    );
}

describe("ofEquineCareArchetype", (): void => {
  const care = ofEquineCareArchetype(HORSE);

  test("publishes the grooming flanks, poll, sockets and four hoof handles", (): void => {
    assert.deepEqual(
      care.affordances.map((record: IAutoMovieAffordance): string => record.id),
      [
        "groomLeft",
        "groomRight",
        "poll",
        "headgear",
        "saddle",
        "leftForeHoof",
        "rightForeHoof",
        "leftHindHoof",
        "rightHindHoof",
      ],
    );
    const saddle = care.affordances.find(
      (record: IAutoMovieAffordance): boolean => record.id === "saddle",
    );
    assert.ok(saddle !== undefined);
    assert.deepEqual(saddle.frame.translation, { x: 0, y: 0, z: 0 });
  });

  test("holds each hoof round its pastern bar, an aperture of its diameter", (): void => {
    for (const limb of ["leftFore", "rightFore", "leftHind", "rightHind"]) {
      const handle = care.affordances.find(
        (record: IAutoMovieAffordance): boolean => record.id === `${limb}Hoof`,
      );
      const pastern = HORSE.parts.find(
        (part: IAutoMovieModelPart): boolean => part.id === `${limb}Pastern`,
      );
      assert.ok(handle !== undefined && pastern !== undefined, limb);
      assert.ok(pastern.geometry.type === "primitive", limb);
      const shape = pastern.geometry.shape;
      assert.ok(shape.type === "capsule" || shape.type === "cylinder", limb);
      assert.equal(handle.kind, "handle");
      assert.equal(handle.aperture, 2 * shape.radius);
    }
  });

  test("reads each neutral point unchanged at the neutral pose and carries it with the placement", (): void => {
    const moved: IAutoMovieTransform = {
      ...IDENTITY,
      translation: { x: 1, y: 0, z: -2 },
    };
    for (const record of care.affordances) {
      close(
        requireArchetypeFixture(care.frame({ archetype: HORSE, placement: IDENTITY }, record.id)),
        record.frame,
        record.id,
      );
      close(
        requireArchetypeFixture(care.frame({ archetype: HORSE, placement: moved }, record.id)),
        {
          ...record.frame,
          translation: {
            x: record.frame.translation.x + 1,
            y: record.frame.translation.y,
            z: record.frame.translation.z - 2,
          },
        },
        record.id,
      );
    }
  });

  test("refuses a point the equid does not have", (): void => {
    assertArchetypeRefused(
      care.frame({ archetype: HORSE, placement: IDENTITY }, "withers"),
      { axis: "point", value: "withers" },
    );
  });
});
