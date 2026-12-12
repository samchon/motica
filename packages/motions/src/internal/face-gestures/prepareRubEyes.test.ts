import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEnginePhysics,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import { prepareRubEyes } from "./prepareRubEyes";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("prepareRubEyes", () => {
  test("rubs both ways twice, dwells on the nose bridge, and returns to entry", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("f-small");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { subject: "dee" },
    );
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(prepareRubEyes(context));
    const atEyes: number = event("atEyes");
    const taskEnd: number = event("taskEnd");
    const relax: number = event("relax");
    assert.equal(motion.decisive, "atEyes");
    assert.equal(event("ready"), atEyes);
    assert.equal(event("strokeStart"), atEyes);
    assert.equal(event("strokeEnd"), taskEnd);
    close(taskEnd - atEyes, 1);
    close(relax - taskEnd, 0.2);
    close(motion.end - relax, atEyes);
    assert.deepEqual(
      motion.contacts.filter(({ part }) => part === "rightHand"),
      [
        {
          part: "rightHand",
          kind: "grip",
          start: atEyes / motion.end,
          end: relax / motion.end,
          support: { kind: "person", subject: "dee", region: "noseBridge" },
        },
      ],
    );

    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const face: readonly AutoMovieHumanoidBone[] = [
      "head",
      "jaw",
      "leftEye",
      "rightEye",
    ];
    const curled: readonly AutoMovieHumanoidBone[] = body.colliders.bones.filter(
      (bone) => /^right(?:Thumb|Middle|Ring|Little)/.test(bone),
    );
    assert.ok(curled.length > 0);
    const demand = body.poseResolution.prepareBones([
      "rightIndexDistal",
      ...face,
      ...curled,
    ]);
    const bridgeOf =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePointNormal(
        body.surfaces.regions.noseBridge,
      );
    const fingertipOf =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePointNormal(
        body.surfaces.regions.indexTipRight,
      );
    for (const [second, direction] of [
      [0.125, 1],
      [0.375, -1],
      [0.625, 1],
      [0.875, -1],
    ] as const) {
      const offset: IAutoMovieVector3 = relativeTip(atEyes + second);
      assert.ok(
        offset.x * direction > body.measure.hand * 0.1,
        `rub at ${second} seconds must pass across the nose bridge`,
      );
      close(offset.y, 0, AutoMovieEngineFilmTolerance.REFINEMENT);
      close(offset.z, 0, AutoMovieEngineFilmTolerance.REFINEMENT);
    }
    for (const t of [relax, taskEnd, atEyes, taskEnd + 0.1])
      close(
        AutoMovieEngineVector3.length(relativeTip(t)),
        0,
        AutoMovieEngineFilmTolerance.REFINEMENT,
      );
    close(
      AutoMovieEngineVector3.distance(tip(motion.end), tip(0)),
      0,
      AutoMovieEngineFilmTolerance.REFINEMENT,
    );
    const clearance = prepareClearance(body, face, curled);
    const frames: number = Math.ceil(motion.end * 48);
    for (let frame: number = 0; frame <= frames; ++frame) {
      const second: number = (motion.end * frame) / frames;
      assert.ok(
        clearance(bones(second)) >= 0,
        `a curled finger penetrates the face at ${second} seconds`,
      );
    }

    function event(name: string): number {
      const found = motion.events.find((event) => event.name === name);
      assert.ok(found, `rubEyes publishes ${name}`);
      return found.time;
    }

    function bones(t: number): IAutoMovieResolvedBones {
      return demand.map(display(read(t, [])));
    }

    function tip(t: number): IAutoMovieVector3 {
      return fingertipOf(bones(t)[AutoMovieEngineBoneIndex.rightIndexDistal]!)
        .point;
    }

    function relativeTip(t: number): IAutoMovieVector3 {
      const posed: IAutoMovieResolvedBones = bones(t);
      const bridge = bridgeOf(posed[AutoMovieEngineBoneIndex.head]!);
      const finger = fingertipOf(posed[AutoMovieEngineBoneIndex.rightIndexDistal]!);
      return AutoMovieEngineVector3.subtract(finger.point, bridge.point);
    }
  });
});

function prepareClearance(
  body: IAutoMovieMotionHumanBody,
  face: readonly AutoMovieHumanoidBone[],
  fingers: readonly AutoMovieHumanoidBone[],
): (bones: IAutoMovieResolvedBones) => number {
  const digitColliders = colliders(fingers);
  const pairs = colliders(face).flatMap(({ frame: head, shapes: faceShapes }) =>
    digitColliders.flatMap(({ frame: finger, shapes: fingerShapes }) =>
      faceShapes.flatMap((shape) =>
        fingerShapes.map((other) => ({
          head,
          finger,
          gap: AutoMovieEnginePhysics.preparePhysicalShapePairDistance(
            shape,
            other,
          ),
        })),
      ),
    ),
  );
  assert.ok(pairs.length > 0);
  return (bones: IAutoMovieResolvedBones): number =>
    Math.min(
      ...pairs.map(({ head, finger, gap }) => gap(head(bones), finger(bones))),
    );

  function colliders(names: readonly AutoMovieHumanoidBone[]) {
    return body.colliders.segments.flatMap(
      (segment: IAutoMovieMotionHumanColliders.ISegment) => {
        const bone: AutoMovieHumanoidBone | undefined = names.find(
          (name) => name === segment.bone,
        );
        if (bone === undefined) return [];
        const index: number = AutoMovieEngineBoneIndex[bone];
        const offset: IAutoMovieRigidTransform = {
          position: segment.offset,
          rotation: segment.rotation,
        };
        return [
          {
            shapes: segment.shapes,
            frame(bones: IAutoMovieResolvedBones): IAutoMovieRigidTransform {
              const { worldPosition, worldRotation } = bones[index]!;
              return AutoMovieEngineRigidTransform.prepareCompose({
                position: worldPosition,
                rotation: worldRotation,
              })(offset);
            },
          },
        ];
      },
    );
  }
}

function close(actual: number, expected: number, tolerance: number = 1e-9): void {
  assert.ok(
    Math.abs(actual - expected) < tolerance,
    `expected ${actual} within ${tolerance} of ${expected}`,
  );
}
