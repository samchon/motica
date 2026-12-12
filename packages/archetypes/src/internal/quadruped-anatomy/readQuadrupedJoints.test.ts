import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieResult,
  IAutoMovieCapsuleShape,
  IAutoMovieCylinderShape,
  IAutoMovieModelPart,
  IAutoMoviePrimitiveShape,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeDog } from "../../animals/AutoMovieArchetypeDog";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { IQuadrupedJointsReadResult } from "./IQuadrupedJointsReadResult";
import { readQuadrupedJoints } from "./readQuadrupedJoints";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** A collared pet dog: barrel cells plus collar cells beside its rigid bars. */
function dog(): Extract<ReturnType<typeof AutoMovieArchetypeDog.create>, IAutoMovieResult.ISuccess<unknown>>["value"] {
  return requireArchetypeFixture(AutoMovieArchetypeDog.create(
    {
      mass: 22,
      cohort: "pet",
      collar: { width: 0.02, thickness: 0.003, leadLength: 0.6, leadRadius: 0.004 },
    },
    43,
  ));
}

/** The dog's parts as an editable copy with one bar changed. */
function edited(
  source: ReturnType<typeof dog>,
  id: string,
  edit: (part: IAutoMovieModelPart) => void,
): Parameters<typeof readQuadrupedJoints>[0] {
  const parts: IAutoMovieModelPart[] = structuredClone(source.parts);
  edit(find(parts, id));
  return { archetype: source.archetype, record: source.record, parts };
}

function find(
  parts: readonly IAutoMovieModelPart[],
  id: string,
): IAutoMovieModelPart {
  const part: IAutoMovieModelPart | undefined = parts.find(
    (candidate: IAutoMovieModelPart): boolean => candidate.id === id,
  );
  assert.ok(part !== undefined, `${id} is laid`);
  return part;
}

/** A bar's round shape, a capsule or a cylinder. */
function bar(
  part: IAutoMovieModelPart,
): IAutoMovieCapsuleShape | IAutoMovieCylinderShape {
  const geometry: IAutoMovieModelPart["geometry"] = part.geometry;
  assert.ok(geometry.type === "primitive", `${part.id} is a primitive`);
  const shape: IAutoMoviePrimitiveShape = geometry.shape;
  assert.ok(
    shape.type === "capsule" || shape.type === "cylinder",
    `${part.id} is a bar`,
  );
  return shape;
}

function point(
  points: readonly IAutoMovieVector3[],
  index: number,
): IAutoMovieVector3 {
  const found: IAutoMovieVector3 | undefined = points[index];
  assert.ok(found !== undefined, `joint ${index} is read`);
  return found;
}

describe("QuadrupedJoints.read", (): void => {
  test("reads five joints per limb, each link as long as its bar's span", (): void => {
    const animal: ReturnType<typeof dog> = dog();
    const result: IQuadrupedJointsReadResult = readQuadrupedJoints(animal);
    for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS) {
      const points: readonly IAutoMovieVector3[] = result.limbs[limb];
      assert.equal(points.length, 5, limb);
      AutoMovieArchetypeQuadrupedBody.BONES[limb].forEach(
        (bone: string, index: number): void => {
          const from: IAutoMovieVector3 = point(points, index);
          const to: IAutoMovieVector3 = point(points, index + 1);
          const span: number = Math.hypot(
            to.x - from.x,
            to.y - from.y,
            to.z - from.z,
          );
          assert.ok(
            Math.abs(span - bar(find(animal.parts, bone)).height) <= 1e-12,
            bone,
          );
        },
      );
    }
  });

  test("admits a positive subnormal bar radius without moving any joint", (): void => {
    // Cap radius never changes a joint, so only its sign is admitted.
    const animal: ReturnType<typeof dog> = dog();
    const original: IQuadrupedJointsReadResult = readQuadrupedJoints(animal);
    const subnormal: IQuadrupedJointsReadResult = readQuadrupedJoints(
      edited(animal, "tail", (part: IAutoMovieModelPart): void => {
        bar(part).radius = Number.MIN_VALUE;
      }),
    );
    assert.deepEqual(subnormal.limbs, original.limbs);
    assert.deepEqual(subnormal.attachments, original.attachments);
  });

  test("refuses a bar without positive dimensions", (): void => {
    const animal: ReturnType<typeof dog> = dog();
    assert.throws(
      (): unknown =>
        readQuadrupedJoints(
          edited(animal, "tail", (part: IAutoMovieModelPart): void => {
            bar(part).radius = 0;
          }),
        ),
      /Quadruped tail requires positive dimensions/,
    );
  });

  test("refuses repeated, missing or detached bars", (): void => {
    const animal: ReturnType<typeof dog> = dog();
    const humerus: IAutoMovieModelPart = find(animal.parts, "leftForeHumerus");
    assert.throws(
      (): unknown => readQuadrupedJoints({ archetype: animal.archetype, record: animal.record, parts: [...animal.parts, humerus] }),
      /Repeated quadruped part: leftForeHumerus/,
    );
    assert.throws(
      (): unknown =>
        readQuadrupedJoints({
          archetype: animal.archetype,
          record: animal.record,
          parts: animal.parts.filter(
            (part: IAutoMovieModelPart): boolean => part !== humerus,
          ),
        }),
      /Missing actual quadruped bar: leftForeHumerus/,
    );
    assert.throws(
      (): unknown =>
        readQuadrupedJoints(
          edited(animal, "leftForeRadius", (part: IAutoMovieModelPart): void => {
            assert.ok(part.transform !== null, "the radius is placed");
            part.transform.translation.y += 0.01;
          }),
        ),
      /junction leftFore\/1 has a gap/,
    );
  });
});
