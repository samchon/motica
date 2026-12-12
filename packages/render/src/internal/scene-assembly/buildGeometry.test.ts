import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineGeometry } from "@automovie/engine";
import type {
  IAutoMovieMesh,
  IAutoMovieTessellation,
} from "@automovie/interface";
import * as THREE from "three";

import { buildGeometry } from "./buildGeometry";

function build(input: Parameters<typeof buildGeometry>[0]): THREE.BufferGeometry {
  const result: ReturnType<typeof buildGeometry> = buildGeometry(input);
  assert(result.success);
  return result.value;
}

describe("buildGeometry", (): void => {
  // One triangle in the z = 0 plane, counter-clockwise from +z.
  const triangle: IAutoMovieMesh = {
    positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
    normals: null,
    indices: [0, 1, 2],
    skin: null,
    uvs: null,
  };

  function array(attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined): number[] {
    assert.ok(attribute !== undefined);
    return Array.from(attribute.array as ArrayLike<number>);
  }

  test("uploads a primitive's engine tessellation", (): void => {
    const shape = { type: "sphere", radius: 1 } as const;
    const expected: IAutoMovieTessellation = AutoMovieEngineGeometry.tessellate(shape);
    const geometry: THREE.BufferGeometry = build({ type: "primitive", shape });
    assert.deepEqual(array(geometry.getAttribute("position")), Array.from(Float32Array.from(expected.positions)));
    assert.deepEqual(array(geometry.getAttribute("normal")), Array.from(Float32Array.from(expected.normals)));
    assert.deepEqual(array(geometry.getIndex() ?? undefined), expected.indices);
    geometry.dispose();
  });

  test("uploads one UV set, colours, relief weights and skin of a raw mesh", (): void => {
    const geometry: THREE.BufferGeometry = build({
      type: "mesh",
      mesh: {
        ...triangle,
        normals: [0, 0, 1, 0, 0, 1, 0, 0, 1],
        uvs: [0, 0, 1, 0, 0, 1],
        colors: [1, 0, 0, 0, 1, 0, 0, 0, 1],
        reliefWeights: [1, 0.5, 0],
        skin: {
          joints: ["hips", "spine", "chest"],
          boneIndices: [0, 1, 0, 0, 1, 0, 0, 0, 2, 1, 0, 0],
          weights: [0.5, 0.5, 0, 0, 1, 0, 0, 0, 0.75, 0.25, 0, 0],
        },
      },
    });
    assert.deepEqual(array(geometry.getAttribute("uv")), [0, 0, 1, 0, 0, 1]);
    assert.equal(geometry.hasAttribute("uv1"), false);
    assert.deepEqual(array(geometry.getAttribute("color")), [1, 0, 0, 0, 1, 0, 0, 0, 1]);
    assert.deepEqual(array(geometry.getAttribute("reliefWeight")), [1, 0.5, 0]);
    assert.ok(geometry.getAttribute("skinIndex").array instanceof Uint16Array);
    assert.deepEqual(array(geometry.getAttribute("skinIndex")), [0, 1, 0, 0, 1, 0, 0, 0, 2, 1, 0, 0]);
    assert.deepEqual(array(geometry.getAttribute("skinWeight")), [0.5, 0.5, 0, 0, 1, 0, 0, 0, 0.75, 0.25, 0, 0]);
    geometry.dispose();
  });

  test("uploads a part skin's influences as the skin attributes", (): void => {
    const rest = {
      translation: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
    const geometry: THREE.BufferGeometry = build({
      type: "mesh",
      mesh: {
        ...triangle,
        partSkin: {
          joints: ["thigh", "shin"],
          binds: [rest, rest],
          boneIndices: [0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0],
          weights: [1, 0, 0, 0, 0.5, 0.5, 0, 0, 1, 0, 0, 0],
        },
      },
    });
    assert.ok(geometry.getAttribute("skinIndex").array instanceof Uint16Array);
    assert.deepEqual(array(geometry.getAttribute("skinIndex")), [0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0]);
    assert.deepEqual(array(geometry.getAttribute("skinWeight")), [1, 0, 0, 0, 0.5, 0.5, 0, 0, 1, 0, 0, 0]);
    geometry.dispose();
  });

  test("computes vertex normals only for a mesh without authored ones", (): void => {
    const geometry: THREE.BufferGeometry = build({ type: "mesh", mesh: triangle });
    // The counter-clockwise triangle faces +z.
    assert.deepEqual(array(geometry.getAttribute("normal")), [0, 0, 1, 0, 0, 1, 0, 0, 1]);
    assert.equal(geometry.hasAttribute("uv"), false);
    assert.equal(geometry.hasAttribute("skinIndex"), false);
    geometry.dispose();
  });

  test("turns morph targets into named relative deltas with zero normals where a target has none", (): void => {
    // Dyadic deltas are exact in float32.
    const bend = { name: "bend", positions: [0, 0, 0, 0, 0, 0.5, 0, 0, 0], normals: [0, 0, 0, 0.25, 0, -0.125, 0, 0, 0] };
    const shift = { name: "shift", positions: [0.25, 0, 0, 0.25, 0, 0, 0.25, 0, 0], normals: null };
    const geometry: THREE.BufferGeometry = build({ type: "mesh", mesh: { ...triangle, targets: [bend, shift] } });
    assert.equal(geometry.morphTargetsRelative, true);
    const positions = geometry.morphAttributes.position!;
    const normals = geometry.morphAttributes.normal!;
    assert.deepEqual(positions.map(({ name }): string => name), ["bend", "shift"]);
    assert.deepEqual(normals.map(({ name }): string => name), ["bend", "shift"]);
    assert.deepEqual(array(positions[1]), shift.positions);
    assert.deepEqual(array(normals[0]), bend.normals);
    assert.deepEqual(array(normals[1]), new Array(9).fill(0));
    const positionOnly: THREE.BufferGeometry = build({ type: "mesh", mesh: { ...triangle, targets: [shift] } });
    assert.equal(positionOnly.morphAttributes.normal, undefined);
    geometry.dispose();
    positionOnly.dispose();
  });
});
