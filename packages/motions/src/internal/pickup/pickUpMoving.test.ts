import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanPickUpMoving,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import { readPreparedHumanPlan } from "../action-preparation/readPreparedHumanPlan";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { pickUpMoving } from "./pickUpMoving";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { testAffordance } from "../test/motions/testAffordance";
import { motionActionContext } from "../test/motions/motionActionContext";
import { pickUpBottle } from "../test/motions/authoring/pickUpBottle";

/**
 * An interception retains the grip taken on the moving part.
 *
 * Scenarios:
 * 1. Power closes at the interception key and keeps axial roll about the
 *    round handle through braking and lift.
 * 2. Hook follows the same mount and retains its bounded hook freedom.
 * 3. Precision follows the same mount and retains its fixed grasp.
 */
describe("pickUpMoving", () => {
  test("retains the grip an interception takes on the moving part", async () => {
    const body = await humanFixtureBody("m-average");
    const entered = motionActionContext(body, {});
    const shoulder = body.poseResolution.resolveMap(entered.entry.pose)[
      AutoMovieEngineBoneIndex.rightUpperArm
    ]!.worldPosition;
    const { bottle } = pickUpBottle(body, shoulder, 0.017, "part", "handle");
    const position = {
      x: shoulder.x,
      y: shoulder.y - 0.35,
      z: shoulder.z + 0.25,
    };
    const identity: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    const speed = 0.08;
    const support: IAutoMovieMotionHumanProp = {
      subject: "belt",
      frame: { ...identity, position },
      points: {},
      affordances: [testAffordance("rest", "socket", identity.position)],
      motion: (t) => ({
        ...identity,
        position: { ...position, x: position.x + t * speed },
      }),
    };
    const params: IAutoMovieMotionHumanPickUpMoving = {
      prop: bottle.subject,
      handle: "handle",
      hand: "right",
      closeAt: 0.8,
      lift: 0.025,
    };
    for (const [grip, freedom, axialRoll] of [
      ["power", "cylinder", true],
      ["hook", "hook", false],
      ["precision", "fixed", false],
    ] as const) {
      const part: IAutoMovieMotionHumanProp = {
        ...bottle,
        frame: support.frame,
        mounted: { prop: support.subject, point: "rest", offset: identity },
        affordances: [{ ...bottle.affordances![0]!, grip, symmetry: "round" }],
      };
      const fixture = motionActionContext(body, params, { props: [support, part] });
      // The socket and local mount are identity frames, so the mounted part
      // follows the belt exactly until the pickup takes over.
      const source: IAutoMovieMotionHumanActionPlan = requireMotionValue(pickUpMoving.plan({
        ...fixture,
        prop: (subject: string): IAutoMovieMotionHumanPropReader =>
          subject === part.subject
            ? { prop: part, frame: support.motion! }
            : fixture.prop(subject),
      }));
      const prepared: IAutoMovieMotionHumanActionPlan = requireMotionValue(readPreparedHumanPlan(source));
      const inspected = prepared.goals ?? source.goals ?? source;
      const keys = prepared.events;
      const closed = keys.find(({ name }) => name === "gripClosed")!.time;
      assert.equal(closed, params.closeAt);
      const off = keys.find(({ name }) => name === "liftOff")!.time;
      assert.ok(off > closed);
      const gripAt = (t: number) => inspected.posture(t).limbs.rightArm!;
      for (const second of [off, closed, (closed + off) / 2])
        assert.equal(gripAt(second).freedom?.type, freedom);
      const atClosure = gripAt(closed);
      const atLift = gripAt(off);
      assert.ok(
        nclose(atLift.point.x - atClosure.point.x, (speed * (off - closed)) / 2),
      );
      assert.deepEqual(
        prepared.holds?.map(({ site, grip, axialRoll }) => ({
          site,
          grip,
          axialRoll,
        })),
        [{ site: "handle", grip, axialRoll }],
      );
    }
  });
});
