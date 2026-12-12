import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { foldEquineBodyPose } from "../equine-body-placement/foldEquineBodyPose";
import { prepareEquineBodyPose } from "../equine-body-placement/prepareEquineBodyPose";
import type { IEquineStanceRowsState } from "../equine-footing/IEquineStanceRowsState";
import { segmentsEquineLibertyRows } from "./segmentsEquineLibertyRows";
import { tuckedEquineLibertyRows } from "./tuckedEquineLibertyRows";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("tuckedEquineLibertyRows", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 37));
  const body = requireArchetypeFixture(prepareEquineBodyPose(horse));
  const forward: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
  const still = { rotation: AutoMovieEngineQuaternion.identity(), translation: { x: 0, y: 0, z: 0 } };
  const ends = (limb: "leftFore" | "rightFore" | "leftHind" | "rightHind"): IAutoMovieVector3 => body.chains[limb][4] ?? { x: Number.NaN, y: Number.NaN, z: Number.NaN };
  const start: IEquineStanceRowsState = {
    trunk: still,
    anchors: { leftFore: ends("leftFore"), rightFore: ends("rightFore"), leftHind: ends("leftHind"), rightHind: ends("rightHind") },
  };
  const [femur, tibia] = segmentsEquineLibertyRows(body.chains.leftHind);
  const hip = body.chains.leftHind[0];
  // The haunches lowered so the hip stands within the femur and tibia's reach of the floor.
  const trunk = { ...still, translation: { x: 0, y: (femur ?? 0) + 0.6 * (tibia ?? 0) - (hip?.y ?? 0), z: 0 } };
  const floor: number = 0;
  const tucked = tuckedEquineLibertyRows(body, horse, start, trunk, "leftHind", forward, floor);
  /** A bar's sagittal angle from straight down, positive forward. */
  const angle = (v: IAutoMovieVector3): number => Math.atan2(v.z, -v.y);
  const wrap = (radians: number): number => Math.atan2(Math.sin(radians), Math.cos(radians));

  test("folds from the start chain placed on its anchor", (): void => {
    assert.equal(tucked.kind, "folded");
    assert.deepEqual(tucked.chain, body.chain("leftHind", start.trunk, { kind: "placed", anchor: start.anchors.leftHind, fold: 0 }));
  });

  test("lays the cannon and pastern forward along the floor", (): void => {
    const folded: readonly IAutoMovieVector3[] = foldEquineBodyPose(tucked.chain, tucked.turns);
    for (const k of [2, 3]) {
      const [a, b] = [folded[k], folded[k + 1]];
      assert.ok(a !== undefined && b !== undefined);
      assert.ok(Math.abs(wrap(angle(AutoMovieEngineVector3.subtract(b, a)) - angle(forward))) <= 1e-9, `bar ${k}`);
    }
  });

  test("meets the femur and the tibia at a stifle ahead of the hip over the hock", (): void => {
    assert.ok(femur !== undefined && tibia !== undefined && hip !== undefined);
    const folded: readonly IAutoMovieVector3[] = foldEquineBodyPose(tucked.chain, tucked.turns);
    const [a, b, c] = [folded[0], folded[1], folded[2]];
    assert.ok(a !== undefined && b !== undefined && c !== undefined);
    const upper: number = angle(AutoMovieEngineVector3.subtract(b, a));
    const lower: number = angle(AutoMovieEngineVector3.subtract(c, b));
    // The femur slopes forward and down from the hip; the tibia comes back to the hock under it.
    assert.ok(upper > 0 && upper < Math.PI);
    assert.ok(lower < 0);
    // Folding turns only about the lateral axis: every bar keeps its length.
    const after: readonly number[] = segmentsEquineLibertyRows(folded);
    const before: readonly number[] = segmentsEquineLibertyRows(tucked.chain);
    for (const k of [0, 1, 2, 3]) assert.ok(Math.abs((after[k] ?? 0) - (before[k] ?? 0)) <= 1e-9, `bar ${k}`);
  });
});
