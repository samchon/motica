import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, throwsError } from "@automovie/config";
import {
  AutoMovieEngineGeometry,
  AutoMovieEngineKinematics,
  AutoMovieEngineMaterial,
  AutoMovieEngineSkinning,
} from "@automovie/engine";
import {
  AutoMovieHumanoidBone,
  type IAutoMovieMaterial,
  type IAutoMovieMaterialWear,
  type IAutoMovieMeasureFeatureEdges,
  type IAutoMovieMesh,
  type IAutoMovieModel,
  type IAutoMovieModelPart,
  type IAutoMoviePose,
  type IAutoMovieSampleProceduralSurface,
  type IAutoMovieVector3,
} from "@automovie/interface";
import * as THREE from "three";

import {
  AutoMovieRenderSceneLayout,
  AutoMovieRenderThreeKind,
  type IAutoMovieRenderMaterialShaderSource,
  type IAutoMovieRenderModelObject,
} from "../../index";
import type { PosedSkinnedMesh } from "../skeletal-pose/PosedSkinnedMesh";
import { morphTargetDriversOf } from "../skeletal-pose/morphTargetDriversOf";
import { prepareApplyPose } from "../skeletal-pose/prepareApplyPose";
import { createModel } from "../test/engine/createModel";
import { primitivePart } from "../test/engine/primitivePart";
import { compileMaterialShaderSource } from "../test/render/compileMaterialShaderSource";
import { createMorphRegionTubeModel } from "../test/render/createMorphRegionTubeModel";
import { createSkinnedTubeModel } from "../test/render/createSkinnedTubeModel";
import { singleMaterial } from "../test/render/singleMaterial";
import { vertexColourMesh } from "../test/render/vertexColourMesh";
import { vertexColourModel } from "../test/render/vertexColourModel";
import { isMorphRegionMesh } from "./isMorphRegionMesh";

describe("attached bones", (): void => {
  /**
   * A rigid part naming an absent attachment bone must throw instead of silently
   * parenting to the model root, which formerly left a held prop at the origin.
   *
   * Scenarios:
   *
   * 1. `attachedBone: "rightHand"` on a skeleton without that bone throws naming the
   *    part and the bone.
   * 2. Negative twin: the same part attached to an existing bone rides that bone
   *    (parented under it, not the group).
   * 3. `attachedBone: null` still parents the part to the model group.
   *
   */
  test("refuses a rigid part naming an absent attachment bone", (): void => {
    function sword(
      attachedBone: AutoMovieHumanoidBone | null,
    ): IAutoMovieModelPart {
      return {
        ...primitivePart("sword", {
          type: "box" as const,
          width: 0.05,
          height: 0.7,
          depth: 0.05,
        }),
        attachedBone,
      };
    }

    // 1. unknown attachedBone throws with the part and bone named
    assert.ok(throwsError(
        (): ReturnType<typeof AutoMovieRenderSceneLayout.buildModel> =>
          AutoMovieRenderSceneLayout.buildModel({
            ...createModel(),
            parts: [sword("rightHand")],
          }),
        ['part "sword"', 'missing bone "rightHand"'],
      ),
    );

    // 2. negative twin: a known attachedBone rides that bone
    const model: ReturnType<typeof createModel> = createModel();
    const knownBone: AutoMovieHumanoidBone = model.skeleton!.bones[0]!.bone;
    const built: ReturnType<typeof AutoMovieRenderSceneLayout.buildModel> =
      AutoMovieRenderSceneLayout.buildModel({
        ...model,
        parts: [sword(knownBone)],
      });
    const bone: THREE.Object3D = built.bones.get(knownBone)!;
    assert.deepEqual(bone.children.some(
        (child: THREE.Object3D): boolean => child.name === "sword",
      ),
      true,
    );

    // 3. a null attachedBone still parents to the model group
    const loose: ReturnType<typeof AutoMovieRenderSceneLayout.buildModel> =
      AutoMovieRenderSceneLayout.buildModel({
        ...createModel(),
        parts: [sword(null)],
      });
    assert.deepEqual(loose.object.children.some(
        (child: THREE.Object3D): boolean => child.name === "sword",
      ),
      true,
    );
  });
});

