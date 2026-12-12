import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMaterial, IAutoMovieModel } from "@automovie/interface";

import { validateModel } from "./validateModel";

const WHITE = { r: 1, g: 1, b: 1, a: null, hex: null };

const MAT: IAutoMovieMaterial = {
  id: "matte",
  name: "Matte",
  baseColor: WHITE,
  metallic: 0,
  roughness: 0.5,
  emissive: null,
  opacity: 1,
  baseColorTexture: null,
};

const VALID_MODEL: IAutoMovieModel = {
  id: "box-prop",
  name: "Box Prop",
  origin: "generated",
  skeleton: null,
  materials: [MAT],
  parts: [
    {
      id: "body",
      name: "Body",
      geometry: {
        type: "primitive",
        shape: { type: "box", width: 1, height: 1, depth: 1 },
      },
      material: "matte",
      attachedBone: null,
      transform: null,
    },
  ],
  asset: null,
  body: null,
};

describe("validateModel", (): void => {
  test("admits a valid primitive model with resolved material references", (): void => {
    assert.deepEqual(validateModel({ model: VALID_MODEL }), { success: true, value: null });
  });

  test("refuses empty parts, unresolved part materials/bones, duplicate ids, and opaque materials with opacity < 1", (): void => {
    const emptyParts = validateModel({ model: { ...VALID_MODEL, parts: [] } });
    assert.equal(emptyParts.success, false);

    const broken = validateModel({
      model: {
        ...VALID_MODEL,
        materials: [
          { ...MAT, alphaMode: "opaque", opacity: 0.5 },
          { ...MAT, id: "matte" },
        ],
        parts: [
          {
            ...VALID_MODEL.parts[0]!,
            material: "missing-mat",
            attachedBone: "hips",
          },
        ],
      },
    });
    assert.equal(broken.success, false);
    if (broken.success) return;

    const paths = broken.errors.map((v) => v.path);
    assert.ok(paths.includes("$input.materials[1].id"));
    assert.ok(paths.includes("$input.parts[0].material"));
    assert.ok(paths.includes("$input.parts[0].attachedBone"));
    assert.ok(paths.includes("$input.materials[0].opacity"));
  });

  test("binds a part skin to rigid sibling parts only, at one invertible bind each", (): void => {
    const bar = (id: string): IAutoMovieModel["parts"][number] => ({ ...VALID_MODEL.parts[0]!, id });
    const positions: number[] = [0, 0, 0, 1, 0, 0, 0, 1, 0];
    const rest = { translation: { x: 0, y: 0.5, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } };
    const sheath = (
      joints: string[],
      attachedBone: IAutoMovieModel["parts"][number]["attachedBone"] = null,
      binds = joints.map(() => rest),
    ): IAutoMovieModel["parts"][number] => ({
      ...VALID_MODEL.parts[0]!,
      id: "sheath",
      attachedBone,
      geometry: {
        type: "mesh",
        mesh: {
          positions,
          normals: null,
          uvs: null,
          indices: [0, 1, 2],
          skin: null,
          partSkin: { joints, binds, boneIndices: [0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], weights: [0.5, 0.5, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] },
        },
      },
    });
    assert.deepEqual(validateModel({ model: { ...VALID_MODEL, parts: [bar("thigh"), bar("shin"), sheath(["thigh", "shin"])] } }), { success: true, value: null });

    const skinned: IAutoMovieModel["parts"][number] = { ...sheath(["thigh", "shin"]), id: "cuff" };
    const flat = { ...rest, scale: { x: 1, y: 0, z: 1 } };
    const refused = validateModel({
      model: {
        ...VALID_MODEL,
        parts: [bar("thigh"), skinned, sheath(["thigh", "cuff", "thigh", "sheath", "tail"], "hips", [rest, rest, rest, flat])],
      },
    });
    assert.equal(refused.success, false);
    if (refused.success) return;
    assert.deepEqual(
      refused.errors.map((v) => v.path).filter((path) => path.startsWith("$input.parts[2]")),
      [
        "$input.parts[2].attachedBone",
        "$input.parts[2].geometry.mesh.partSkin.binds",
        "$input.parts[2].geometry.mesh.partSkin.binds[3].scale.y",
        "$input.parts[2].attachedBone",
        "$input.parts[2].geometry.mesh.partSkin.joints[1]",
        "$input.parts[2].geometry.mesh.partSkin.joints[2]",
        "$input.parts[2].geometry.mesh.partSkin.joints[3]",
        "$input.parts[2].geometry.mesh.partSkin.joints[4]",
      ],
    );
  });
});
