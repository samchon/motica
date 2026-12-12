import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanUseTool,
  IAutoMovieMotionTargetPoint,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanEveryday } from "../everyday/AutoMovieMotionHumanEveryday";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { refuseHumanMissing } from "../internal/human-performance-reading/refuseHumanMissing";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { testAffordance } from "../internal/test/motions/testAffordance";
import { AutoMovieMotionHumanEvaluator } from "../perform/AutoMovieMotionHumanEvaluator";
import { AutoMovieMotionHumanToolUse } from "./AutoMovieMotionHumanToolUse";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

test("useTool reports the absent vessel for a held stirring tool", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const tool: IAutoMovieMotionHumanProp = driverWithFace({ x: 0, y: 0.24, z: 0 });
  const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanUseTool.IParams> =
    motionActionContext(body, {
      tool: "stir", prop: tool.subject, hand: "right",
      on: { kind: "prop", subject: "bowl", point: "inside" },
    }, { props: [tool], holds: { right: tool.subject }, carried: { right: tool.frame } });
  const error: ReturnType<typeof readMotionFinding> = readMotionFinding(
    AutoMovieMotionHumanToolUse.useTool({
      ...context,
      offset: 4,
      prop: (subject: string): ReturnType<typeof context.prop> => {
        if (subject === "bowl") throw refuseHumanMissing("prop", subject, [tool.subject]);
        return context.prop(subject);
      },
    }),
  );
  assert.equal(error.value, "bowl");
  assert.equal(error.location?.filmTime, 4);
});

/** The test driver in the wrist frame, with its tip along the shaft. */
function driverWithFace(face: IAutoMovieVector3): IAutoMovieMotionHumanProp {
  const frame: IAutoMovieRigidTransform = {
    position: { x: 0, y: 0, z: 0 },
    rotation: AutoMovieEngineQuaternion.identity(),
  };
  return {
    subject: "driver",
    frame,
    points: {},
    affordances: [
      testAffordance("grip", "handle", frame.position, frame.rotation, {
        grip: "power",
        aperture: 0.03,
        length: 0.09,
      }),
      testAffordance("face", "surface", face),
    ],
  };
}

/**
 * Drive upward into a ceiling while staying on the entered foot plants.
 *
 * @evidence contracts/development/testing.md#behavioral-verification The template is entered with a held screwdriver on two canonical bodies.
 * @evidence contracts/development/testing.md#independent-expectations The tip reaches the authored point with the shaft pointing upward and the entry foot plants intact. An unreachable point reports its height.
 */
test("useTool drives into a ceiling and refuses an unreachable height", async () => {
  const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
  const face: IAutoMovieVector3 = { x: 0, y: 0.24, z: 0 };
  const driver: IAutoMovieMotionHumanProp = driverWithFace(face);
  for (const person of ["m-average", "f-small"] as const) {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody(person);
    const options: motionActionContext.IOptions = {
      props: [driver],
      holds: { right: driver.subject },
      carried: { right: driver.frame },
    };
    const on: IAutoMovieMotionTargetPoint = {
      kind: "point",
      frame: "world",
      at: {
        x: -0.16,
        y: body.measure.stature + 0.04,
        z: 0.22,
      },
      normal: { x: 0, y: -1, z: 0 },
    };
    const params: IAutoMovieMotionHumanUseTool.IParams = {
      tool: "screwdriver",
      prop: driver.subject,
      hand: "right",
      count: 2,
      on,
    };
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanUseTool.IParams> =
      motionActionContext(body, params, options);
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanToolUse.useTool(context));
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    const display: ReturnType<typeof motionActionContext.prepareDisplay> =
      motionActionContext.prepareDisplay(body);
    const entry: IAutoMovieResolvedBones = body.poseResolution.resolveMap(context.entry.pose);
    for (const cue of ["contact1", "contact2"] as const) {
      const time: number | undefined = plan.events.find(({ name }) => name === cue)?.time;
      assert.ok(time !== undefined, cue);
      const { bones } = display(read(time, [], undefined, context.entry.posture));
      const hand: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex.rightHand]!;
      const shown: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        hand.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(hand.worldRotation, face),
      );
      const shaft: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        hand.worldRotation,
        up,
      );
      assert.ok(
        AutoMovieEngineVector3.distance(shown, on.at) <= 0.01,
        `${person} ${cue} meets the screw`,
      );
      assert.ok(
        (AutoMovieEngineVector3.angleBetween(shaft, up) * 180) / Math.PI <=
          AutoMovieEngineFilmTolerance.SITE_ATTITUDE,
        `${person} ${cue} drives along the ceiling normal`,
      );
      for (const side of ["leftFoot", "rightFoot"] as const) {
        const index: number = AutoMovieEngineBoneIndex[side];
        assert.ok(
          AutoMovieEngineVector3.distance(bones[index]!.worldPosition, entry[index]!.worldPosition) <=
            AutoMovieEngineFilmTolerance.SLIP,
          `${person} ${cue} keeps its ${side} plant`,
        );
      }
    }
    const height: number = body.measure.stature + 1;
    const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanToolUse.useTool({
        ...context,
        params: { ...params, on: { ...on, at: { ...on.at, y: height } } },
      }),
    );
    assert.deepEqual([refused.kind, refused.axis, refused.value], ["reach", "on", height]);
  }
});

