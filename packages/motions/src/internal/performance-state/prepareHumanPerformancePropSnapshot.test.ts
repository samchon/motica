import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import type {
  IAutoMovieMotionHumanObject,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShape,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import { AutoMovieMotionHumanObject } from "../../index";
import {
  prepareHumanPerformancePropSnapshot,
} from "./prepareHumanPerformancePropSnapshot";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { prepareHumanPropSite } from "../object-articulation/prepareHumanPropSite";
import { testAffordance } from "../test/motions/testAffordance";

/** The neutral rotation, exact in binary64. */
const NEUTRAL: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

/** The model's named seat and collider maintain a quarter-metre offset. */
function model(
  position: number,
  collider: boolean = true,
): IAutoMovieMotionHumanObject.IModel {
  return {
    affordances: [testAffordance("saddle", "seat", x(position))],
    ...(collider
      ? {
          shapes: (): IAutoMoviePhysicalShape[] => [
            {
              id: "seat-body",
              kind: "sphere",
              radius: 1 / 8,
              material: "seat",
              transform: { position: x(position + 1 / 4), rotation: NEUTRAL },
            },
          ],
        }
      : {}),
  };
}

/** A point on the X axis, in metres. */
/** Assert each read is defined and within 1e-12 of its expected value. */
function assertCloseAll(
  actual: readonly (number | undefined)[],
  expected: readonly number[],
  message: string,
): void {
  assert.equal(actual.length, expected.length, message);
  actual.forEach((value, i) =>
    assert.ok(value !== undefined && nclose(value, expected[i]!, 1e-12), `${message}: ${i} read ${value}`),
  );
}

function x(distance: number): IAutoMovieVector3 {
  return { x: distance, y: 0, z: 0 };
}

/**
 * An externally posed model supplies the snapshot at the very same film second
 * as the displayed frame, posed with the performance's articulation state of
 * that second. It owns even an absent collider list. An internally driven model
 * supplies local geometry only without an external pose; a rigid model uses its
 * declared rest geometry. A named world site uses the same posed payload when
 * no explicit world point owns it, including a site that the payload removes.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names carrier time, external geometry precedence, absent colliders, driven and rigid fallbacks, and world site ownership.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the snapshot and site owners with literal carrier, posed model and articulation callbacks, recording which reader runs and at what seconds. It checks geometry, removes the external site's payload, and tests the explicit world point without a model read.
 * @evidence contracts/development/testing.md#independent-expectations At 2 s the carrier X is 18 and the posed seat offset is 1/4, so its named world X is 18.25. The collider is another 1/4 m away. At 3 s the model omits its collider. The state reader gives a slide of t/4, so the external pose receives 1/2 at 2 s and 3/4 at 3 s. An explicit world site at X = 32 + t returns 35 at 3 s.
 */
describe("prepareHumanPerformancePropSnapshot", () => {
  test("supplies each prop model's snapshot at the displayed second by its posing", () => {
    const modelReads: number[] = [];
    const drivenReads: number[] = [];
    const composed: Readonly<Record<string, number>>[] = [];
    function travel(seconds: number): Record<string, number> {
      return { slide: seconds / 4 };
    }
    const atRest: IAutoMovieMotionHumanObject.IPlacement = { at: x(0), yaw: 0 };
    const stateful: IAutoMovieMotionHumanObject.IModel = {
      ...model(1 / 8),
      articulate: (
        travel: Readonly<Record<string, number>>,
      ): IAutoMovieMotionHumanObject.IModel => model(travel.slide ?? 1 / 8),
    };
    const moving: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "moving",
      {
        ...stateful,
        articulate: () => {
          throw new Error("external models own their posed geometry");
        },
      },
      atRest,
      (seconds: number): IAutoMovieMotionHumanObject.IPlacement => ({
        at: x(4 + seconds),
        yaw: 0,
      }),
      undefined,
      undefined,
      (
        seconds: number,
        state: Readonly<Record<string, number>>,
      ): IAutoMovieMotionHumanObject.IModel => {
        modelReads.push(seconds);
        composed.push(state);
        return seconds === 4
          ? { affordances: [] }
          : model(seconds / 8, seconds < 3);
      },
    );
    const articulated: IAutoMovieMotionHumanProp =
      AutoMovieMotionHumanObject.prop("articulated", stateful, atRest);
    const rigid: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "rigid",
      model(1 / 8),
      atRest,
    );
    function frame(seconds: number): IAutoMovieRigidTransform {
      return {
        position: x(16 + seconds),
        rotation: NEUTRAL,
      };
    }
    function driven(seconds: number): Record<string, number> {
      drivenReads.push(seconds);
      return { slide: seconds / 2 };
    }

    moving.motion?.(2);
    assert.deepStrictEqual(modelReads, [], "ordinary reads leave the external pose unread");

    const snapshot = prepareHumanPerformancePropSnapshot(moving, frame, travel);
    const tracked: IAutoMovieMotionHumanPropReader.ISnapshot = snapshot(2);
    const absent: IAutoMovieMotionHumanPropReader.ISnapshot = snapshot(3);
    assertCloseAll([
        tracked.frame.position.x,
        tracked.posed.affordances[0]?.frame.translation.x,
        tracked.posed.shapes?.[0]?.transform.position.x,
        absent.frame.position.x,
        absent.posed.affordances[0]?.frame.translation.x,
      ], [18, 1 / 4, 1 / 2, 19, 3 / 8], "the carrier view and posed geometry share film time");
    assert.ok(absent.posed.shapes === undefined, "the external pose owns missing colliders too");
    assert.deepStrictEqual(modelReads, [2, 3], "exactly one external pose per sample");
    assert.deepStrictEqual(composed, [{ slide: 1 / 2 }, { slide: 3 / 4 }], "the external pose receives the articulation state of its second");
    const swung: IAutoMovieMotionHumanPropReader.ISnapshot =
      prepareHumanPerformancePropSnapshot(articulated, frame, driven)(2);
    const still: IAutoMovieMotionHumanPropReader.ISnapshot =
      prepareHumanPerformancePropSnapshot(rigid, frame, driven)(2);
    assertCloseAll([
        swung.posed.affordances[0]?.frame.translation.x,
        swung.posed.shapes?.[0]?.transform.position.x,
        still.posed.affordances[0]?.frame.translation.x,
        still.posed.shapes?.[0]?.transform.position.x,
      ], [1, 5 / 4, 1 / 8, 3 / 8], "driven and rigid geometry stay in prop space");
    assert.deepStrictEqual(drivenReads, [2], "only the driven model reads articulation travel");

    const override: IAutoMovieMotionHumanProp = {
      ...moving,
      subject: "override",
      point: () => (seconds) => ({
        point: x(32 + seconds),
        normal: { x: 0, y: 1, z: 0 },
        rotation: NEUTRAL,
      }),
    };
    function siteOf(prop: IAutoMovieMotionHumanProp): ReturnType<typeof prepareHumanPropSite> {
      const state: IAutoMovieMotionHumanPerformanceState.IPropState = {
        prop,
        sharedCarry: [],
        tethered: [],
        writers: () => [],
        travel,
        flights: () => [],
        frame,
      };
      return prepareHumanPropSite(state, frame, "saddle");
    }
    const site: ReturnType<typeof siteOf> = siteOf(moving);
    assert.ok(vclose(requireMotionValue(site(2)).position, x(18 + 1 / 4), 1e-12), "the named site shares the snapshot's film time and carrier frame");
    assert.ok(vclose(requireMotionValue(siteOf(override)(3)).position, x(35), 1e-12), "an explicit world point owns the named site");
    assert.equal(readMotionFinding(site(4)).axis, "point", "the external payload can remove the named site");
    assert.deepStrictEqual(modelReads, [2, 3, 2, 4], "one pose per demanded external site");
  });
});
