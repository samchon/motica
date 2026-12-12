import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieImplicitRegion,
  IAutoMovieMesh,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
} from "@automovie/interface";

import type { AutoMovieEngineImplicitSkinning } from "../../skinning/AutoMovieEngineImplicitSkinning";
import { prepareMeshSelfContact } from "../mesh-crossing/prepareMeshSelfContact";
import { prepareSkinMeshInto } from "../skinning/prepareSkinMeshInto";
import {
  TEST_CAPSULE_HALF,
  TEST_CAPSULE_RADIUS,
  buildTestCapsules,
} from "../test/implicit-surface/buildTestCapsules";
import { fitImplicitRegion } from "./fitImplicitRegion";
import { prepareImplicitContact } from "./prepareImplicitContact";
import { prepareMeshContact } from "./prepareMeshContact";

function turn(
  axis: [number, number, number],
  angle: number,
): IAutoMovieQuaternion {
  const s: number = Math.sin(angle / 2);
  return {
    x: axis[0] * s,
    y: axis[1] * s,
    z: axis[2] * s,
    w: Math.cos(angle / 2),
  };
}

function bone(
  name: AutoMovieHumanoidBone,
  position: [number, number, number],
  rotation: IAutoMovieQuaternion,
): IAutoMovieResolvedBone {
  return {
    bone: name,
    localRotation: rotation,
    worldPosition: { x: position[0], y: position[1], z: position[2] },
    worldRotation: rotation,
  };
}

// Tube A rides the hips; tube B rests 7 cm above it, shared 0.7 to 0.3
// between the spine and the chest, so its skinning is blended.
const LIFT: number = 0.07;
const capsules = buildTestCapsules(LIFT);
const count: number = capsules.count;
const rest: IAutoMovieResolvedBone[] = [
  bone("hips", [0, 0, 0], turn([1, 0, 0], 0)),
  bone("spine", [0, 0, LIFT], turn([1, 0, 0], 0)),
  bone("chest", [0.05, 0, LIFT], turn([1, 0, 0], 0)),
];

function mesh(method: "linear" | "dual-quaternion"): IAutoMovieMesh {
  const boneIndices: number[] = [];
  const weights: number[] = [];
  for (let v: number = 0; v < 2 * count; ++v)
    if (v < count) {
      boneIndices.push(0, 0, 0, 0);
      weights.push(1, 0, 0, 0);
    } else {
      boneIndices.push(1, 2, 0, 0);
      weights.push(0.7, 0.3, 0, 0);
    }
  const vertexRegions: number[] = Array.from(
    { length: 2 * count },
    (_, v: number): number => (v < count ? 0 : 1),
  );
  const regions: IAutoMovieImplicitRegion[] = [0, 1].map(
    (r: number): IAutoMovieImplicitRegion => {
      const z: number = r * LIFT;
      const field: IAutoMovieImplicitRegion | null = fitImplicitRegion(
        capsules.positions,
        capsules.normals,
        Array.from({ length: count }, (_, v: number): number => r * count + v),
        [-TEST_CAPSULE_HALF, 0, z, TEST_CAPSULE_HALF, 0, z],
        [false, false],
        50,
      );
      assert.ok(field !== null);
      return field;
    },
  );
  return {
    positions: capsules.positions,
    normals: null,
    uvs: null,
    indices: capsules.indices,
    skin: { joints: ["hips", "spine", "chest"], boneIndices, weights, method },
    contact: {
      regions,
      carriers: ["hips", "spine"],
      vertexRegions,
      pairs: [[0, 1]],
      clearance: 2.5e-4,
    },
  };
}

// B lowered 8 mm into A and turned; the chest turns a little further.
const posed: IAutoMovieResolvedBone[] = [
  rest[0]!,
  bone("spine", [0, 0, 2 * TEST_CAPSULE_RADIUS - 0.008], turn([0, 0, 1], 0.2)),
  bone(
    "chest",
    [0.05, 0, 2 * TEST_CAPSULE_RADIUS - 0.008],
    turn([0, 0.6, 0.8], 0.25),
  ),
];

