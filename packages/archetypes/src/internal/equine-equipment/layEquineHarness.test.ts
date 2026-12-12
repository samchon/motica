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
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("layEquineHarness", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "harness" }, 101));
  const rig = rigEquineArchetype(horse.dimensions);
  const r: number = EQUINE_HARNESS_ESTIMATES.strap;
  function placed(model: Pick<AutoMovieArchetype, "parts">, id: string): IAutoMovieTransform {
    const found: IAutoMovieModelPart | undefined = model.parts.find((each: IAutoMovieModelPart): boolean => each.id === id);
    assert.ok(found !== undefined && found.transform !== null, id);
    return found.transform;
  }
  function at(id: string): IAutoMovieTransform {
    return placed(horse, id);
  }
  // A point in a frame's local space.
  function local(frame: IAutoMovieTransform, point: IAutoMovieVector3): IAutoMovieVector3 {
    return AutoMovieEngineQuaternion.rotateVector(AutoMovieEngineQuaternion.inverse(frame.rotation), AutoMovieEngineVector3.subtract(point, frame.translation));
  }

  test("holds a cart's shafts at the hitch", (): void => {
    const hitch = horse.affordance("hitch");
    assert.equal(hitch.kind, "hook");
    assert.ok(AutoMovieEngineVector3.distance(hitch.frame.translation, rig.hitch) <= 1e-9);
  });

  test("sets the driving saddle's pad on the back at the hitch, a tug at each flank on the barrel's axis", (): void => {
    assert.ok(AutoMovieEngineVector3.distance(at("pad").translation, { x: 0, y: rig.back + EQUINE_HARNESS_ESTIMATES.pad.thickness / 2, z: rig.hitch.z }) <= 1e-9);
    const axis: number = rig.back - rig.barrel.halfDepth;
    assert.ok(AutoMovieEngineVector3.distance(at("tug-left").translation, { x: rig.barrel.halfWidth + r, y: axis, z: rig.hitch.z }) <= 1e-9);
    assert.ok(AutoMovieEngineVector3.distance(at("tug-right").translation, { x: -(rig.barrel.halfWidth + r), y: axis, z: rig.hitch.z }) <= 1e-9);
  });

  test("runs the girth round the barrel in the saddle's cross-section", (): void => {
    for (let k = 1; k <= EQUINE_HARNESS_ESTIMATES.arc; k++) assert.ok(Math.abs(at(`girth-${k}`).translation.z - rig.hitch.z) <= 1e-9, `girth ${k}`);
  });

  test("runs the backstrap from behind the pad to the croup a strap's radius over the quarters", (): void => {
    const from = { x: 0, y: rig.back + r, z: rig.hitch.z - EQUINE_HARNESS_ESTIMATES.pad.length / 2 };
    const croup = { x: 0, y: rig.quarters.y + rig.barrel.halfDepth + r, z: rig.quarters.z };
    assert.ok(AutoMovieEngineVector3.distance(at("backstrap").translation, AutoMovieEngineVector3.prepareLerp(from, croup)(0.5)) <= 1e-9);
  });

  test("lays the breeching level at its drop below the point of buttock", (): void => {
    const drop: number = horse.dimensions.breechingDrop ?? Number.NaN;
    for (let k = 1; k <= EQUINE_HARNESS_ESTIMATES.arc; k++) assert.ok(Math.abs(at(`breeching-${k}`).translation.y - (rig.buttock.y - drop)) <= 1e-9, `breeching ${k}`);
  });

  test("carries the rear straps on the hindquarters and joins the backstrap to both bones when the croup turns", (): void => {
    const carriage = ofQuadrupedCarriage(horse, AutoMovieArchetypeQuadruped.species(horse));
    const joints: (QuadrupedSkeletonRotation | undefined)[] = [];
    joints[AutoMovieArchetypeQuadrupedSkeleton.INDEX.hindquarters] = { flexion: 12, abduction: 0, twist: 0 };
    const posed = AutoMovieArchetypeQuadrupedSkeleton.pose(horse, joints, carriage.parts, carriage.contacts);
    const rest: IAutoMovieTransform = at("hindquarters");
    const now: IAutoMovieTransform = placed(posed, "hindquarters");
    const rear: readonly string[] = EquineQuartered.filter((id: string): boolean => horse.parts.some((part: IAutoMovieModelPart): boolean => part.id === id));
    assert.deepEqual(rear, [
      "crupper",
      ...Array.from({ length: EQUINE_HARNESS_ESTIMATES.arc }, (_: unknown, k: number): string => `breeching-${k + 1}`),
      "breeching-left",
      "breeching-right",
      "hip-left",
      "hip-right",
      "hip-left-drop",
      "hip-right-drop",
    ]);
    for (const id of rear)
      assert.ok(AutoMovieEngineVector3.distance(local(now, placed(posed, id).translation), local(rest, at(id).translation)) <= 1e-9, id);
    // The backstrap leaves the trunk where it did and meets the turned croup.
    const before: NonNullable<ReturnType<typeof horse.span>["value"]> = requireArchetypeFixture(horse.span("backstrap"));
    const after: typeof before = requireArchetypeFixture(posed.span("backstrap"));
    assert.ok(AutoMovieEngineVector3.distance(after.from, before.from) <= 1e-9);
    assert.ok(AutoMovieEngineVector3.distance(local(now, after.to), local(rest, before.to)) <= 1e-9);
    assert.ok(AutoMovieEngineVector3.distance(after.to, before.to) > 1e-3);
    assert.ok(AutoMovieEngineVector3.distance(placed(posed, "backstrap").translation, AutoMovieEngineVector3.prepareLerp(after.from, after.to)(0.5)) <= 1e-9);
  });

  test("mirrors the collar's side straps across the spine", (): void => {
    const left = at("collar-left").translation;
    const right = at("collar-right").translation;
    assert.ok(Math.abs(left.x + right.x) <= 1e-9 && Math.abs(left.y - right.y) <= 1e-9 && Math.abs(left.z - right.z) <= 1e-9);
  });
});
