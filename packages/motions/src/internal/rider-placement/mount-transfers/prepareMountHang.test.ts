import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeHorse } from "@automovie/archetypes";
import { AutoMovieHumanCanonicalBody } from "@automovie/human";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieHumanCanonicalBody,
  IAutoMovieHumanParameters,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanObject,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSeated,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixture } from "../../test/human/fixtures/humanFixture";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { MOTION_HUMAN_PEOPLE } from "../../test/people/MOTION_HUMAN_PEOPLE";
import { AutoMovieMotionHumanBody } from "../../../body/AutoMovieMotionHumanBody";
import { AutoMovieMotionHumanObject } from "../../../perform/AutoMovieMotionHumanObject";
import { prepareStandPosture } from "../../locomotion/prepareStandPosture";
import { prepareSocket as seatedPrepareSocket } from "../../seated-placement/seated/prepareSocket";
import { prepareHumanTrunkPosePelvisPitch } from "../../trunk-posture/prepareHumanTrunkPosePelvisPitch";
import { BACKS } from "../../vehicle-transfers/sit-place/BACKS";
import { HUMAN_MOUNT_HOP } from "./HUMAN_MOUNT_HOP";
import type { IHumanMountOnFrameFrame } from "./IHumanMountOnFrameFrame";
import type { IPrepareMountHangResult } from "./IPrepareMountHangResult";
import type { IPrepareMountMaterialSeatContext } from "./IPrepareMountMaterialSeatContext";
import type { MountContext } from "./MountContext";
import { prepareHumanMountOnFrame } from "./prepareHumanMountOnFrame";
import { mountFootrestError } from "./mountFootrestError";
import { prepareMountHang } from "./prepareMountHang";
import { prepareMountMaterialSeatContext } from "./prepareMountMaterialSeatContext";
import { requireArchetypeFixture } from "../../test/requireArchetypeFixture";

/**
 * Synthetic ~1.70 m female rider parameters built from the `f-average`
 * population baseline with synthetic body and foot proportions to exercise
 * straddled stirrup leather sizing.
 */
const SYNTHETIC_STRADDLE_RIDER_PARAMS: IAutoMovieHumanParameters = {
  ...MOTION_HUMAN_PEOPLE["f-average"].params,
  body: {
    anatomy: {
      sex: "female",
      stature: 1700,
      chestCircumference: 860,
      underbustCircumference: 760,
      backNeckToWaist: 375,
      acrossBackShoulderWidth: 395,
      waistCircumference: 680,
      hipCircumference: 990,
      highHipCircumference: 860,
      inseam: 745,
      kneeCircumference: 335,
      calfCircumference: 345,
      calfHeight: 345,
      ankleCircumference: 205,
    },
  },
  extremities: {
    ...MOTION_HUMAN_PEOPLE["f-average"].params.extremities,
    feet: {
      left: { footLength: 245, footBreadth: 90, ankleHeight: 60 },
      right: { footLength: 245, footBreadth: 90, ankleHeight: 60 },
    },
  },
};

function hangOnStockHorse(
  body: IAutoMovieMotionHumanBody,
  withoutTreads: boolean = false,
  obstructSwing: boolean = false,
): IPrepareMountHangResult {
  const horse: Extract<ReturnType<typeof AutoMovieArchetypeHorse.create>, { success: true }>["value"] =
    requireArchetypeFixture(AutoMovieArchetypeHorse.create({}));
  const placement: IAutoMovieMotionHumanObject.IPlacement = {
    at: { x: 0, y: 0, z: 0 },
    yaw: 90,
  };
  const prop: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
    "horse",
    horse,
    placement,
  );
  const seat: IAutoMovieMotionHumanSeated.ISeat =
    requireMotionValue(AutoMovieMotionHumanObject.prepareSeat(horse, undefined, "horse"))(
      placement,
    );
  const propReader: IAutoMovieMotionHumanPropReader = {
    prop,
    frame: (): IAutoMovieRigidTransform => prop.frame,
    snapshot: (): IAutoMovieMotionHumanPropReader.ISnapshot => ({
      frame: prop.frame,
      posed: {
        affordances: prop.affordances ?? [],
        shapes: prop.shapes ?? [],
      },
    }),
    state: (): Readonly<Record<string, number>> => ({}),
  };
  const context: MountContext = {
    body,
    offset: 0,
    prop: (): IAutoMovieMotionHumanPropReader => propReader,
  };
  const standing: IAutoMovieMotionHumanPosture = prepareStandPosture(body)(
    { x: 0, y: 0, z: -0.6 },
    90,
  );
  const start: IAutoMovieVector3 = seatedPrepareSocket(body)(standing);
  const pelvisPitch: ReturnType<typeof prepareHumanTrunkPosePelvisPitch> =
    prepareHumanTrunkPosePelvisPitch();
  const final: typeof BACKS.upright = BACKS.upright;
  function finalFrame(): IHumanMountOnFrameFrame {
    return {
      root: standing.root,
      yaw: 90,
      pitch: pelvisPitch(final.pitch) + (seat.pitch ?? 0),
      roll: seat.roll ?? 0,
      joints:
        final.joints.hips === undefined ? {} : { hips: final.joints.hips },
    };
  }
  const bound: ReturnType<typeof prepareMountMaterialSeatContext> = prepareMountMaterialSeatContext(context, seat, finalFrame);
  assert.ok(bound.success);
  const material: IPrepareMountMaterialSeatContext | undefined = bound.value;
  assert.ok(material !== undefined, "material seat context binds stock horse");
  const nominal: (t: number) => IHumanMountOnFrameFrame =
    prepareHumanMountOnFrame({
      body,
      seat,
      start,
      goal: material.goal,
      climb: 2,
      hop: HUMAN_MOUNT_HOP * body.measure.thigh,
      yaw: 90,
      turn: 0,
      final,
    });
  const end: IHumanMountOnFrameFrame = nominal(2);
  return prepareMountHang(
    body,
    withoutTreads ? { ...material, affordances: [], shapes: [] } : material,
    { ...end, limbs: {} },
    (state: Readonly<Record<string, number>>): ReturnType<typeof prepareMountMaterialSeatContext> => {
      if (obstructSwing) {
        // Keep the opening plumb measurement. With no tread at rest, each
        // side must then inspect the material between rest and full swing.
        const swing: IAutoMovieAffordance | undefined = material.affordances.find(
          (a: IAutoMovieAffordance): boolean => a.id === "leftStirrupSwing",
        );
        assert.ok(swing?.travel);
        const travel: number | undefined = state[swing.id];
        if (travel === 0 && state.rightStirrupSwing === undefined)
          return { success: true, value: { ...material, shapes: [] } };
        if (travel === swing.travel / 2) {
          const error: IAutoMovieMotionError = mountFootrestError(material, "unreadable swing", "left");
          return {
            success: false, value: null, errors: [error],
            warnings: [{ ...error, severity: "warning", reason: "inspect the hinge" }],
          };
        }
      }
      return prepareMountMaterialSeatContext(context, seat, finalFrame, state);
    },
  );
}

