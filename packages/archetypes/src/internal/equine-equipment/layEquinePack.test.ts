import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieModelPart, IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import { AutoMovieArchetypeQuadrupedSkeleton } from "../../animals/AutoMovieArchetypeQuadrupedSkeleton";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { EquineQuartered } from "../equine-body-placement/EquineQuartered";
import type { QuadrupedSkeletonRotation } from "../quadruped-anatomy/QuadrupedSkeletonRotation";
import { rigEquineArchetype } from "../quadruped-anatomy/rigEquineArchetype";
import { ofQuadrupedCarriage } from "../quadruped-placement/ofQuadrupedCarriage";
import { EQUINE_HARNESS_ESTIMATES } from "./EQUINE_HARNESS_ESTIMATES";
import { saddleEquinePack } from "./saddleEquinePack";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("layEquinePack", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "pack" }, 99));
  const rig = rigEquineArchetype(horse.dimensions);
  const withers: number | undefined = horse.dimensions.withersHeight;
  assert.ok(withers !== undefined, "withers height");
  const size = saddleEquinePack(withers);
  const r: number = EQUINE_HARNESS_ESTIMATES.strap;
  function of(model: Pick<AutoMovieArchetype, "parts">, id: string): IAutoMovieModelPart {
    const found: IAutoMovieModelPart | undefined = model.parts.find((each: IAutoMovieModelPart): boolean => each.id === id);
    assert.ok(found !== undefined, id);
    return found;
  }
  function part(id: string): IAutoMovieModelPart {
    return of(horse, id);
  }
  function placed(model: Pick<AutoMovieArchetype, "parts">, id: string): IAutoMovieTransform {
    const found: IAutoMovieTransform | null = of(model, id).transform;
    assert.ok(found !== null, id);
    return found;
  }
  // A point in a frame's local space.
  function local(frame: IAutoMovieTransform, point: IAutoMovieVector3): IAutoMovieVector3 {
    return AutoMovieEngineQuaternion.rotateVector(AutoMovieEngineQuaternion.inverse(frame.rotation), AutoMovieEngineVector3.subtract(point, frame.translation));
  }

  test("lays each side's pads in arcs at the hitch, mirrored across the spine", (): void => {
    for (let k = 1; k <= EQUINE_HARNESS_ESTIMATES.arc; k++) {
      const left = part(`pad-left-${k}`).transform;
      const right = part(`pad-right-${k}`).transform;
      assert.ok(left !== null && right !== null);
      assert.ok(Math.abs(left.translation.z - rig.hitch.z) <= 1e-9 && Math.abs(right.translation.z - rig.hitch.z) <= 1e-9, `pad ${k}`);
      assert.ok(Math.abs(left.translation.x + right.translation.x) <= 1e-9 && Math.abs(left.translation.y - right.translation.y) <= 1e-9, `pad ${k}`);
    }
  });

  test("rests each load on its pad's side, facing out from the spine, a pad's length wide", (): void => {
    const left = horse.affordance("leftLoad");
    const right = horse.affordance("rightLoad");
    assert.ok(left.frame.translation.x > 0 && right.frame.translation.x < 0);
    assert.ok(Math.abs(left.frame.translation.x + right.frame.translation.x) <= 1e-9);
    assert.ok(Math.abs(left.frame.translation.z - rig.hitch.z) <= 1e-9);
    for (const [load, sign] of [
      [left, 1],
      [right, -1],
    ] satisfies [typeof left, number][]) {
      const out = AutoMovieEngineQuaternion.rotateVector(load.frame.rotation, { x: 0, y: 1, z: 0 });
      assert.ok(sign * out.x > 0 && Math.abs(out.z) <= 1e-9);
      assert.equal(load.width, size.along);
    }
  });

  test("ties a following lead at the pads' back on the spine, where the croup piece leaves", (): void => {
    const at = { x: 0, y: rig.back + r, z: rig.hitch.z - size.along / 2 };
    assert.ok(AutoMovieEngineVector3.distance(horse.affordance("tie").frame.translation, at) <= 1e-9);
    // The croup strap runs from there to its clearance above the tail's root.
    const clearance: number = horse.dimensions.croupClearance ?? Number.NaN;
    const end = { x: 0, y: rig.dock.y + clearance, z: rig.dock.z };
    const croup = part("croup").transform;
    assert.ok(croup !== null && AutoMovieEngineVector3.distance(croup.translation, AutoMovieEngineVector3.prepareLerp(at, end)(0.5)) <= 1e-9);
  });

  test("girths the barrel, collars the chest and breeches the quarters", (): void => {
    for (const prefix of ["cinch", "breast", "breeching"])
      for (let k = 1; k <= EQUINE_HARNESS_ESTIMATES.arc; k++) part(`${prefix}-${k}`);
    for (const id of ["breast-left", "breast-right", "hip-left", "hip-right"]) part(id);
  });

  test("carries the breeching on the hindquarters and joins the croup piece to both bones when the croup turns", (): void => {
    const carriage = ofQuadrupedCarriage(horse, AutoMovieArchetypeQuadruped.species(horse));
    const joints: (QuadrupedSkeletonRotation | undefined)[] = [];
    joints[AutoMovieArchetypeQuadrupedSkeleton.INDEX.hindquarters] = { flexion: 12, abduction: 0, twist: 0 };
    const posed = AutoMovieArchetypeQuadrupedSkeleton.pose(horse, joints, carriage.parts, carriage.contacts);
    const rest: IAutoMovieTransform = placed(horse, "hindquarters");
    const now: IAutoMovieTransform = placed(posed, "hindquarters");
    const rear: readonly string[] = EquineQuartered.filter((id: string): boolean => horse.parts.some((each: IAutoMovieModelPart): boolean => each.id === id));
    assert.deepEqual(rear, [
      ...Array.from({ length: EQUINE_HARNESS_ESTIMATES.arc }, (_: unknown, k: number): string => `breeching-${k + 1}`),
      "hip-left",
      "hip-right",
    ]);
    for (const id of rear)
      assert.ok(AutoMovieEngineVector3.distance(local(now, placed(posed, id).translation), local(rest, placed(horse, id).translation)) <= 1e-9, id);
    // The croup piece leaves the pads where it did and meets the turned croup.
    const before: NonNullable<ReturnType<typeof horse.span>["value"]> = requireArchetypeFixture(horse.span("croup"));
    const after: typeof before = requireArchetypeFixture(posed.span("croup"));
    assert.ok(AutoMovieEngineVector3.distance(after.from, before.from) <= 1e-9);
    assert.ok(AutoMovieEngineVector3.distance(local(now, after.to), local(rest, before.to)) <= 1e-9);
    assert.ok(AutoMovieEngineVector3.distance(after.to, before.to) > 1e-3);
    assert.ok(AutoMovieEngineVector3.distance(placed(posed, "croup").translation, AutoMovieEngineVector3.prepareLerp(after.from, after.to)(0.5)) <= 1e-9);
  });
});
