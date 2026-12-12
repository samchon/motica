import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineModelValidation } from "@automovie/engine";
import type {
  IAutoMovieMaterial,
  IAutoMovieMeshPartSkin,
  IAutoMovieModelPart,
  IAutoMovieVector3,
} from "@automovie/interface";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeEquine } from "../../animals/AutoMovieArchetypeEquine";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { HORSE_PROFILE } from "./HORSE_PROFILE";
import { QUADRUPED_SCAPULA_BONES } from "./QUADRUPED_SCAPULA_BONES";
import { layQuadrupedBodyArchetype } from "./layQuadrupedBodyArchetype";
import { rigEquineArchetype } from "./rigEquineArchetype";

function lay(): {
  built: AutoMovieArchetype<string, AutoMovieArchetypeEquine.Dimension>;
  barrel: AutoMovieArchetypeQuadrupedBody.IBarrel;
  rig: AutoMovieArchetypeQuadrupedBody.IRig;
} {
  const draw = new AutoMovieArchetypeDrawSession<AutoMovieArchetypeEquine.Dimension>(
    "horse",
    AutoMovieArchetypeEquine.UNITS,
    undefined,
    {},
  );
  const withers = 1.6;
  const girth = HORSE_PROFILE.girth(withers);
  const rig = rigEquineArchetype(
    {
      withersHeight: withers,
      girth,
      mass: 500,
      stirrupDrop: 0.55,
      stirrupWidth: 0.12,
      tempo: 1,
      breechingDrop: 0.35,
      seatSize: 0.44,
      reinWidth: 0.016,
    },
    HORSE_PROFILE.body,
  );
  const builder = new AutoMovieArchetypeBuilder<string, AutoMovieArchetypeEquine.Dimension>({
    name: "horse",
    draw,
    material: "skin",
  });
  const barrel = layQuadrupedBodyArchetype(HORSE_PROFILE.body, builder, withers, rig);
  return { built: builder.build(500), barrel, rig };
}

function skinOf(model: { readonly parts: readonly IAutoMovieModelPart[] }): {
  part: IAutoMovieModelPart;
  positions: readonly number[];
  indices: readonly number[];
  skin: IAutoMovieMeshPartSkin;
} {
  const part = model.parts.find((each): boolean => each.id === "skin");
  assert.ok(part !== undefined && part.geometry.type === "mesh", "the body lays its skin as a mesh");
  const { mesh } = part.geometry;
  assert.ok(mesh.partSkin !== undefined && mesh.indices !== null, "the skin is an indexed part-skinned mesh");
  return { part, positions: mesh.positions, indices: mesh.indices, skin: mesh.partSkin };
}

function materialOf(
  model: { readonly parts: readonly IAutoMovieModelPart[]; readonly materials: readonly IAutoMovieMaterial[] },
  id: string,
): IAutoMovieMaterial {
  const part = model.parts.find((each): boolean => each.id === id);
  assert.ok(part !== undefined, `the body lays ${id}`);
  const material = model.materials.find((each): boolean => each.id === part.material);
  assert.ok(material !== undefined, `${id}'s material is listed`);
  return material;
}

