import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanLongTool,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanUseTool,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanTool,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

/**
 * Check tool timing and reach through the direct authoring commands.
 *
 * Scenarios:
 *
 * 1. A held saw reaches the world work point every half second, even when its
 *    contact postures are read in reverse order.
 * 2. A two-hand rake beyond the trailing arm's reach refuses the work point.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the stored-body tool scenarios, contact timing and refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Samples the saw plan at authored contact times and calls the two-hand owner with an out-of-reach point.
 * @evidence contracts/development/testing.md#independent-expectations Uses the supplied world work point, the half-second saw clock and the reach refusal for a point metres from the hand.
 */
describe("tool cycles", () => {
  const IDENTITY: IAutoMovieRigidTransform["rotation"] = {
    x: 0,
    y: 0,
    z: 0,
    w: 1,
  };

  test("Check tool timing and reach through the direct authoring commands", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
    const wrist: IAutoMovieRigidTransform = requireMotionValue(
      AutoMovieMotionHumanFrame.prepareAt(standing, { target: { type: "link", link: "rightHand" } })(0),
    );
    const grip: IAutoMovieRigidTransform = requireMotionValue(
      AutoMovieMotionHumanFrame.prepareAt(standing, { target: { type: "site", site: "gripRight" } })(0),
    );
    function tool(length: number): IAutoMovieMotionHumanProp {
      const handle: IAutoMovieAffordance = {
        id: "grip",
        kind: "handle",
        extent: null,
        frame: {
          translation: { x: 0, y: 0, z: 0 },
          rotation: IDENTITY,
          scale: { x: 1, y: 1, z: 1 },
        },
      };
      const face: IAutoMovieAffordance = {
        id: "face",
        kind: "surface",
        extent: null,
        frame: {
          translation: { x: 0, y: 0, z: length },
          rotation: IDENTITY,
          scale: { x: 1, y: 1, z: 1 },
        },
        width: 0.035,
      };
      return {
        subject: "tool",
        frame: { position: grip.position, rotation: wrist.rotation },
        points: {},
        affordances: [handle, face],
      };
    }

    const on: IAutoMovieVector3 = { x: -0.2, y: 0.85, z: 0.5 };
    const saw: IAutoMovieMotionHumanUseTool.IParams = {
      tool: "saw",
      prop: "tool",
      on: { kind: "point", frame: "world", at: on },
      count: 3,
    };
    const sawing = motionActionContext(body, saw, {
      props: [tool(0.28)],
      holds: { right: "tool" },
      seed: "tool-authoring",
    });
    const single: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanTool.cycles(sawing, saw));
    const track = single.tracks.find((candidate) => candidate.type === "posture");
    if (track?.type !== "posture") throw new Error("The cycle must supply its working posture");
    const contacts: number[] = single.events
      .filter((event) => /^contact\d+$/u.test(event.name))
      .map((event) => event.time);
    assert.ok(contacts.length === 3 &&
        [2, 1, 0].every((index: number): boolean => {
          const seconds: number = contacts[index]!;
          const hand = track.read(seconds).limbs.rightArm!;
          const point: IAutoMovieVector3 = AutoMovieEngineVector3.add(
            hand.point,
            AutoMovieEngineQuaternion.rotateVector(hand.rotation!, hand.contact!),
          );
          return (
            nclose(seconds - contacts[0]!, index * 0.5, 1e-12) &&
            vclose(point, on, 1e-12)
          );
        }), "the saw reaches the same work point on its fixed clock");
    assert.ok(single.holds?.[0]?.prop === "tool" &&
        single.holds[0].side === "right" &&
        single.wields?.tip === "face" &&
        track.start === 0 && track.end >= contacts[2]!, "working keeps the hand's hold, tool declaration through the final contact");

    const rake: IAutoMovieMotionHumanLongTool.IParams = {
      stroke: "rake",
      prop: "tool",
      at: { x: 4, y: 0.35, z: 1.1 },
      count: 2,
    };
    const raking = motionActionContext(body, rake, {
      props: [tool(0.68)],
      holds: { right: "tool" },
    });
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanTool.twoHanded(raking, rake));
    assert.deepEqual([error.kind, error.axis], ["reach", "at"]);
  });
});
