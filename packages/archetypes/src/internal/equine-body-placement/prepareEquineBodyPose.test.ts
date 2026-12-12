import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { EquineBodyPoseLimb } from "./EquineBodyPoseLimb";
import { prepareEquineBodyPose } from "./prepareEquineBodyPose";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("prepareEquineBodyPose", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 31));
  const body = requireArchetypeFixture(prepareEquineBodyPose(horse));
  const still = { rotation: AutoMovieEngineQuaternion.identity(), translation: { x: 0, y: 0, z: 0 } };
  const unturned = (limb: AutoMovieArchetypeQuadrupedBody.Limb): EquineBodyPoseLimb => ({
    kind: "folded",
    chain: body.chains[limb],
    turns: [0, 0, 0, 0],
  });
  const rest = {
    trunk: still,
    limbs: {
      leftFore: unturned("leftFore"),
      rightFore: unturned("rightFore"),
      leftHind: unturned("leftHind"),
      rightHind: unturned("rightHind"),
    },
  };

  test("reads five rest joints per limb, the last a terminal bar's length below the fourth", (): void => {
    for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS) {
      const chain: readonly IAutoMovieVector3[] = body.chains[limb];
      assert.equal(chain.length, 5, limb);
      const bar = horse.parts.find((part: IAutoMovieModelPart): boolean => part.id === AutoMovieArchetypeQuadrupedBody.BONES[limb][3]);
      assert.ok(bar !== undefined && bar.geometry.type === "primitive");
      const shape = bar.geometry.shape;
      assert.ok(shape.type === "capsule" || shape.type === "cylinder");
      const [fourth, fifth] = [chain[3], chain[4]];
      assert.ok(fourth !== undefined && fifth !== undefined);
      assert.ok(Math.abs(AutoMovieEngineVector3.distance(fourth, fifth) - shape.height) <= 1e-9, limb);
    }
  });

  test("keeps the rest model's centre of mass", (): void => {
    assert.deepEqual(body.centre, horse.properties.centerOfMass);
  });

  test("returns a folded limb's chain turned by its own turns", (): void => {
    const chain = body.chain("leftFore", still, unturned("leftFore"));
    assert.deepEqual(chain, body.chains.leftFore);
  });

  test("measures a terminal bar's reach below its endpoint by its shape", (): void => {
    for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS) {
      const bar = horse.parts.find((part: IAutoMovieModelPart): boolean => part.id === AutoMovieArchetypeQuadrupedBody.BONES[limb][3]);
      assert.ok(bar !== undefined && bar.geometry.type === "primitive");
      const shape = bar.geometry.shape;
      const tipped: IAutoMovieVector3 = { x: 0.3, y: -1, z: 0.4 };
      const expected: number =
        shape.type === "capsule"
          ? shape.radius
          : shape.type === "cylinder"
            ? shape.radius * Math.hypot(0.3, 0.4) / Math.hypot(0.3, 1, 0.4)
            : Number.NaN;
      assert.ok(Math.abs(body.sole(limb, tipped) - expected) <= 1e-12, limb);
      if (shape.type === "cylinder") assert.equal(body.sole(limb, { x: 0, y: -1, z: 0 }), 0, limb);
    }
  });

  test("solves the rest goal back onto the rest model", (): void => {
    const solved = requireArchetypeFixture(body.solve(rest, { translation: { x: 0, y: 0, z: 0 }, rotation: AutoMovieEngineQuaternion.identity(), scale: { x: 1, y: 1, z: 1 } }));
    assert.equal(solved.parts.length, horse.parts.length);
    for (const [place, part] of horse.parts.entries()) {
      const after: IAutoMovieModelPart | undefined = solved.parts[place];
      assert.ok(after !== undefined && after.id === part.id);
      if (part.transform === null || after.transform === null) {
        assert.equal(after.transform, part.transform, part.id);
        continue;
      }
      assert.ok(AutoMovieEngineVector3.distance(after.transform.translation, part.transform.translation) <= 1e-9, part.id);
    }
  });

  test("carries every part with a lifted trunk", (): void => {
    const lifted = requireArchetypeFixture(body.solve(
      { ...rest, trunk: { ...still, translation: { x: 0, y: 0.25, z: 0 } } },
      { translation: { x: 0, y: 0, z: 0 }, rotation: AutoMovieEngineQuaternion.identity(), scale: { x: 1, y: 1, z: 1 } },
    ));
    const trunk = lifted.parts.find((part: IAutoMovieModelPart): boolean => part.id === "trunk");
    const before = horse.parts.find((part: IAutoMovieModelPart): boolean => part.id === "trunk");
    assert.ok(trunk?.transform !== undefined && trunk.transform !== null && before?.transform !== undefined && before.transform !== null);
    assert.ok(Math.abs(trunk.transform.translation.y - before.transform.translation.y - 0.25) <= 1e-9);
  });

  test("refuses a pose placed under the floor", (): void => {
    const refused = body.solve(rest, { translation: { x: 0, y: -1, z: 0 }, rotation: AutoMovieEngineQuaternion.identity(), scale: { x: 1, y: 1, z: 1 } });
    assert.ok(!refused.success);
    assert.equal(refused.value, null);
    assert.ok(refused.errors.some((error) =>
      error.domain === "archetype" && error.path === "$input.pose" && error.reason.includes("under the floor"),
    ));
  });
});
