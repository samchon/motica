import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";
import { AutoMovieMotionHumanEvaluator } from "../../index";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { checkWatch } from "./checkWatch";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("checkWatch", () => {
  test("presents the left wrist through the reading hold and returns to the entry pose", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(checkWatch(context));

    assert.equal(motion.decisive, "atWatch");
    const arrival: IAutoMovieMotionEvent | undefined = motion.events.find(
      (event): boolean => event.name === "atWatch",
    );
    const taskEnd: IAutoMovieMotionEvent | undefined = motion.events.find(
      (event): boolean => event.name === "taskEnd",
    );
    const release: IAutoMovieMotionEvent | undefined = motion.events.find(
      (event): boolean => event.name === "relax",
    );
    assert.ok(arrival && taskEnd && release);
    assert.ok(0 < arrival.time && arrival.time < taskEnd.time);
    assert.ok(Math.abs(release.time - taskEnd.time - 1.5) < 1e-9);
    assert.ok(release.time < motion.end);
    assert.deepEqual(motion.holds, []);
    assert.ok(
      motion.contacts.every(
        (contact): boolean =>
          contact.part === "leftFoot" || contact.part === "rightFoot",
      ),
    );

    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display: ReturnType<typeof motionActionContext.prepareDisplay> =
      motionActionContext.prepareDisplay(body);
    function bones(seconds: number): IAutoMovieResolvedBones {
      return display(read(seconds, [], undefined, context.entry.posture)).bones;
    }
    const opening: IAutoMovieResolvedBones = bones(0);
    const held: IAutoMovieResolvedBones = bones((taskEnd.time + release.time) / 2);
    const wrist: IAutoMovieResolvedBone =
      held[AutoMovieEngineBoneIndex.leftHand]!;
    const eyes: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      AutoMovieEngineVector3.add(
        held[AutoMovieEngineBoneIndex.leftEye]!.worldPosition,
        held[AutoMovieEngineBoneIndex.rightEye]!.worldPosition,
      ),
      0.5,
    );
    const toEyes: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      eyes,
      wrist.worldPosition,
    );
    const palm: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      wrist.worldRotation,
      body.surfaces.sockets.palmLeft.normal,
    );
    const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      held[AutoMovieEngineBoneIndex.head]!.worldRotation,
      { x: 0, y: 0, z: 1 },
    );
    const pitch: number =
      (Math.atan2(-forward.y, Math.hypot(forward.x, forward.z)) * 180) / Math.PI;
    const viewingDistance: number = AutoMovieEngineVector3.length(toEyes);
    assert.ok(Math.abs(viewingDistance - 0.362) < 1e-6, `expected a 0.362 m reading distance, got ${viewingDistance} m`);
    assert.ok(
      AutoMovieEngineVector3.dot(palm, AutoMovieEngineVector3.normalize(toEyes)) <
        -0.999,
    );
    assert.ok(Math.abs(pitch - 35) < 1e-6);
    assert.deepEqual(
      held[AutoMovieEngineBoneIndex.rightHand],
      opening[AutoMovieEngineBoneIndex.rightHand],
    );
    for (const seconds of [arrival.time, release.time]) {
      assert.ok(
        AutoMovieEngineVector3.distance(
          bones(seconds)[AutoMovieEngineBoneIndex.leftHand]!.worldPosition,
          wrist.worldPosition,
        ) < 1e-6,
      );
    }

    assert.deepEqual(bones(motion.end), opening);
    assert.deepEqual(bones((taskEnd.time + release.time) / 2), held);
  });

  test("refuses an occupied left hand before presenting the wrist", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { holds: { left: "bag" } },
    );

    const result: ReturnType<typeof checkWatch> = checkWatch(context);
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.deepEqual([error.kind, error.axis, error.value], ["affordance", "hand", "bag"]);
  });
});
