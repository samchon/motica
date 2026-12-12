import assert from "node:assert/strict";
import { test } from "vitest";
import { nclose } from "@automovie/config";
import type {
  IAutoMovieFormationPoseTake,
  IAutoMovieModel,
  IAutoMoviePose,
} from "@automovie/interface";
import * as THREE from "three";

import type {
  IAutoMovieRenderFormationCycle,
  IAutoMovieRenderFormationCycleTake,
} from "../../index";
import { IDENTITY_TRANSFORM } from "../test/engine/IDENTITY_TRANSFORM";
import { createModel } from "../test/engine/createModel";
import { vertexColourMesh } from "../test/render/vertexColourMesh";
import { vertexColourModel } from "../test/render/vertexColourModel";
import { flattenInstancedModel as prepareInstancedModel } from "./flattenInstancedModel";

function flattenInstancedModel(
  ...inputs: Parameters<typeof prepareInstancedModel>
): NonNullable<ReturnType<typeof prepareInstancedModel>["value"]> {
  const result: ReturnType<typeof prepareInstancedModel> = prepareInstancedModel(...inputs);
  assert.ok(result.success);
  return result.value;
}

/**
 * Exercises generated-model RGB lowering and material groups across bare
 * neighboring parts.
 *
 * Scenarios:
 *
 * 1. Mixed colored/bare parts lower authored RGB and white identity channels into
 *    independently specified material spans.
 * 2. All-colored and all-bare populations preserve their distinct output attribute
 *    rules.
 * 3. Ordered input values, numeric fields and original geometry/mesh identities
 *    remain unchanged; returned geometries/materials are retired.
 *
 */
test("lowers authored vertex RGB and white identity channels into separate material spans", (): void => {
  const colored: import("@automovie/interface").IAutoMovieMesh =
    vertexColourMesh();
  const {
    colors: _colors,
    ...bare
  }: import("@automovie/interface").IAutoMovieMesh = colored;
  const model: import("@automovie/interface").IAutoMovieModel =
    vertexColourModel([colored, bare]);
  const before: import("@automovie/interface").IAutoMovieModel =
    structuredClone(model);
  const firstGeometry: (typeof model.parts)[number]["geometry"] =
    model.parts[0]!.geometry;
  const secondGeometry: (typeof model.parts)[number]["geometry"] =
    model.parts[1]!.geometry;
  const mixed: ReturnType<typeof flattenInstancedModel> =
    flattenInstancedModel(model);
  const expectedMixed: number[] = [
    ...colored.colors!,
    ...new Array<number>(9).fill(1),
  ];
  const mixedColors: ArrayLike<number> =
    mixed.geometry.getAttribute("color").array;
  assert.ok(mixedColors.length === expectedMixed.length &&
      Array.from(mixedColors).every((value: number, index: number): boolean =>
        nclose(value, expectedMixed[index]!, 0),
      ),
  );
  assert.deepEqual(mixed.geometry.groups, [
    { start: 0, count: 3, materialIndex: 0 },
    { start: 3, count: 3, materialIndex: 1 },
  ]);
  assert.deepEqual(mixed.materials.map((m: THREE.Material): boolean => m.vertexColors),
    [true, false],
  );
  assert.ok(JSON.stringify(model) === JSON.stringify(before),
  );
  assert.ok(model.parts[0]!.geometry === firstGeometry &&
      model.parts[1]!.geometry === secondGeometry &&
      firstGeometry.type === "mesh" &&
      firstGeometry.mesh === colored &&
      secondGeometry.type === "mesh" &&
      secondGeometry.mesh === bare,
  );
  const all: ReturnType<typeof flattenInstancedModel> = flattenInstancedModel(
    vertexColourModel([colored, colored]),
  );
  const expectedAll: number[] = [...colored.colors!, ...colored.colors!];
  const allColors: ArrayLike<number> = all.geometry.getAttribute("color").array;
  assert.ok(allColors.length === expectedAll.length &&
      Array.from(allColors).every((value: number, index: number): boolean =>
        nclose(value, expectedAll[index]!, 0),
      ),
  );
  const empty: ReturnType<typeof flattenInstancedModel> = flattenInstancedModel(
    vertexColourModel([bare, bare]),
  );
  assert.deepEqual(empty.geometry.hasAttribute("color"),
    false,
  );
  for (const result of [mixed, all, empty]) {
    result.geometry.dispose();
    for (const material of new Set(result.materials)) material.dispose();
  }
});

