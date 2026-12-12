import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieBody, IAutoMovieVector3 } from "@automovie/interface";

import { supportPrepareMasses } from "./supportPrepareMasses";

function body(mass: number, centerOfMass: IAutoMovieVector3 | null): IAutoMovieBody {
  return { mass, centerOfMass };
}

describe("supportPrepareMasses", () => {
  test("places each massive link's centre through its live frame and skips massless links", () => {
    const read = supportPrepareMasses<"a" | "b" | "c">([
      { link: "a", body: body(2, { x: 1, y: 0, z: 0 }), shapes: [], parts: [] },
      { link: "b", body: body(0, null), shapes: [], parts: [] },
      { link: "c", body: body(5, { x: 0, y: 1, z: 0 }), shapes: [], parts: [] },
    ]);
    const frames = {
      a: { translation: { x: 10, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 2, y: 2, z: 2 } },
      c: { translation: { x: 0, y: 0, z: 5 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
    };
    const masses = read((link) => frames[link as "a" | "c"]);
    assert.deepEqual(masses, {
      success: true,
      value: [
        { mass: 2, centre: { x: 12, y: 0, z: 0 } },
        { mass: 5, centre: { x: 0, y: 1, z: 5 } },
      ],
    });
  });
  test("reports each absent mass centre before reading frames", () => {
    const read = supportPrepareMasses<"arm" | "leg" | "neck">([
      { link: "arm", body: body(1, null), shapes: [], parts: [] },
      { link: "leg", body: body(0, null), shapes: [], parts: [] },
      { link: "neck", body: body(2, null), shapes: [], parts: [] },
    ]);
    assert.deepEqual(read(() => { throw new Error("unread"); }), {
      success: false,
      value: null,
      errors: [
        {
          domain: "constraint", kind: "type", severity: "error",
          path: "$input[0].body.centerOfMass", value: null,
          expected: "a local centre of mass",
          reason: "the body of link arm declares no centre of mass",
          fix: "give link arm a centre for its declared mass",
        },
        {
          domain: "constraint", kind: "type", severity: "error",
          path: "$input[2].body.centerOfMass", value: null,
          expected: "a local centre of mass",
          reason: "the body of link neck declares no centre of mass",
          fix: "give link neck a centre for its declared mass",
        },
      ],
    });
  });
});