/**
 * Work into the floor from a kneel and into a workpiece from a seat.
 *
 * @evidence contracts/development/testing.md#behavioral-verification The public kneel, sit and tool templates supply the entered support and the prepared contact.
 * @evidence contracts/development/testing.md#independent-expectations The tool meets the named point and the entered knee, foot and seat carriers keep their displayed positions through the stroke.
 */
test("useTool retains the kneeling and seated supports through floor and bench contacts", async () => {
  for (const person of ["m-average", "f-small"] as const) {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody(person);
    const entry: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
    const display: ReturnType<typeof motionActionContext.prepareDisplay> =
      motionActionContext.prepareDisplay(body);
    const supported = [
      {
        floor: true,
        motion: requireMotionValue(AutoMovieMotionHumanEveryday.kneel({
          ...entry,
          params: { kind: "sitBack", rise: false, hold: 0.25 },
        })),
        part: "rightLowerLeg",
        witnesses: ["rightLowerLeg", "leftLowerLeg"],
      },
      {
        floor: false,
        motion: requireMotionValue(AutoMovieMotionHumanEveryday.sit({
          ...entry,
          params: {
            seat: {
              at: { x: 0, y: body.measure.shank + body.measure.ankleHeight, z: -0.2 },
              yaw: 0,
              depth: 0.45,
            },
            hold: 0.25,
          },
        })),
        part: "seat",
        witnesses: ["hips", "leftFoot", "rightFoot"],
      },
    ] as const;
    for (const { floor, motion, part, witnesses } of supported) {
      assert.ok(motion.ends !== undefined, part);
      const posture: IAutoMovieMotionHumanPosture =
        AutoMovieMotionHumanEvaluator.prepareRead(body, motion)(
          motion.end,
          [],
          undefined,
          entry.entry.posture,
        );
      const { bones: before } = display(posture);
      const hand: IAutoMovieVector3 = before[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
      const supports: IAutoMovieMotionHumanEntryState.ISupport[] = motion.contacts
        .filter(({ end }) => end === 1)
        .map(({ part, kind, support }) => ({ part, kind, support }));
      assert.ok(supports.some((contact) => contact.part === part), part);
      // Size the staged driver from the entered wrist so floor and bench cases
      // test tool contact on the existing support instead of body recruitment.
      const face: IAutoMovieVector3 = { x: 0, y: floor ? hand.y : 0.24, z: 0 };
      const driver: IAutoMovieMotionHumanProp = driverWithFace(face);
      const on: IAutoMovieMotionTargetPoint = {
        kind: "point",
        frame: "world",
        at: { x: hand.x, y: floor ? 0 : hand.y, z: hand.z + (floor ? 0.08 : 0.32) },
        normal: floor ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: -1 },
      };
      const params: IAutoMovieMotionHumanUseTool.IParams = {
        tool: "screwdriver",
        prop: driver.subject,
        hand: "right",
        count: 1,
        on,
      };
      const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanUseTool.IParams> =
        motionActionContext(body, params, {
          posture,
          base: motion.ends,
          supports,
          props: [driver],
          holds: { right: driver.subject },
          carried: { right: driver.frame },
        });
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanToolUse.useTool(context));
      const contact: number | undefined = plan.events.find(({ name }) => name === "contact1")?.time;
      assert.ok(contact !== undefined, part);
      assert.ok(plan.contacts.some((support) =>
        support.part === part && support.start === 0 && support.end === 1,
      ), part);
      const { bones: at } = display(
        AutoMovieMotionHumanEvaluator.prepareRead(body, plan)(contact, [], undefined, posture),
      );
      const wrist: IAutoMovieResolvedBone = at[AutoMovieEngineBoneIndex.rightHand]!;
      const tip: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        wrist.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(wrist.worldRotation, face),
      );
      assert.ok(AutoMovieEngineVector3.distance(tip, on.at) <= AutoMovieEngineFilmTolerance.SITE, person);
      for (const bone of witnesses) {
        const index: number = AutoMovieEngineBoneIndex[bone];
        assert.ok(
          AutoMovieEngineVector3.distance(at[index]!.worldPosition, before[index]!.worldPosition) <=
            AutoMovieEngineFilmTolerance.SLIP,
          `${person} holds its ${bone} support`,
        );
      }
    }
  }
});
