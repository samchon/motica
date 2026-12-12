import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieInspectionRequest } from "@automovie/interface";

import { formatInspectionRequest } from "./formatInspectionRequest";
import { parseInspectionRequest } from "./parseInspectionRequest";

describe("parseInspectionRequest", (): void => {
  function read(values: readonly (readonly [string, string])[]): IAutoMovieInspectionRequest {
    const map: Map<string, string> = new Map(values);
    return parseInspectionRequest((key: string): string | undefined => map.get(key));
  }

  function again(request: IAutoMovieInspectionRequest): IAutoMovieInspectionRequest {
    return read(formatInspectionRequest(request));
  }

  test("asks for nothing when every key is absent", (): void => {
    assert.deepEqual(read([]), {
      parts: [],
      hide: [],
      shade: "beauty",
      depth: "linear",
      pose: "coco18",
      surface: true,
      marks: [],
      sliver: null,
      section: null,
      xray: false,
      stroke: 3,
      label: [],
      color: [],
      trail: [],
      reach: 1,
      ticks: 5,
      grid: null,
      underlay: null,
      pick: [],
    });
  });

  test("reads the depth and pose presets and round-trips the non-defaults", (): void => {
    const request: IAutoMovieInspectionRequest = read([
      ["shade", "depth"],
      ["depth", "relative"],
      ["pose", "bone-segments"],
    ]);
    assert.deepEqual([request.depth, request.pose], [
      "relative",
      "bone-segments",
    ]);
    assert.deepEqual(formatInspectionRequest(request), [
      ["shade", "depth"],
      ["depth", "relative"],
      ["pose", "bone-segments"],
    ]);
    assert.deepEqual(again(request).depth, "relative");
    // The defaults are never written.
    assert.deepEqual(formatInspectionRequest(read([])), []);
  });

  test("reads a grid and a corner underlay with their defaults and options", (): void => {
    // The table's defaults: a 1 m step on the floor at 0, and half opacity.
    const plain: IAutoMovieInspectionRequest = read([
      ["grid", "-1,-2,2,1"],
      ["underlay", "plan:0,0,8,6"],
    ]);
    assert.deepEqual(
      [plain.grid, plain.underlay],
      [
        { min: { x: -1, z: -2 }, max: { x: 2, z: 1 }, y: 0, step: 1 },
        { kind: "corners", name: "plan", min: { x: 0, z: 0 }, max: { x: 8, z: 6 }, y: 0, opacity: 0.5 },
      ],
    );
    const options: IAutoMovieInspectionRequest = read([
      ["grid", "0,0,3,3@step=0.5@y=0.1"],
      ["underlay", "plan:0,0,8,6@opacity=0.4@y=0.01"],
    ]);
    assert.deepEqual(
      [options.grid?.step, options.grid?.y, options.underlay?.y, options.underlay?.opacity],
      [0.5, 0.1, 0.01, 0.4],
    );
    assert.deepEqual(again(plain), plain);
    assert.deepEqual(again(options), options);
  });

  test("reads an underlay's two pins and writes them back as pins", (): void => {
    const pinned: IAutoMovieInspectionRequest = read([["underlay", "bar@pin=0,0,0,0@pin=400,0,0,8@opacity=0.3"]]);
    assert.deepEqual(pinned.underlay, {
      kind: "pins",
      name: "bar",
      pins: [
        { pixel: { u: 0, v: 0 }, floor: { x: 0, z: 0 } },
        { pixel: { u: 400, v: 0 }, floor: { x: 0, z: 8 } },
      ],
      y: 0,
      opacity: 0.3,
    });
    assert.deepEqual(formatInspectionRequest(pinned), [["underlay", "bar@pin=0,0,0,0@pin=400,0,0,8@y=0@opacity=0.3"]]);
    assert.deepEqual(again(pinned), pinned);
  });

  test("refuses a grid or underlay it cannot draw", (): void => {
    const refusals: readonly (readonly [string, string])[] = [
      ["grid", "2,0,1,1"],
      ["grid", "0,0,1,1@step=0"],
      ["grid", "0,0,2000,1"],
      ["grid", "0,0,1,1@size=2"],
      ["underlay", "plan:0,0,1,1@opacity=1.5"],
      ["underlay", ":0,0,1,1"],
      ["underlay", "bar@pin=10,20,0,0@pin=10,20,5,0"],
      ["underlay", "bar@pin=0,0,3,4@pin=100,0,3,4"],
      ["underlay", "bar@pin=0,0,0,0"],
      ["underlay", "bar@pin=0,0,0,0@pin=1,0,1,0@pin=2,0,2,0"],
      ["underlay", "bar@pin=0,0,0@pin=1,0,1,0"],
    ];
    for (const refused of refusals)
      assert.throws((): unknown => read([refused]), Error, refused.join("="));
  });

  test("reads pick points in order, writes them back and refuses a point outside the frame or without both fractions", (): void => {
    assert.deepEqual(read([["pick", "0.5:0.25, 1:0"]]).pick, [
      { u: 0.5, v: 0.25 },
      { u: 1, v: 0 },
    ]);
    assert.deepEqual(formatInspectionRequest(read([["pick", "0.5:0.25, 1:0"]])), [["pick", "0.5:0.25,1:0"]]);
    for (const refused of ["1.5:0", "0.5", "0.5:-0.1"])
      assert.throws((): unknown => read([["pick", refused]]), Error, refused);
  });

  test("names the key, the text and what is accepted for an unknown shade or switch", (): void => {
    assert.throws((): unknown => read([["shade", "glass"]]), /Inspection shade "glass" is not one of .*\bclay\b/u);
    assert.throws((): unknown => read([["xray", "maybe"]]), /xray/u);
    assert.throws((): unknown => read([["depth", "metric"]]), /Inspection depth preset "metric" is not one of .*\brelative\b/u);
    assert.throws((): unknown => read([["pose", "openpose"]]), /Inspection pose preset "openpose" is not one of .*\bcoco18\b/u);
  });
});