describe("vertex colour", (): void => {
  /**
   * Exercises independent RGB-bearing and bare material/geometry variants of one
   * existing generated model.
   *
   * Scenarios:
   *
   * 1. Colored and bare neighboring parts retain exact CPU RGB/base-color inputs and
   *    independent attribute/vertexColors variants while sharing materials within
   *    each kind.
   * 2. Null/missing materials and primitive geometry retain their appropriate
   *    fallback variants, then actual local geometry/material owners are
   *    disposed.
   *
   */
  test("builds RGB-bearing and bare variants of one model with separate materials and attributes", (): void => {
    const colored: import("@automovie/interface").IAutoMovieMesh =
      vertexColourMesh();
    const {
      colors: _colors,
      ...bare
    }: import("@automovie/interface").IAutoMovieMesh = colored;
    const model: import("@automovie/interface").IAutoMovieModel =
      vertexColourModel([colored, bare, colored, bare, colored, bare]);
    model.parts[4]!.material = null;
    model.parts[5]!.material = "absent";
    model.parts.push({
      ...model.parts[0]!,
      id: "primitive",
      geometry: {
        type: "primitive",
        shape: { type: "box", width: 1, height: 1, depth: 1 },
      },
    });
    const built: IAutoMovieRenderModelObject =
      AutoMovieRenderSceneLayout.buildModel(model);
    const parts: THREE.Mesh[] = [...built.parts.values()].filter(
      (part: THREE.Object3D): part is THREE.Mesh =>
        AutoMovieRenderThreeKind.isMesh(part),
    );
    assert.deepEqual(parts.map(
        (p: THREE.Mesh): boolean => singleMaterial(p.material).vertexColors,
      ),
      [true, false, true, false, true, false, false],
    );
    const uploaded: ArrayLike<number> =
      parts[0]!.geometry.getAttribute("color").array;
    assert.ok(uploaded.length === colored.colors!.length &&
        Array.from(uploaded).every((value: number, index: number): boolean =>
          nclose(value, colored.colors![index]!, 0),
        ),
    );
    assert.ok(!parts[1]!.geometry.hasAttribute("color"),
    );
    assert.ok(parts[0]!.material === parts[2]!.material &&
        parts[1]!.material === parts[3]!.material &&
        parts[0]!.material !== parts[1]!.material &&
        parts[6]!.material === parts[1]!.material,
    );
    const baseColor: import("@automovie/interface").IAutoMovieColor =
      model.materials[0]!.baseColor;
    assert.ok([parts[0]!, parts[1]!].every((part: THREE.Mesh): boolean => {
        const material: THREE.Material = singleMaterial(part.material);
        return (
          AutoMovieRenderThreeKind.isMeshStandardMaterial(material) &&
          nclose(material.color.r, baseColor.r, 0) &&
          nclose(material.color.g, baseColor.g, 0) &&
          nclose(material.color.b, baseColor.b, 0)
        );
      }),
    );
    for (const part of parts) part.geometry.dispose();
    for (const mat of new Set(
      parts.map((p: THREE.Mesh): THREE.Material => singleMaterial(p.material)),
    ))
      mat.dispose();
  });
});