describe("layQuadrupedBodyArchetype", (): void => {
  const { built, barrel, rig } = lay();

  test("lays torso barrels, axial parts and all four limb bone chains on the builder", (): void => {
    assert.ok(barrel.trunk.length > 0 && barrel.hindquarters.length > 0);
    const partIds = new Set(built.parts.map((part) => part.id));
    for (const id of ["trunk", "hindquarters", "withers", "neck", "head", "tail"]) {
      assert.ok(partIds.has(id), `expected body part ${id}`);
    }
    for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS) {
      for (const bone of AutoMovieArchetypeQuadrupedBody.BONES[limb]) {
        assert.ok(partIds.has(bone), `expected bone ${bone}`);
      }
    }
  });

  test("binds every skin vertex to at most four of the bars, its weights normalized, each bar at its rest placement", (): void => {
    const { part, positions, skin } = skinOf(built);
    assert.equal(part.attachedBone, null);
    const vertices: number = positions.length / 3;
    assert.ok(vertices > 0);
    assert.equal(skin.boneIndices.length, 4 * vertices);
    assert.equal(skin.weights.length, 4 * vertices);
    for (let v = 0; v < vertices; v++) {
      const weights: number[] = skin.weights.slice(4 * v, 4 * v + 4);
      for (const weight of weights) assert.ok(weight >= 0 && weight <= 1, `vertex ${v} weight ${weight}`);
      assert.ok(Math.abs(weights.reduce((a: number, b: number): number => a + b, 0) - 1) < 1e-12, `vertex ${v} sums to one`);
      for (const index of skin.boneIndices.slice(4 * v, 4 * v + 4))
        assert.ok(Number.isInteger(index) && index >= 0 && index < skin.joints.length, `vertex ${v} joint ${index}`);
    }
    assert.equal(new Set(skin.joints).size, skin.joints.length);
    assert.equal(skin.binds.length, skin.joints.length);
    skin.joints.forEach((joint: string, k: number): void => {
      const bar = built.parts.find((each): boolean => each.id === joint);
      assert.ok(bar !== undefined, `joint ${joint} is a part`);
      assert.deepEqual(skin.binds[k], bar.transform, `${joint} binds at rest`);
    });
    const validation = AutoMovieEngineModelValidation.validateModel({ model: built });
    assert.ok(
      validation.success,
      validation.success ? "" : JSON.stringify(validation.errors.slice(0, 3)),
    );
  });

  test("closes the skin outward round the torso, the neck and the limbs", (): void => {
    const { positions, indices } = skinOf(built);
    // The divergence theorem: an outward closed surface encloses a positive volume.
    let volume: number = 0;
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [indices[t]!, indices[t + 1]!, indices[t + 2]!].map((index: number): number[] =>
        positions.slice(3 * index, 3 * index + 3),
      ) as [number[], number[], number[]];
      volume +=
        (a[0]! * (b[1]! * c[2]! - b[2]! * c[1]!) -
          a[1]! * (b[0]! * c[2]! - b[2]! * c[0]!) +
          a[2]! * (b[0]! * c[1]! - b[1]! * c[0]!)) /
        6;
    }
    // The torso alone, two barrels sharing the rear dome, holds most of the body's volume.
    const torso: number =
      Math.PI * barrel.trunk.section.halfWidth * barrel.trunk.section.halfDepth *
      (barrel.trunk.length + barrel.hindquarters.length);
    assert.ok(volume > 0.8 * torso, `the skin encloses ${volume} m3 over a torso of ${torso} m3`);
  });

  test("blends the skin across the lumbosacral joint, both ends of the neck and every limb joint", (): void => {
    const { skin } = skinOf(built);
    const place = (id: string): number => {
      const index: number = skin.joints.indexOf(id);
      assert.ok(index !== -1, `the skin binds ${id}`);
      return index;
    };
    const halved = (a: string, b: string): boolean => {
      const [i, j] = [place(a), place(b)];
      for (let v = 0; v < skin.weights.length / 4; v++) {
        const share = (joint: number): number =>
          [0, 1, 2, 3].reduce(
            (sum: number, k: number): number =>
              sum + (skin.boneIndices[4 * v + k] === joint ? skin.weights[4 * v + k]! : 0),
            0,
          );
        if (share(i) === 0.5 && share(j) === 0.5) return true;
      }
      return false;
    };
    const pairs: [string, string][] = [
      ["hindquarters", "trunk"],
      ["trunk", "neck"],
      ["neck", "head"],
    ];
    for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS) {
      const bones = AutoMovieArchetypeQuadrupedBody.BONES[limb];
      pairs.push([
        limb === "leftFore" || limb === "rightFore" ? QUADRUPED_SCAPULA_BONES[limb] : "hindquarters",
        bones[0]!,
      ]);
      for (let k = 0; k + 1 < bones.length; k++) pairs.push([bones[k]!, bones[k + 1]!]);
    }
    for (const [a, b] of pairs) assert.ok(halved(a, b), `a skin vertex follows ${a} and ${b} by halves`);
  });

  test("hides the bars the skin covers and keeps the head, the withers and the tail drawn", (): void => {
    const covered: string[] = ["trunk", "hindquarters", "neck", ...Object.values(QUADRUPED_SCAPULA_BONES)];
    for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS) covered.push(...AutoMovieArchetypeQuadrupedBody.BONES[limb]);
    for (const id of covered) assert.equal(materialOf(built, id).opacity, 0, `${id} is transparent`);
    for (const id of ["skin", "head", "withers", ...AutoMovieArchetypeQuadrupedBody.TAIL])
      assert.equal(materialOf(built, id).opacity, 1, `${id} is drawn`);
    assert.deepEqual(materialOf(built, "skin").baseColor, materialOf(built, "withers").baseColor);
    // The hidden bars still weigh the animal; the skin weighs nothing.
    assert.equal(built.masses["skin"] ?? 0, 0);
    assert.ok((built.masses["trunk"] ?? 0) > 0);
  });

  /**
   * @evidence contracts/development/testing.md#independent-expectations The rest glenoid and elbow give the collar plane. The fixture's upper limb gauge at 1.6 m withers gives its section radius independently of the mesh.
   */
  test("keeps the fore collar at the upper bone's anatomical section", (): void => {
    const { positions, skin } = skinOf(built);
    const [root, elbow] = rig.limbs.leftFore;
    const a: number = skin.joints.indexOf("leftForeScapula");
    const b: number = skin.joints.indexOf("leftForeHumerus");
    const radius: number = 1.6 * HORSE_PROFILE.body.bones.upperLimb;
    const axis: IAutoMovieVector3 = {
      x: elbow!.x - root!.x,
      y: elbow!.y - root!.y,
      z: elbow!.z - root!.z,
    };
    let found: number = 0;
    for (let v: number = 0; v < positions.length / 3; ++v) {
      if (
        skin.boneIndices[4 * v] !== a ||
        skin.boneIndices[4 * v + 1] !== b ||
        skin.weights[4 * v] !== 0.5 ||
        skin.weights[4 * v + 1] !== 0.5
      ) continue;
      const dx: number = positions[3 * v]! - root!.x;
      const dy: number = positions[3 * v + 1]! - root!.y;
      const dz: number = positions[3 * v + 2]! - root!.z;
      assert.ok(Math.abs(dx * axis.x + dy * axis.y + dz * axis.z) < 1e-12);
      assert.ok(Math.abs(Math.hypot(dx, dy, dz) - radius) < 1e-12);
      ++found;
    }
    assert.ok(found >= 8, "the anchored glenoid ring was inspected");
  });
});