describe("prepareMountHang", (): void => {
  test("reports the hinge finding and advice when an intermediate swing cannot be observed", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const result: IPrepareMountHangResult = hangOnStockHorse(body, false, true);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map((error: IAutoMovieMotionError): string => error.reason), ["unreadable swing"]);
    assert.deepEqual(result.warnings?.map((warning: IAutoMovieMotionError): string => warning.reason), ["inspect the hinge"]);
    assert.ok(result.errors[0]!.location?.point !== undefined);
  });

  test("reports both material tread failures with their own world witnesses", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const result: IPrepareMountHangResult = hangOnStockHorse(body, true);
    assert.ok(!result.success);
    assert.deepEqual(result.errors.map(({ path }) => path), [
      "footrests.left",
      "footrests.right",
    ]);
    assert.ok(result.errors.every(({ location }) => location?.point !== undefined));
    assert.notDeepEqual(result.errors[0]!.location!.point, result.errors[1]!.location!.point);
  });

  test("admits the stock standing horse mount for a synthetic 1.70 m female rider with straddled leather sizing", (): void => {
    const canonical: IAutoMovieHumanCanonicalBody.IBody =
      AutoMovieHumanCanonicalBody.prepare(SYNTHETIC_STRADDLE_RIDER_PARAMS, {
        mass: 63,
        id: "synthetic-straddle-rider",
      });
    const body: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.create(
      canonical.skeleton,
      canonical.profile,
    );
    const result: IPrepareMountHangResult = hangOnStockHorse(body);
    assert.ok(result.success && result.value !== null, result.success ? "admitted" : result.errors.map(({ reason }) => reason).join(", "));
    assert.equal(result.value.leathers.left.length, 1);
    assert.equal(result.value.leathers.right.length, 1);
    const leftLeather: number =
      result.value.state[result.value.leathers.left[0]!]!;
    const rightLeather: number =
      result.value.state[result.value.leathers.right[0]!]!;
    assert.ok(
      Math.abs(leftLeather - rightLeather) <= 1e-6,
      `symmetric leathers: ${leftLeather} vs ${rightLeather}`,
    );
    assert.ok(
      leftLeather <= 0.01,
      `straddled synthetic rider leather does not over-lengthen below default drop: ${leftLeather}`,
    );
    assert.equal(result.value.key.feet.left.planted, true);
    assert.equal(result.value.key.feet.right.planted, true);
  });

  test("admits the stock standing horse mount for canonical m-average and f-small riders", async (): Promise<void> => {
    for (const name of humanFixture.NAMES) {
      const body: IAutoMovieMotionHumanBody = await humanFixtureBody(name);
      const result: IPrepareMountHangResult = hangOnStockHorse(body);
      assert.ok(
        result.success && result.value !== null,
        `${name}: ${result.success ? "admitted" : result.errors.map(({ reason }) => reason).join(", ")}`,
      );
      assert.equal(result.value.key.feet.left.planted, true, `${name} left`);
      assert.equal(result.value.key.feet.right.planted, true, `${name} right`);
    }
  });
});
