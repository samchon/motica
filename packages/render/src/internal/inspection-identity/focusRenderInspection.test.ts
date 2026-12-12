import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMark } from "@automovie/interface";
import * as THREE from "three";

import { focusRenderInspection } from "./focusRenderInspection";

describe("focusRenderInspection", (): void => {
  /** A 2 m cube centred on `x`. */
  function cube(x: number): THREE.Mesh {
    const mesh: THREE.Mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2));
    mesh.position.x = x;
    mesh.updateMatrixWorld(true);
    return mesh;
  }

  function mark(path: string, flagged: boolean, points: number[]): { mark: IAutoMovieMark; anchor: null } {
    return {
      mark: { path, kind: "flag", label: path, color: 0, shape: { type: "points", points }, flagged, anchor: null },
      anchor: null,
    };
  }

  const objects = [
    { path: "a", object: cube(0) },
    { path: "b", object: cube(5) },
  ];
  const note = mark("note", false, [-9, -9, -9]);
  const marks = [mark("flag", true, [0, 0, 0, 2, 4, 6]), note];

  test("frames the drawn objects and marks a pattern matches", (): void => {
    assert.deepEqual(focusRenderInspection({ focus: { type: "pattern", pattern: "b" }, objects, marks: [] }), {
      min: { x: 4, y: -1, z: -1 },
      max: { x: 6, y: 1, z: 1 },
    });
    assert.deepEqual(focusRenderInspection({ focus: { type: "pattern", pattern: "a" }, objects, marks }), {
      min: { x: -1, y: -1, z: -1 },
      max: { x: 1, y: 1, z: 1 },
    });
  });

  test("frames only the flagged marks for the flagged focus", (): void => {
    assert.deepEqual(focusRenderInspection({ focus: { type: "flagged" }, objects, marks }), {
      min: { x: 0, y: 0, z: 0 },
      max: { x: 2, y: 4, z: 6 },
    });
  });

  test("reevaluates the drawn paths underneath a repeated focus pattern", (): void => {
    const focus: { type: "pattern"; pattern: string } = { type: "pattern", pattern: "actor/**" };
    assert.deepEqual(
      focusRenderInspection({ focus, objects: [{ ...objects[0]!, path: "actor/torso" }], marks: [] }),
      { min: { x: -1, y: -1, z: -1 }, max: { x: 1, y: 1, z: 1 } },
    );
    assert.deepEqual(
      focusRenderInspection({ focus, objects: [{ ...objects[1]!, path: "actor/hand" }], marks: [] }),
      { min: { x: 4, y: -1, z: -1 }, max: { x: 6, y: 1, z: 1 } },
    );
  });

  test("refuses a focus that frames nothing", (): void => {
    assert.throws(
      (): unknown => focusRenderInspection({ focus: { type: "pattern", pattern: "zzz" }, objects, marks }),
      { message: 'Inspection focus "zzz" matches nothing drawn' },
    );
    assert.throws(
      (): unknown => focusRenderInspection({ focus: { type: "flagged" }, objects, marks: [note] }),
      { message: "Inspection focus @flagged has nothing to frame: no mark is flagged" },
    );
  });
});
