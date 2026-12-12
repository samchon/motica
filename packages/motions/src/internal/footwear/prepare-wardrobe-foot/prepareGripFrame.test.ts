import assert from "node:assert/strict";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { describe, test } from "vitest";
import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShape,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import type { IWardrobePropParams } from "../../apparel/hands/IWardrobePropParams";
import { prepareOffset } from "../../hand-placement/human-hand/prepareOffset";
import type { IWardrobeFootGripFrame } from "./IWardrobeFootGripFrame";
import { prepareGripFrame } from "./prepareGripFrame";

const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const ZERO: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

function box(
  id: string,
  x: number,
  y: number,
  z: number,
  hx: number,
  hy: number,
  hz: number,
): IAutoMoviePhysicalShape {
  return {
    id,
    kind: "box",
    material: "leather",
    transform: { position: { x, y, z }, rotation: IDENTITY },
    halfExtents: { x: hx, y: hy, z: hz },
  };
}

interface ISampleCountResult {
  readonly affordanceReads: number;
  readonly shapeReads: number;
  readonly prepAffordanceReads: number;
  readonly prepShapeReads: number;
  readonly results: readonly IWardrobeFootGripFrame[];
}

describe("prepareGripFrame (#4671)", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext<IWardrobePropParams> =
    motionActionContext<IWardrobePropParams>(body, { prop: "shoe" });
  const site: IAutoMovieVector3 = prepareOffset(
    body,
    "left",
    "palm",
    "flat",
  )().point;
  const palmSegment: IAutoMovieMotionHumanColliders.ISegment =
    body.colliders.segments.find(
      (segment: IAutoMovieMotionHumanColliders.ISegment): boolean =>
        segment.bone === "leftHand",
    )!;

  const leftWall: IAutoMoviePhysicalShape = box(
    "upperLeft",
    0.0675,
    0.0345,
    0,
    0.006,
    0.0225,
    0.182,
  );
  const rightWall: IAutoMoviePhysicalShape = box(
    "upperRight",
    -0.0675,
    0.0345,
    0,
    0.006,
    0.0225,
    0.182,
  );
  const sole: IAutoMoviePhysicalShape = box(
    "sole",
    0,
    0.006,
    0,
    0.0735,
    0.006,
    0.182,
  );
  const shapes: readonly IAutoMoviePhysicalShape[] = [
    leftWall,
    rightWall,
    sole,
  ];
  const affordances: readonly IAutoMovieAffordance[] = [
    {
      id: "heelLeft",
      kind: "handle",
      frame: {
        translation: { x: 0.0675, y: 0.057, z: -0.155 },
        rotation: AutoMovieEngineMath.quaternionFromBasis(
          { x: 0, y: -1, z: 0 },
          { x: 1, y: 0, z: 0 },
          { x: 0, y: 0, z: 1 },
        ),
        scale: { x: 1, y: 1, z: 1 },
      },
      extent: null,
      grip: "precision",
      aperture: 0.012,
    },
    {
      id: "heelRight",
      kind: "handle",
      frame: {
        translation: { x: -0.0675, y: 0.057, z: -0.155 },
        rotation: AutoMovieEngineMath.quaternionFromBasis(
          { x: 0, y: -1, z: 0 },
          { x: -1, y: 0, z: 0 },
          { x: 0, y: 0, z: -1 },
        ),
        scale: { x: 1, y: 1, z: 1 },
      },
      extent: null,
      grip: "precision",
      aperture: 0.012,
    },
  ];

  test("pre-binds both heel grips once at preparation with zero prop reads across N=10 and N=200 queries", () => {
    function runSampleCount(sampleCount: number): ISampleCountResult {
      let affordanceReads: number = 0;
      let shapeReads: number = 0;
      const prop: IAutoMovieMotionHumanPropReader["prop"] = {
        subject: "shoe",
        frame: { position: ZERO, rotation: IDENTITY },
        points: {},
        get affordances(): readonly IAutoMovieAffordance[] {
          ++affordanceReads;
          return affordances;
        },
        get shapes(): readonly IAutoMoviePhysicalShape[] {
          ++shapeReads;
          return shapes;
        },
      };
      const read = prepareGripFrame(context, prop, "left", site);
      const prepAffordanceReads: number = affordanceReads;
      const prepShapeReads: number = shapeReads;

      const yawStep: (degrees: number) => IAutoMovieQuaternion =
        AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
      const results: IWardrobeFootGripFrame[] = [];
      for (let i: number = 0; i < sampleCount; ++i) {
        const yaw: number = (i * 37) % 360;
        results.push(
          requireMotionValue(read({
            position: { x: 0.1 * (i % 5), y: 0, z: 0.25 },
            rotation: yawStep(yaw),
          })),
        );
      }
      return {
        affordanceReads,
        shapeReads,
        prepAffordanceReads,
        prepShapeReads,
        results,
      };
    }

    const small: ISampleCountResult = runSampleCount(10);
    const large: ISampleCountResult = runSampleCount(200);

    // Zero additional prop affordance or shape reads after preparation for both N=10 and N=200.
    assert.ok(small.prepAffordanceReads > 0 && small.prepShapeReads > 0);
    assert.equal(small.affordanceReads, small.prepAffordanceReads);
    assert.equal(small.shapeReads, small.prepShapeReads);
    assert.equal(large.affordanceReads, large.prepAffordanceReads);
    assert.equal(large.shapeReads, large.prepShapeReads);
    assert.equal(large.affordanceReads, small.affordanceReads);
    assert.equal(large.shapeReads, small.shapeReads);

    // First 10 queries match bit-exact regardless of total query count.
    for (let i: number = 0; i < 10; ++i)
      assert.deepStrictEqual(large.results[i], small.results[i]);
  });

  test("clears the palm off the heel upper wall and selects the shoulder-facing heel side", () => {
    const prop: IAutoMovieMotionHumanPropReader["prop"] = {
      subject: "shoe",
      frame: { position: ZERO, rotation: IDENTITY },
      points: {},
      affordances,
      shapes,
    };
    const read = prepareGripFrame(context, prop, "left", site);

    const forwardShoe: IAutoMovieRigidTransform = {
      position: ZERO,
      rotation: IDENTITY,
    };
    const reversedShoe: IAutoMovieRigidTransform = {
      position: ZERO,
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle({
        x: 0,
        y: 1,
        z: 0,
      })(180),
    };
    const front: IWardrobeFootGripFrame = requireMotionValue(read(forwardShoe));
    const back: IWardrobeFootGripFrame = requireMotionValue(read(reversedShoe));

    assert.notEqual(front.site, back.site);
    assert.equal(front.grip, "precision");
    assert.equal(back.grip, "precision");

    // Reconstruct the wrist transform from the returned grip frame and verify
    // the palm collider does not penetrate any shoe solid past RIGID film tolerance.
    const wristPosition: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      front.frame.position,
      AutoMovieEngineQuaternion.rotateVector(front.frame.rotation, site),
    );
    const palmPose: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareCompose({
        position: wristPosition,
        rotation: front.frame.rotation,
      })({ position: palmSegment.offset, rotation: palmSegment.rotation });
    for (const shape of shapes) {
      const gap: number = AutoMovieEnginePhysics.preparePhysicalShapePairDistance(
        palmSegment.shapes[0]!,
        shape,
      )(palmPose, forwardShoe);
      assert.ok(
        gap >= -AutoMovieEngineFilmTolerance.RIGID - 1e-6,
        `palm penetrates ${shape.id} by ${gap} m`,
      );
    }

    // Reversed and interleaved re-reads stay bit-exact.
    assert.deepStrictEqual(requireMotionValue(read(forwardShoe)), front);
    assert.deepStrictEqual(requireMotionValue(read(reversedShoe)), back);
  });
});
