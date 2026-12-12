import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSpace, IAutoMovieConstraintViolation } from "@automovie/interface";

import { validateSpace } from "./validateSpace";

const surface = (id: string): object => ({
  id,
  polygon: [
    { x: 0, y: 0, z: 0 },
    { x: 1, y: 0, z: 0 },
    { x: 1, y: 0, z: 1 },
    { x: 0, y: 0, z: 1 },
  ],
  height: { kind: "constant", height: 0 },
});

const paths = (surfaces: string[], walkable: string[]): string[] => {
  const result = validateSpace({
    space: { surfaces: surfaces.map(surface), walkable } as unknown as IAutoMovieSpace,
  });
  return result.success ? [] : result.errors.map((v: IAutoMovieConstraintViolation): string => v.path);
};

describe("validateSpace", (): void => {
  test("admits unique surfaces each walked once", (): void => {
    assert.deepEqual(paths(["floor", "stage"], ["floor", "stage"]), []);
    assert.deepEqual(paths(["floor"], []), []);
  });

  test("a repeated surface id is refused at the later surface", (): void => {
    assert.deepEqual(paths(["floor", "stage", "floor"], []), ["$input.surfaces[2].id"]);
  });

  test("a walkable id must resolve and appear once", (): void => {
    assert.deepEqual(paths(["floor"], ["roof", "floor", "floor"]), [
      "$input.walkable[0]",
      "$input.walkable[2]",
    ]);
  });

  test("each surface is admitted at its own index", (): void => {
    const result = validateSpace({
      space: {
        surfaces: [surface("floor"), { ...surface("stage"), availableStart: -1 }],
        walkable: [],
      } as unknown as IAutoMovieSpace,
    });
    assert.equal(result.success, false);
    assert.deepEqual(
      result.success ? [] : result.errors.map((v: IAutoMovieConstraintViolation): string => v.path),
      ["$input.surfaces[1].availableStart"],
    );
  });
});