describe("anisotropy tangents", (): void => {
  /**
   * Eligible rigid anisotropic meshes receive unit tangents without replacing
   * mapped/deforming frames.
   *
   * Scenarios:
   *
   * 1. A very short wide strip has unit orthogonal tangent/bitangent and the
   *    authored root-tip direction.
   * 2. Mirrored UVs change handedness, not tangent length; an isotropic twin keeps
   *    its existing attribute set.
   * 3. A 90 degree position morph, skeletal binding and transformed
   *    normal/detail/overlay maps retain their derivative-frame route.
   * 4. Collapsed UVs cannot publish a zero explicit tangent as a supported unit
   *    frame.
   *
   */
  test("gives eligible rigid anisotropic meshes unit tangents without replacing mapped or deforming frames", (): void => {
    const base: IAutoMovieModel = createModel();
    for (const mirrored of [false, true])
      for (const mode of [
        "rigid",
        "mapped",
        "morph",
        "skin",
        "zero-uv",
      ] as const) {
        const mapped: boolean = mode === "mapped";
        const definition: IAutoMovieMaterial = {
          ...base.materials[0]!,
          anisotropy: { strength: 0.3, rotationDeg: 90, texture: null },
          ...(mapped
            ? {
                normalTexture: {
                  asset: "coarse",
                  texCoord: 0 as const,
                  colorSpace: "linear" as const,
                  transform: {
                    offset: { x: 0, y: 0 },
                    scale: { x: 1, y: 1 },
                    rotationDeg: 90,
                  },
                },
                detailNormalTexture: "detail",
                overlays: [
                  {
                    baseColorTexture: "overlay",
                    blend: "multiply" as const,
                    strength: 0.5,
                  },
                ],
              }
            : {}),
        };
        const part: IAutoMovieModelPart = {
          id: "strip",
          name: "strip",
          material: definition.id,
          attachedBone: null,
          transform: null,
          geometry: {
            type: "mesh",
            mesh: {
              positions: [0, 0, 0, 0.1, 0, 0, 0, 0.00001, 0, 0.1, 0.00001, 0],
              normals: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
              uvs:
                mode === "zero-uv"
                  ? new Array(8).fill(0)
                  : mirrored
                    ? [0.1875, 0, 0, 0, 0.1875, 1, 0, 1]
                    : [0, 0, 0.1875, 0, 0, 1, 0.1875, 1],
              indices: [0, 1, 3, 0, 3, 2],
              skin:
                mode === "skin"
                  ? {
                      joints: [base.skeleton!.bones[0]!.bone],
                      boneIndices: new Array(16).fill(0),
                      weights: Array.from(
                        { length: 16 },
                        (_: unknown, k: number): number => (k % 4 === 0 ? 1 : 0),
                      ),
                    }
                  : null,
              targets:
                mode === "morph"
                  ? [
                      {
                        name: "turn",
                        positions: [
                          0, 0, 0, -0.1, 0.1, 0, -0.00001, -0.00001, 0, -0.10001,
                          0.09999, 0,
                        ],
                        normals: null,
                      },
                    ]
                  : undefined,
            },
          },
        };
        const original: string = JSON.stringify(part);
        for (const anisotropic of [true, false]) {
          const textures: THREE.Texture[] = [];
          const output: ReturnType<typeof AutoMovieRenderSceneLayout.buildModel> = AutoMovieRenderSceneLayout.buildModel(
            {
              ...base,
              parts: [part],
              materials: [
                {
                  ...definition,
                  anisotropy: anisotropic ? definition.anisotropy : undefined,
                },
              ],
            },
            (): THREE.Texture => {
              const texture: THREE.Texture = new THREE.Texture();
              textures.push(texture);
              return texture;
            },
          );
          const mesh: THREE.Object3D | undefined = output.parts.get("strip");
          if (mesh === undefined || !AutoMovieRenderThreeKind.isMesh(mesh))
            throw new Error("Expected the strip mesh");
          const expected: boolean = anisotropic && mode === "rigid";
          assert.ok( mesh.geometry.hasAttribute("tangent") === expected,
          );
          if (expected) {
            const tangent:
              | THREE.BufferAttribute
              | THREE.InterleavedBufferAttribute =
              mesh.geometry.getAttribute("tangent");
            for (let k: number = 0; k < tangent.count; ++k) {
              const x: number = tangent.getX(k);
              const y: number = tangent.getY(k);
              const z: number = tangent.getZ(k);
              const sign: number = tangent.getW(k);
              assert.ok(
                  nclose(Math.hypot(x, y, z), 1, 1e-6) &&
                  nclose(y, 0, 1e-6) &&
                  nclose(z, 0, 1e-6) &&
                  nclose(x, mirrored ? -1 : 1, 1e-6) &&
                  nclose(x * sign, 1, 1e-6),
              );
            }
          }
          const material: THREE.Material = singleMaterial(mesh.material);
          if (!AutoMovieRenderThreeKind.isMeshPhysicalMaterial(material))
            throw new Error("Expected a physical material");
          if (mapped)
            assert.ok(
                material.normalMap !== null &&
                material
                  .customProgramCacheKey()
                  .includes("automovie-detail-normal") &&
                material.customProgramCacheKey().includes("automovie-overlays-"),
            );
          if (mode === "morph") {
            const position:
              | THREE.BufferAttribute
              | THREE.InterleavedBufferAttribute =
              mesh.geometry.getAttribute("position");
            const delta:
              | THREE.BufferAttribute
              | THREE.InterleavedBufferAttribute =
              mesh.geometry.morphAttributes.position![0]!;
            assert.ok(
                nclose(position.getX(1) + delta.getX(1), 0, 1e-6) &&
                nclose(position.getY(1) + delta.getY(1), 0.1, 1e-6),
            );
          }
          assert.ok( JSON.stringify(part) === original,
          );
          mesh.geometry.dispose();
          material.dispose();
          if (AutoMovieRenderThreeKind.isSkinnedMesh(mesh)) mesh.skeleton.dispose();
          for (const texture of textures) texture.dispose();
        }
      }
  });
});

