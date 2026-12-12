import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieModel } from "@automovie/interface";

import { entityFromModel } from "./entityFromModel";
import { prepareEntity } from "./prepareEntity";
import { prepareEntityDraw } from "./prepareEntityDraw";

const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };

describe("prepareEntityDraw", (): void => {
  test("rotates a hinged door panel around its hinge origin while preserving part scale", (): void => {
    const doorModel: IAutoMovieModel = {
      id: "door",
      name: "Door",
      origin: "generated",
      skeleton: null,
      materials: [],
      parts: [
        {
          id: "leaf",
          name: null,
          geometry: { type: "primitive", shape: { type: "box", width: 0.9, height: 2, depth: 0.05 } },
          material: null,
          attachedBone: null,
          transform: {
            translation: { x: 0.45, y: 1, z: 0 },
            rotation: IDENTITY,
            scale: { x: 1, y: 2, z: 1 },
          },
        },
      ],
      affordances: [
        {
          id: "hinge",
          kind: "hinge",
          frame: { translation: { x: 0, y: 1, z: 0 }, rotation: IDENTITY, scale: { x: 1, y: 1, z: 1 } },
          extent: null,
          travel: 90,
          parts: ["leaf"],
        } as IAutoMovieAffordance,
      ],
      asset: null,
      body: null,
    };

    const prepared = prepareEntity(entityFromModel(doorModel));
    const draw = prepareEntityDraw(doorModel, prepared);
    const opened = draw({
      root: { position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY },
      links: {},
      travels: { hinge: 90 },
    });

    // Hinge at (0, 1, 0) turns +90° about +Y -> offset (0.45, 0, 0) rotates to (0, 0, -0.45)!
    const leaf = opened.parts[0]!.transform!;
    assert.ok(Math.abs(leaf.translation.x) <= 1e-12);
    assert.ok(Math.abs(leaf.translation.y - 1) <= 1e-12);
    assert.ok(Math.abs(leaf.translation.z + 0.45) <= 1e-12);
    assert.deepEqual(leaf.scale, { x: 1, y: 2, z: 1 });
  });

  test("refuses a link body that lists a part-skinned part, which would move twice", (): void => {
    const rest = { translation: { x: 0, y: 0, z: 0 }, rotation: IDENTITY, scale: { x: 1, y: 1, z: 1 } };
    const sheathed = (listed: string[]): IAutoMovieModel => ({
      id: "limb",
      name: "Limb",
      origin: "generated",
      skeleton: null,
      materials: [],
      parts: [
        { id: "bar", name: null, geometry: { type: "primitive", shape: { type: "box", width: 0.1, height: 0.5, depth: 0.1 } }, material: null, attachedBone: null, transform: null },
        {
          id: "sheath",
          name: null,
          geometry: {
            type: "mesh",
            mesh: {
              positions: [0, 0, 0, 0.1, 0, 0, 0, 0.1, 0],
              normals: null,
              uvs: null,
              indices: [0, 1, 2],
              skin: null,
              partSkin: { joints: ["bar"], binds: [rest], boneIndices: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], weights: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] },
            },
          },
          material: null,
          attachedBone: null,
          transform: null,
        },
      ],
      affordances: [
        { id: "hinge", kind: "hinge", frame: rest, extent: null, travel: 90, parts: listed } as IAutoMovieAffordance,
      ],
      asset: null,
      body: null,
    });
    const free = sheathed(["bar"]);
    prepareEntityDraw(free, prepareEntity(entityFromModel(free)));
    const carried = sheathed(["bar", "sheath"]);
    assert.throws(
      () => prepareEntityDraw(carried, prepareEntity(entityFromModel(carried))),
      /Part sheath deforms by its part skin and rides no link/,
    );
  });
});
