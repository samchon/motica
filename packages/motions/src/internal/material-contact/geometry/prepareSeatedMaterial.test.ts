import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";

import { prepareStandPosture } from "../../locomotion/prepareStandPosture";
import { prepareSeatedMaterial } from "./prepareSeatedMaterial";
import type { ISeat } from "./prepare-seated-material/ISeat";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("prepareSeatedMaterial", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };
  const backrestRot = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(90);
  const upsideDown = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(180);

  const chair: IAutoMovieMotionHumanProp = {
    subject: "chair",
    frame: { position: { x: 0, y: 0, z: 0 }, rotation: identity },
    points: {},
    affordances: [
      {
        id: "seat",
        kind: "surface",
        width: 0.5,
        depth: 0.5,
        frame: { translation: { x: 0, y: 0.45, z: 0 }, rotation: identity, scale: { x: 1, y: 1, z: 1 } },
        extent: null,
      },
      {
        id: "back",
        kind: "surface",
        width: 0.5,
        depth: 0.45,
        frame: { translation: { x: 0, y: 0.72, z: -0.22 }, rotation: backrestRot, scale: { x: 1, y: 1, z: 1 } },
        extent: null,
      },
      {
        id: "underside",
        kind: "surface",
        width: 0.5,
        depth: 0.5,
        frame: { translation: { x: 0, y: 0.4, z: 0 }, rotation: upsideDown, scale: { x: 1, y: 1, z: 1 } },
        extent: null,
      },
    ],
  };

  test("shares the opening articulation and its warning across seat and backrest", async (): Promise<void> => {
    const context: IAutoMovieMotionHumanActionContext =
      motionActionContext(await humanFixtureBody("m-average"), {}, { offset: 4 });
    const issue: IAutoMovieArchetypeError = {
      domain: "archetype", archetype: "chair", kind: "articulation", severity: "warning",
      path: "tilt", axis: "tilt", value: 8, feasible: null, expected: "less tilt",
      reason: "The chair is near its tilt limit.", fix: "Use a smaller inclination.",
    };
    const reads: number[] = [];
    const reader: IAutoMovieMotionHumanPropReader = {
      prop: chair,
      frame: (): IAutoMovieMotionHumanProp["frame"] => chair.frame,
      snapshot(t: number): IAutoMovieMotionHumanPropReader.ISnapshot {
        reads.push(t);
        return { frame: chair.frame, posed: { affordances: chair.affordances! }, diagnostics: [issue] };
      },
    };
    const result: ReturnType<typeof prepareSeatedMaterial> = prepareSeatedMaterial({
      ...context,
      prop: (): IAutoMovieMotionHumanPropReader => reader,
    }, {
      at: { x: 0, y: 0.45, z: 0 }, yaw: 0, carrier: "chair", point: "seat", back: 8, backrest: "back",
    });
    assert.ok(result.success && result.value?.back !== undefined);
    assert.deepEqual(reads, [4]);
    assert.equal(result.warnings?.length, 1);
    assert.equal(result.warnings[0]?.source, issue);
  });

  test("distinguishes a missing named carrier from an uncarried seat", async (): Promise<void> => {
    const context: IAutoMovieMotionHumanActionContext =
      motionActionContext(await humanFixtureBody("m-average"), {}, { offset: 4 });
    const seat: ReturnType<typeof prepareSeatedMaterial> =
      prepareSeatedMaterial(context, { at: { x: 0, y: 0.45, z: 0 }, yaw: 0, carrier: "chair" });
    assert.ok(!seat.success);
    assert.equal(seat.value, null);
    assert.equal(seat.errors[0]!.axis, "prop");
    assert.equal(seat.errors[0]!.value, "chair");
    assert.equal(seat.errors[0]!.location?.filmTime, 4);
  });

  test("returns undefined without carrier/point, refuses downward seat normals, and binds seat + backrest bearings", async () => {
    const body = await humanFixtureBody("m-average");
    const ctx = motionActionContext(body, {}, { props: [chair] });

    assert.equal(
      requireMotionValue(prepareSeatedMaterial(ctx, { at: { x: 0, y: 0.45, z: 0 }, yaw: 0 })),
      undefined,
    );

    const down: ReturnType<typeof readMotionFinding> = readMotionFinding(prepareSeatedMaterial(ctx, {
      at: { x: 0, y: 0.4, z: 0 },
      yaw: 0,
      carrier: "chair",
      point: "underside",
    }));
    assert.deepEqual([down.kind, down.axis, down.value], ["reach", "seat", "underside"]);

    const bound: ISeat | undefined = requireMotionValue(prepareSeatedMaterial(ctx, {
      at: { x: 0, y: 0.45, z: 0.25 },
      yaw: 0,
      carrier: "chair",
      point: "seat",
      back: 8,
      backrest: "back",
    }));
    assert.ok(bound !== undefined);
    assert.ok(nclose(bound.vertical, 1, 1e-12));
    assert.ok(bound.back !== undefined);

    const stand = prepareStandPosture(body)({ x: 0, y: 0, z: 0 }, 0);
    const seatedPosture = {
      ...stand,
      root: { x: 0, y: 0.48, z: 0 },
      joints: {
        ...stand.joints,
        leftUpperLeg: [90, 0, 0] as const,
        rightUpperLeg: [90, 0, 0] as const,
        leftLowerLeg: [90, 0, 0] as const,
        rightLowerLeg: [90, 0, 0] as const,
      },
      limbs: {},
    };
    const bearing: ReturnType<ISeat["bearing"]>["value"] = requireMotionValue(bound.bearing(seatedPosture));
    assert.ok(bearing !== undefined);
    assert.ok(bearing.patch !== undefined && bearing.patch.length >= 1);
  });

  /**
   * A seat on a carrier that names no point settles on the carrier's one
   * `seat` affordance, and refuses on a carrier with several.
   *
   * 1. A bench declaring one `seat` affordance binds a level face (vertical 1)
   *    with the prop support naming that affordance, though the seat names no
   *    point.
   * 2. A bench declaring two `seat` affordances refuses on `seat.point` with
   *    both ids as the alternatives.
   * 3. The chair, which declares no `seat` affordance, binds nothing.
   */
  test("defaults a carrier's point to its one seat affordance", async () => {
    const body = await humanFixtureBody("m-average");
    const seatAffordance = (id: string, x: number) => ({
      id,
      kind: "seat" as const,
      width: 0.5,
      depth: 0.4,
      frame: { translation: { x, y: 0.45, z: 0.2 }, rotation: identity, scale: { x: 1, y: 1, z: 1 } },
      extent: null,
    });
    const bench: IAutoMovieMotionHumanProp = {
      subject: "bench",
      frame: { position: { x: 0, y: 0, z: 0 }, rotation: identity },
      points: {},
      affordances: [seatAffordance("left", 0)],
    };
    const pair: IAutoMovieMotionHumanProp = {
      ...bench,
      subject: "pair",
      affordances: [seatAffordance("left", -0.3), seatAffordance("right", 0.3)],
    };
    const ctx = motionActionContext(body, {}, { props: [chair, bench, pair] });

    const bound: ISeat | undefined = requireMotionValue(
      prepareSeatedMaterial(ctx, { at: { x: 0, y: 0.45, z: 0.2 }, yaw: 0, carrier: "bench" }),
    );
    assert.ok(bound !== undefined && nclose(bound.vertical, 1, 1e-12));
    assert.deepEqual(bound.support, { kind: "prop", subject: "bench", point: "left" });

    const pairFinding: ReturnType<typeof readMotionFinding> = readMotionFinding(
      prepareSeatedMaterial(ctx, { at: { x: 0, y: 0.45, z: 0.2 }, yaw: 0, carrier: "pair" }),
    );
    assert.ok(pairFinding.axis === "seat.point" &&
      pairFinding.feasible?.kind === "alternatives" &&
      pairFinding.feasible.values.join() === "left,right");

    assert.equal(
      requireMotionValue(prepareSeatedMaterial(ctx, { at: { x: 0, y: 0.45, z: 0 }, yaw: 0, carrier: "chair" })),
      undefined,
    );
  });
});