describe("procedural skinned surfaces", (): void => {
  /**
   * A skinned mesh samples its procedural surface at the bind pose, so the
   * pattern stays on the same surface points while the mesh bends.
   *
   * Scenarios:
   *
   * 1. A skinned tube with a plaster surface, built by `buildModel`, compiles a
   *    vertex stage that takes the sample point from the `position` attribute
   *    after `begin_vertex` and before three's morph and skinning chunks move the
   *    vertex.
   * 2. Bending the tube's spine bone 90° moves its upper vertices (three's CPU
   *    skinning of the same mesh moves them by more than 0.1 m), while the
   *    attribute the sample point reads is unchanged, so every vertex samples the
   *    same pattern value as in its bind pose.
   *
   */
  test("samples a skinned mesh's procedural surface at the bind pose", (): void => {
    const surface: IAutoMovieSampleProceduralSurface.IObjectSurface = {
      kind: "plaster",
      seed: 4,
      scale: 0.05,
      colors: [
        { r: 0.2, g: 0.2, b: 0.2, a: 1, hex: null },
        { r: 0.8, g: 0.8, b: 0.8, a: 1, hex: null },
      ],
      roughness: { atZero: 0.5, atOne: 0.9 },
      relief: 0,
    };
    const model: IAutoMovieModel = createSkinnedTubeModel();
    model.materials = model.materials.map(
      (material: IAutoMovieMaterial): IAutoMovieMaterial => ({
        ...material,
        procedural: surface,
      }),
    );
    const built: IAutoMovieRenderModelObject =
      AutoMovieRenderSceneLayout.buildModel(model);
    let mesh: THREE.SkinnedMesh | null = null;
    built.object.traverse((object: THREE.Object3D): void => {
      if (AutoMovieRenderThreeKind.isSkinnedMesh(object)) mesh = object;
    });
    const skinned: THREE.SkinnedMesh = mesh!;

    // 1. The sample point precedes deformation.
    const shader: IAutoMovieRenderMaterialShaderSource =
      compileMaterialShaderSource(skinned.material);
    const assigned: number = shader.vertexShader.indexOf(
      "vAutoMovieProceduralPoint = position;",
    );
    assert.ok(assigned > shader.vertexShader.indexOf("#include <begin_vertex>") &&
        assigned < shader.vertexShader.indexOf("#include <morphtarget_vertex>") &&
        assigned < shader.vertexShader.indexOf("#include <skinning_vertex>"),
    );

    // 2. Bend 90° and compare.
    const position: THREE.BufferAttribute = skinned.geometry.getAttribute(
      "position",
    ) as THREE.BufferAttribute;
    const before: number[] = Array.from(position.array);
    const spine: THREE.Bone = skinned.skeleton.bones.find(
      (bone: THREE.Bone): boolean => bone.name === "spine",
    )!;
    spine.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
    built.object.updateMatrixWorld(true);
    skinned.skeleton.update();
    let moved: number = 0;
    for (let index: number = 0; index < position.count; ++index) {
      const rest: THREE.Vector3 = new THREE.Vector3().fromBufferAttribute(
        position,
        index,
      );
      const bent: THREE.Vector3 = skinned.applyBoneTransform(index, rest.clone());
      moved = Math.max(moved, bent.distanceTo(rest));
    }
    const after: number[] = Array.from(position.array);
    let same: boolean = after.every(
      (value: number, k: number): boolean => value === before[k],
    );
    for (let index: number = 0; index < position.count && same; ++index) {
      const point: IAutoMovieVector3 = {
        x: after[3 * index]!,
        y: after[3 * index + 1]!,
        z: after[3 * index + 2]!,
      };
      const rest: IAutoMovieVector3 = {
        x: before[3 * index]!,
        y: before[3 * index + 1]!,
        z: before[3 * index + 2]!,
      };
      same =
        AutoMovieEngineMaterial.sampleProceduralSurface({
          type: "object",
          surface,
          point,
        }).value ===
        AutoMovieEngineMaterial.sampleProceduralSurface({
          type: "object",
          surface,
          point: rest,
        }).value;
    }
    assert.ok(moved > 0.1 && same,
    );
  });
});