/**
 * A formation cycle baked from a given pose table plays those poses: each
 * sample's part matrices carry the table's pose, the take keeps the table's
 * name, period and stride, and without a table the model's own gaits are baked
 * as before.
 *
 * Scenarios, a one-bone box model:
 *
 * 1. A take of eight poses whose root rises 0.1 m a sample: sample i's part matrix
 *    translates by 0.1 i m more than sample 0's along +Y, within the Float32
 *    table's precision (1e-6 m), for every part.
 * 2. The take is named as given and keeps its period and stride exactly.
 * 3. Two takes are both baked, each under its own name.
 * 4. A table whose takes hold different counts of poses is refused.
 * 5. Without takes and without gaits, nothing is baked (null cycle), as before the
 *    change.
 *
 */
test("bakes a given pose table into each take's part matrices and refuses uneven takes", (): void => {
  const findings: string[] = [];
  const model: IAutoMovieModel = createModel({
    id: "box-rig",
    bones: [
      {
        bone: "hips",
        parent: null,
        rest: IDENTITY_TRANSFORM,
        constraint: null,
      },
    ],
  });
  model.parts[0]!.attachedBone = "hips";
  const skeleton: string = model.skeleton!.id;
  function take(
    gait: string,
    count: number,
    rise: number,
  ): IAutoMovieFormationPoseTake {
    return {
      gait,
      periodSeconds: 1.25,
      strideMeters: 1.5,
      poses: Array.from(
        { length: count },
        (_: unknown, i: number): IAutoMoviePose => ({
          skeleton,
          root: {
            translation: { x: 0, y: rise * i, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          },
          joints: [],
        }),
      ),
    };
  }

  // 1 and 2. One take.
  const one: ReturnType<typeof flattenInstancedModel> = flattenInstancedModel(
    model,
    "poses",
    { takes: [take("march", 8, 0.1)] },
  );
  const cycle: IAutoMovieRenderFormationCycle | null = one.cycle;
  if (cycle === null) findings.push("the pose table baked nothing");
  else {
    const baked: IAutoMovieRenderFormationCycleTake | undefined =
      cycle.takes.get("march");
    if (baked === undefined) findings.push("the take is not named march");
    else {
      if (baked.periodSeconds !== 1.25 || baked.strideMeters !== 1.5)
        findings.push(
          `the take keeps ${baked.periodSeconds} s and ${baked.strideMeters} m`,
        );
      const samples: number = cycle.samples;
      const parts: number = cycle.names.length;
      // A hoisted function does not keep the narrowing of `baked`.
      const matrices: IAutoMovieRenderFormationCycleTake["matrices"] =
        baked.matrices;
      for (let part: number = 0; part < parts; ++part)
        for (let sample: number = 0; sample < samples; ++sample) {
          function y(s: number): number {
          return matrices[((part * 3 + 1) * samples + s) * 4 + 3]!;
        }
          if (Math.abs(y(sample) - y(0) - 0.1 * sample) > 1e-6) {
            findings.push(
              `part ${part} sample ${sample} rises ${(y(sample) - y(0)).toFixed(6)} m, ${(0.1 * sample).toFixed(6)} expected`,
            );
            break;
          }
        }
    }
  }

  // 3. Two takes.
  const two: ReturnType<typeof flattenInstancedModel> = flattenInstancedModel(
    model,
    "poses",
    { takes: [take("march", 8, 0.1), take("stand", 8, 0)] },
  );
  if (
    two.cycle === null ||
    !two.cycle.takes.has("march") ||
    !two.cycle.takes.has("stand")
  )
    findings.push("two takes were not both baked");

  // 4. Uneven takes.
  const uneven: ReturnType<typeof prepareInstancedModel> = prepareInstancedModel(model, "poses", {
    takes: [take("march", 8, 0.1), take("stand", 6, 0)],
  });
  assert.equal(uneven.success, false);
  assert.equal(uneven.errors[0]?.path, "$input.takes[1].poses");
  assert.equal(uneven.errors[0]?.value, 6);
  assert.deepEqual([...(uneven.value?.cycle?.takes.keys() ?? [])], ["march"]);
  uneven.value?.geometry.dispose();
  for (const material of uneven.value?.materials ?? []) material.dispose();
  for (const baked of uneven.value?.cycle?.takes.values() ?? []) baked.texture.dispose();

  // 5. No takes, no gaits.
  const none: ReturnType<typeof flattenInstancedModel> = flattenInstancedModel(
    model,
    "poses",
    {},
  );
  if (none.cycle !== null) findings.push("a model without gaits baked a cycle");
  assert.deepEqual(findings, []);
});