describe("prepareMeshContact", () => {
  for (const [height, share] of [[0.01, 0.49], [0.1, 0.500001]] as const)
    /**
     * @evidence contracts/development/common.md#meaningful-documentation Two rigid endpoints move 500 mm apart on a 100 mm base. This makes the requested stretch of two infeasible.
     * @evidence contracts/development/testing.md#behavioral-verification Drive the free apex almost halfway. Its slight horizontal error must relax even though the fixed edge remains long.
     * @evidence contracts/development/testing.md#independent-expectations The squared stretch along the base is already 25. Any horizontal offset at the apex introduces shear and increases the largest singular value above five, so minimum residual places it at the midpoint.
     */
    test(`relaxes an apex ${height} m above an overstretched rigid edge`, (): void => {
      const triangle: IAutoMovieMesh = {
        positions: [0, 0, 0, 0.1, 0, 0, 0.05, height, 0],
        indices: null,
        normals: null,
        uvs: null,
        skin: {
          joints: ["hips", "spine"],
          boneIndices: [0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0],
          weights: [1, 0, 0, 0, 1, 0, 0, 0, 1 - share, share, 0, 0],
          strain: { maximum: 2, radii: [height, height] },
        },
      };
      const result: AutoMovieEngineImplicitSkinning.IDisplacement =
        prepareMeshContact(triangle, rest).instantiate()([
          rest[0]!,
          bone("spine", [0.4, 0, LIFT], turn([1, 0, 0], 0)),
          rest[2]!,
        ]);
      assert.deepEqual([...result.vertices], [2]);
      assert.ok(Math.abs(result.shifts[0]!) < 0.25);
      const x: number = 0.05 + share * 0.4 + result.shifts[0]!;
      assert.ok(Math.abs(x - 0.25) < 1e-6, `apex x = ${x} m`);
    });

  for (const [width, radius] of [[0.1, 0.1], [1e-5, 0.01]] as const)
    /**
     * @evidence contracts/development/common.md#meaningful-documentation A square and a long narrow strip have the same change of skin weights along their 100 mm edges.
     * @evidence contracts/development/testing.md#behavioral-verification Move one carrier away, reset and repeat. The driven skin must limit strain without a contact field or a history.
     * @evidence contracts/development/testing.md#independent-expectations A stretch limit of two allows each long edge to reach at most 200 mm. Both free ends of the narrow strip can meet that limit exactly without compressing the strip. A common translation changes no edge and the seam must coincide exactly.
     */
    test(`limits a stretched quad across an attribute seam at width ${width} m`, (): void => {
      const source: IAutoMovieMesh = {
        positions: [0, 0, 0, 0.1, 0, 0, 0, width, 0, 0.1, width, 0, 0.1, 0, 0],
        indices: [0, 1, 2, 4, 3, 2],
        normals: null,
        uvs: null,
        skin: {
          method: "dual-quaternion",
          joints: ["hips", "spine"],
          boneIndices: Array.from({ length: 5 }, (): number[] => [
            0, 1, 0, 0,
          ]).flat(),
          weights: [0.9, 0.1, 0.9, 0.1, 0.1].flatMap((w: number): number[] => [
            w,
            1 - w,
            0,
            0,
          ]),
          strain: { maximum: 2, radii: [radius, radius] },
        },
      };
      const separate: IAutoMovieResolvedBone[] = [
        rest[0]!,
        bone("spine", [0.4, 0, LIFT], turn([1, 0, 0], 0)),
        rest[2]!,
      ];
      const project: AutoMovieEngineImplicitSkinning.IProjectMeshContact =
        prepareMeshContact(source, rest).instantiate();
      const resolve: ReturnType<typeof prepareSkinMeshInto> = prepareSkinMeshInto(
        source,
        rest,
      );
      const moved: Float64Array = resolve(separate, new Float64Array(15));
      assert.ok(moved[3]! - moved[0]! > 0.4);
      const result: AutoMovieEngineImplicitSkinning.IDisplacement =
        project(separate);
      assert.equal(result.regions, 0);
      result.vertices.forEach((v: number, i: number): void => {
        for (let d: number = 0; d < 3; ++d)
          moved[3 * v + d] = moved[3 * v + d]! + result.shifts[3 * i + d]!;
      });
      assert.deepEqual(moved.slice(3, 6), moved.slice(12, 15));
      for (const start of [0, 6]) {
        const span: number = Math.hypot(
          moved[start + 3]! - moved[start]!,
          moved[start + 4]! - moved[start + 1]!,
          moved[start + 5]! - moved[start + 2]!,
        );
        assert.ok(span <= 0.2 + 1e-9, `axial span ${span} m`);
        if (width < 0.1)
          assert.ok(span >= 0.2 - 1e-6, `undershoot ${0.2 - span} m`);
      }
      assert.equal(project(rest).vertices.length, 0);
      assert.deepEqual(project(separate), result);
    });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation An isosceles right triangle has one mixed apex and two rigid anchors.
   * @evidence contracts/development/testing.md#behavioral-verification Translate the apex's second joint by 20 mm, giving the apex a 10 mm change before reconstruction.
   * @evidence contracts/development/testing.md#independent-expectations The opposite angle is 45 degrees for the leg and 90 degrees for the hypotenuse. Stiffness is one half and the area penalty is one sixth, so the leg recovers three quarters of its extension. Compare at the renderer's one-micrometre tolerance.
   */
  test("reconstructs a screened triangle to the analytic displacement", (): void => {
    const source: IAutoMovieMesh = {
      positions: [0, 0, 0, 0.1, 0, 0, 0, 0.1, 0],
      indices: null,
      normals: null,
      uvs: null,
      skin: {
        joints: ["hips", "spine"],
        boneIndices: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0],
        weights: [1, 0, 0, 0, 1, 0, 0, 0, 0.5, 0.5, 0, 0],
        strain: { maximum: 2, radii: [0.1, 0.1] },
      },
    };
    const raised: IAutoMovieResolvedBone[] = [
      rest[0]!,
      bone("spine", [0, 0.02, LIFT], turn([1, 0, 0], 0)),
      rest[2]!,
    ];
    const result: AutoMovieEngineImplicitSkinning.IDisplacement =
      prepareMeshContact(source, rest).instantiate()(raised);
    assert.deepEqual([...result.vertices], [2]);
    assert.ok(Math.abs(result.shifts[1]! + 0.0075) < 1e-6);
    // The admitted normalization error changes neither the posed point nor
    // the physical screening length. Both weights still share the load equally.
    source.skin!.weights[8] = 0.49999975;
    source.skin!.weights[9] = 0.49999975;
    const scaled: AutoMovieEngineImplicitSkinning.IDisplacement =
      prepareMeshContact(source, rest).instantiate()(raised);
    assert.ok(Math.abs(scaled.shifts[1]! - result.shifts[1]!) < 1e-12);
    source.skin!.weights[8] = 0.5;
    source.skin!.weights[9] = 0.5;
    // A mixed face/neck vertex has half the area-weighted squared radius.
    // Its doubled screening penalty leaves 3/5 of the free correction.
    source.skin!.strain!.radii[1] = 0;
    const boundary: AutoMovieEngineImplicitSkinning.IDisplacement =
      prepareMeshContact(source, rest).instantiate()(raised);
    assert.ok(Math.abs(boundary.shifts[1]! + 0.006) < 1e-6);
    source.skin!.strain!.radii[0] = 0;
    assert.equal(prepareMeshContact(source, rest).instantiate()(raised).vertices.length, 0);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation A nonuniformly weighted tube presses against a rigid one.
   * @evidence contracts/development/testing.md#behavioral-verification Skin the combined sparse result from rest and compare it with two consecutive posed projections.
   * @evidence contracts/development/testing.md#independent-expectations The contact-only reader sees the reconstructed surface. A shared vertex must include both shifts exactly once to picometre precision.
   */
  test("resolves contact on the reconstructed surface", (): void => {
    const source: IAutoMovieMesh = mesh("dual-quaternion");
    source.skin!.strain = { maximum: 2, radii: [0, 0.02, 0.02] };
    for (let v: number = count; v < 2 * count; v += 2) {
      source.skin!.weights[4 * v] = 0.3;
      source.skin!.weights[4 * v + 1] = 0.7;
    }
    const separate: AutoMovieEngineImplicitSkinning.IDisplacement =
      prepareMeshContact({ ...source, contact: undefined }, rest).instantiate()(
        posed,
      );
    const expected: Float64Array = prepareSkinMeshInto(source, rest)(
      posed,
      new Float64Array(6 * count),
    );
    separate.vertices.forEach((v: number, i: number): void => {
      for (let d: number = 0; d < 3; ++d)
        expected[3 * v + d] =
          expected[3 * v + d]! + separate.shifts[3 * i + d]!;
    });
    const crease: AutoMovieEngineImplicitSkinning.IProjection =
      prepareImplicitContact({
        ...source.contact!,
        carriers: [0, 1],
        restBones: rest,
        restPositions: source.positions,
      })(posed, expected);
    assert.ok(
      crease.vertices.some((v: number): boolean =>
        separate.vertices.includes(v),
      ),
    );
    crease.vertices.forEach((v: number, i: number): void => {
      for (let d: number = 0; d < 3; ++d)
        expected[3 * v + d] = expected[3 * v + d]! + crease.shifts[3 * i + d]!;
    });
    const combined: AutoMovieEngineImplicitSkinning.IDisplacement =
      prepareMeshContact(source, rest).instantiate()(posed);
    const landed: Float64Array = prepareSkinMeshInto(
      {
        ...source,
        targets: [
          {
            name: "combined",
            indices: [...combined.vertices],
            positions: [...combined.positions],
            normals: null,
          },
        ],
      },
      rest,
    )(posed, new Float64Array(6 * count), [1]);
    for (let i: number = 0; i < landed.length; ++i)
      assert.ok(Math.abs(landed[i]! - expected[i]!) <= 1e-12);
  });

  for (const method of ["linear", "dual-quaternion"] as const)
    test(`skins its rest displacements onto the crease by ${method} skinning`, () => {
      const source: IAutoMovieMesh = mesh(method);
      const skin = prepareSkinMeshInto(source, rest);
      const positions: Float64Array = skin(
        posed,
        new Float64Array(6 * count),
      ).slice();
      const resolved: AutoMovieEngineImplicitSkinning.IDisplacement =
        prepareMeshContact(source, rest).instantiate()(posed);
      assert.ok(resolved.vertices.length > 0);

      // Skinning the rest displacements as a sparse target lands each moved
      // vertex on its projection.
      const displaced: IAutoMovieMesh = {
        ...source,
        targets: [
          {
            name: "contact",
            indices: [...resolved.vertices],
            positions: [...resolved.positions],
            normals: null,
          },
        ],
      };
      const landed: Float64Array = prepareSkinMeshInto(displaced, rest)(
        posed,
        new Float64Array(6 * count),
        [1],
      );
      const expected: Float64Array = positions.slice();
      resolved.vertices.forEach((v: number, at: number): void => {
        for (let k: number = 0; k < 3; ++k)
          expected[3 * v + k] =
            expected[3 * v + k]! + resolved.shifts[3 * at + k]!;
      });
      for (let i: number = 0; i < expected.length; ++i)
        assert.ok(
          Math.abs(landed[i]! - expected[i]!) <= 1e-12,
          `[${i}]: ${landed[i]} against ${expected[i]}`,
        );

      const half: number = capsules.indices.length / 6;
      const crossings = (at: Float64Array): number =>
        prepareMeshSelfContact(source)(at).crossings.filter(
          (c): boolean => c.triangle < half !== c.other < half,
        ).length;
      assert.ok(crossings(positions) > 0);
      assert.equal(crossings(landed), 0);
    });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Separate instances see a press, separation and repeated contact.
   * @evidence contracts/development/testing.md#behavioral-verification The separated pose has a getter on a joint that influences skin without carrying a field. Reading it fails the test.
   * @evidence contracts/development/testing.md#independent-expectations The separated bounds cannot overlap. Replaying the same pose restores its sparse membership and displacement within one picometre, well below the projection stopping distance.
   */
  test("gates skinning by posed bounds and isolates two projectors", (): void => {
    const source: IAutoMovieMesh = mesh("linear");
    const prepared: AutoMovieEngineImplicitSkinning.IMeshContact =
      prepareMeshContact(source, rest);
    const first: AutoMovieEngineImplicitSkinning.IProjectMeshContact =
      prepared.instantiate();
    const second: AutoMovieEngineImplicitSkinning.IProjectMeshContact =
      prepared.instantiate();
    const pressed: AutoMovieEngineImplicitSkinning.IDisplacement = first(posed);
    assert.ok(pressed.vertices.length > 0);
    // The chest influences the skin but carries no field. A separated pose
    // should never consult its transform.
    const far: IAutoMovieResolvedBone[] = [
      rest[0]!,
      bone("spine", [0, 0, 1], turn([1, 0, 0], 0)),
      {
        ...rest[2]!,
        get worldPosition(): never {
          throw new Error("skinned outside the field bounds");
        },
      },
    ];
    assert.equal(second(far).regions, 0);
    assert.equal(first(far).vertices.length, 0);
    for (const repeated of [second(posed), first(posed)]) {
      assert.deepEqual(repeated.vertices, pressed.vertices);
      for (const key of ["positions", "shifts"] as const) {
        assert.equal(repeated[key].length, pressed[key].length);
        repeated[key].forEach((value: number, i: number): void => {
          assert.ok(Math.abs(value - pressed[key][i]!) <= 1e-12);
        });
      }
    }
  });

  test("refuses a mesh without contact or with an unknown carrier", () => {
    const source: IAutoMovieMesh = mesh("linear");
    assert.throws(
      () => prepareMeshContact({ ...source, contact: undefined }, rest),
      /needs a mesh with contact/,
    );
    assert.throws(
      () =>
        prepareMeshContact(
          {
            ...source,
            contact: { ...source.contact!, carriers: ["hips", "neck"] },
          },
          rest,
        ),
      /carrier neck is not a rest bone/,
    );
  });
});