describe("skinned wear", (): void => {
  /**
   * A skinned mesh is worn at its bind pose: its feature edges are measured once
   * on the authored positions, and posing moves the skin without moving the
   * wear.
   *
   * Scenarios:
   *
   * 1. Building a skinned tube whose material declares edge wear gives a skinned
   *    mesh drawn non-indexed, carrying its skin indices and weights for every
   *    corner and a `wearList` per vertex.
   * 2. The wear texture holds exactly the feature edges
   *    `measureFeatureEdges` finds on the authored bind-pose mesh.
   * 3. Bending the spine bone 90° moves the skinned vertices (three's CPU skinning
   *    moves them by more than 0.1 m) while the `position` attribute the wear
   *    distances read stays at bind pose, so each fragment's distances, and its
   *    wear, stay on the same surface points.
   * 4. Disposing the part's material disposes its edge texture, which only that
   *    material's program reads.
   *
   */
  test("wears a skinned mesh at its bind pose, measuring feature edges once", (): void => {
    const wear: IAutoMovieMaterialWear = {
      seed: 9,
      edge: {
        color: { r: 0.5, g: 0.45, b: 0.4, a: 1, hex: null },
        roughness: 0.9,
        width: 0.02,
        amount: 0.8,
      },
    };
    const model: IAutoMovieModel = createSkinnedTubeModel();
    model.materials = model.materials.map(
      (material: IAutoMovieMaterial): IAutoMovieMaterial => ({
        ...material,
        wear,
      }),
    );
    const built: IAutoMovieRenderModelObject = AutoMovieRenderSceneLayout.buildModel(
      model,
    );
    let found: THREE.SkinnedMesh | null = null;
    built.object.traverse((object: THREE.Object3D): void => {
      if (AutoMovieRenderThreeKind.isSkinnedMesh(object)) found = object;
    });
    const mesh: THREE.SkinnedMesh = found!;
    const geometry: THREE.BufferGeometry = mesh.geometry;

    // 1. Non-indexed, skin kept, list per vertex.
    const count: number = geometry.getAttribute("position").count;
    assert.ok(geometry.index === null &&
        geometry.getAttribute("skinIndex").count === count &&
        geometry.getAttribute("skinWeight").count === count &&
        geometry.getAttribute("wearList").count === count,
    );

    // 2. Edges measured at bind pose.
    const source: (typeof model.parts)[number]["geometry"] =
      model.parts[0]!.geometry;
    if (source.type !== "mesh") throw new Error("Expected a mesh part");
    const record: IAutoMovieMesh = source.mesh;
    const expected: IAutoMovieMeasureFeatureEdges.IResult =
      AutoMovieEngineGeometry.measureFeatureEdges({
        positions: new Float32Array(record.positions),
        indices: record.indices!,
        reach: 0.02,
      });
    const material: THREE.Material = singleMaterial(mesh.material);
    const shader: IAutoMovieRenderMaterialShaderSource = compileMaterialShaderSource(
      material,
    );
    const texture: THREE.DataTexture = shader.uniforms.uWearEdges!.value;
    const data: THREE.TypedArray | null = texture.image.data;
    if (data === null) throw new Error("Expected wear edge data");
    assert.ok(expected.edges.every(
        (edge: IAutoMovieMeasureFeatureEdges.IEdge, e: number): boolean =>
          data[8 * e] === edge.a.x &&
          data[8 * e + 1] === edge.a.y &&
          data[8 * e + 6] === edge.b.z &&
          data[8 * e + 3] === (edge.convex ? 1 : 0),
      ),
    );

    // 3. Bend and compare.
    const position: THREE.BufferAttribute = geometry.getAttribute(
      "position",
    ) as THREE.BufferAttribute;
    const before: number[] = Array.from(position.array);
    const spine: THREE.Bone = mesh.skeleton.bones.find(
      (bone: THREE.Bone): boolean => bone.name === "spine",
    )!;
    spine.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
    built.object.updateMatrixWorld(true);
    mesh.skeleton.update();
    let moved: number = 0;
    for (let index: number = 0; index < position.count; ++index) {
      const rest: THREE.Vector3 = new THREE.Vector3().fromBufferAttribute(
        position,
        index,
      );
      moved = Math.max(
        moved,
        mesh.applyBoneTransform(index, rest.clone()).distanceTo(rest),
      );
    }
    const after: number[] = Array.from(position.array);
    const assigned: number = shader.vertexShader.indexOf(
      "vWearPoint = position;",
    );
    assert.ok(moved > 0.1 &&
        after.every((value: number, k: number): boolean => value === before[k]) &&
        assigned > 0 &&
        assigned < shader.vertexShader.indexOf("#include <skinning_vertex>"),
    );

    // 4. Disposing the part's material releases its edge texture.
    let released: boolean = false;
    texture.addEventListener("dispose", (): void => {
      released = true;
    });
    material.dispose();
    assert.ok(released,
    );
  });
});

describe("skinned morph regions", (): void => {
  /**
   * A skinned part draws its morph targets on regional pieces, the part's own
   * mesh holding the static piece, and the pieces pose as the engine's CPU
   * skin does.
   *
   * Scenarios:
   *
   * 1. A skinned tube with a sparse target on ring 3 and a dense one on ring 13
   *    builds three skinned meshes: the part's, holding no targets, and two
   *    unnamed children holding `lower` and `upper` alone, each with its own
   *    driver record.
   * 2. With the spine flexed 50 degrees, which drives both targets, every
   *    vertex of every piece, the borders shared by two pieces included,
   *    poses within 1e-6 m of the engine's morphed and skinned vertex.
   */
  test("draws two disjoint target regions on their own pieces, posed as the engine skins them", (): void => {
    const model: IAutoMovieModel = createMorphRegionTubeModel();
    const mesh: IAutoMovieMesh = (model.parts[0]!.geometry as { mesh: IAutoMovieMesh }).mesh;
    const built: IAutoMovieRenderModelObject = AutoMovieRenderSceneLayout.buildModel(model);
    const part: PosedSkinnedMesh = built.parts.get("tube") as PosedSkinnedMesh;
    const pieces: PosedSkinnedMesh[] = [part, ...part.children.filter(isMorphRegionMesh)];
    assert.deepEqual(
      pieces.map((piece: PosedSkinnedMesh): [string, string[], number] => [
        piece.name,
        Object.keys(piece.morphTargetDictionary ?? {}),
        morphTargetDriversOf(piece)?.length ?? 0,
      ]),
      [
        ["tube", [], 0],
        ["", ["lower"], 1],
        ["", ["upper"], 1],
      ],
    );
    for (const piece of pieces) assert.strictEqual(piece.skeleton, part.skeleton);

    const pose: IAutoMoviePose = { skeleton: "tube-rig", root: null, joints: [{ bone: "spine", flexion: 50, abduction: null, twist: null }] };
    prepareApplyPose(built, model.skeleton!)(pose);
    built.object.updateMatrixWorld(true);
    const resolve = AutoMovieEngineKinematics.prepareResolvePose(model.skeleton!);
    const skinInto = AutoMovieEngineSkinning.prepareSkinMeshInto(mesh, resolve({ skeleton: "tube-rig", root: null, joints: [] }));
    const expected: Float64Array = new Float64Array(mesh.positions.length);
    skinInto(resolve(pose), expected, AutoMovieEngineSkinning.prepareMorphTargetWeights(mesh.targets!)(pose));
    const sourceOf: Map<string, number> = new Map();
    for (let v: number = 0; v < mesh.positions.length / 3; ++v)
      sourceOf.set(mesh.positions.slice(3 * v, 3 * v + 3).map((x: number): string => Math.fround(x).toFixed(5)).join(), v);
    const posed: THREE.Vector3 = new THREE.Vector3();
    const seen: number[] = Array(mesh.positions.length / 3).fill(0);
    for (const piece of pieces) {
      const rest: THREE.BufferAttribute = piece.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let k: number = 0; k < rest.count; ++k) {
        const v: number = sourceOf.get([rest.getX(k), rest.getY(k), rest.getZ(k)].map((x: number): string => x.toFixed(5)).join())!;
        ++seen[v];
        piece.getVertexPosition(k, posed);
        assert.ok(
          Math.hypot(posed.x - expected[3 * v]!, posed.y - expected[3 * v + 1]!, posed.z - expected[3 * v + 2]!) < 1e-6,
          `vertex ${v} of a piece poses ${posed.toArray()} against ${[...expected.slice(3 * v, 3 * v + 3)]}`,
        );
      }
    }
    // Rings 2, 4, 12 and 14 border a region and the static piece.
    assert.deepEqual(
      [2, 3, 4, 12, 13, 14].map((r: number): number => seen[16 * r]!),
      [2, 1, 2, 2, 1, 2],
    );
    assert.ok(Math.hypot(expected[3 * 48]! - mesh.positions[3 * 48]!, expected[3 * 48 + 1]! - mesh.positions[3 * 48 + 1]!) > 0.01);
  });
});
