import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";
import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { preparedMotion } from "../test/motions/preparedMotion";
import { readMotionFinding } from "../test/motions/readMotionFinding";

import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { UP } from "../reference-frames/UP";
import { stagedHangHoldName } from "../suspension-exercise/stagedHangHoldName";
import type { IMonkeyTraverseEntry } from "./prepare-monkey-traverse-entry/IMonkeyTraverseEntry";
import { prepareMonkeyTraverseEntry } from "./prepareMonkeyTraverseEntry";
import type { IOn } from "./rope-holds/IOn";
import { on as ropeHoldsOn } from "./rope-holds/on";
import type { ILine } from "./rope-line/ILine";
import { read as ropeLineRead } from "./rope-line/read";

describe("prepareMonkeyTraverseEntry", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };

  function horizontalRope(): IAutoMovieMotionHumanProp {
    const bar: IAutoMovieAffordance = {
      id: "line",
      kind: "bar",
      frame: {
        translation: { x: 0, y: 2.2, z: 0 },
        rotation: identity,
        scale: { x: 1, y: 1, z: 1 },
      },
      extent: null,
      length: 4,
    };
    return {
      subject: "rope",
      fixed: true,
      frame: { position: { x: 0, y: 0, z: 0 }, rotation: identity },
      points: {},
      affordances: [bar],
    };
  }

  test("reads four stationary limb stations from a completed hanging action and refuses mid-cut or reversed travel", async () => {
    const body = await humanFixtureBody("m-average");
    const rope = horizontalRope();
    const setupCtx = motionActionContext(
      body,
      {},
      { at: { x: 0, y: 0, z: 0 }, yaw: 90, props: [rope] },
    );
    const line: ILine = requireMotionValue(ropeLineRead(setupCtx, "rope", "line"));
    const holds: IOn = requireMotionValue(ropeHoldsOn(setupCtx, "rope", "line"));

    const rhTarget = holds.at({ x: 0.45, y: 2.2, z: 0 }, { x: 0, y: -1, z: 0 });
    const lhTarget = holds.at({ x: 0.25, y: 2.2, z: 0 }, { x: 0, y: -1, z: 0 });
    const rfTarget = holds.at({ x: -0.45, y: 2.2, z: 0 }, UP);
    const lfTarget = holds.at({ x: -0.65, y: 2.2, z: 0 }, UP);

    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hang"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(setupCtx, {
      phases: [{ name: "hang", length: 1.0, fixed: true, event: false }],
    }));
    const hangPrepared: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(setupCtx, {
      phases,
      base: {
        ...requireMotionValue(AutoMovieMotionHumanBase.hang(setupCtx, {
          phases,
          stances: [
            {
              time: "end",
              holds: [
                { effector: { type: "hand", side: "right" }, target: rhTarget },
                { effector: { type: "hand", side: "left" }, target: lhTarget },
                { effector: { type: "foot", side: "right" }, target: rfTarget },
                { effector: { type: "foot", side: "left" }, target: lfTarget },
              ],
            },
          ],
        })),
        ends: { kind: "hanging" },
      },
      parts: [],
    }));

    const endPosture = AutoMovieMotionHumanEvaluator.prepareRead(body, hangPrepared)(
      hangPrepared.end,
      [],
    );
    const endPose = AutoMovieMotionHumanPosture.prepareDisplay(body)(endPosture);
    const bones = preparePoseBones(body)(endPose);
    const shownRightHand = AutoMovieMotionHumanObject.prepareGrip(body, { side: "right" })(bones).position;
    const shownLeftHand = AutoMovieMotionHumanObject.prepareGrip(body, { side: "left" })(bones).position;
    const shownRightFoot = bones[AutoMovieEngineBoneIndex.rightToes]!.worldPosition;
    const shownLeftFoot = bones[AutoMovieEngineBoneIndex.leftToes]!.worldPosition;

    const projectOnBar = (p: { x: number }) => ({ x: p.x, y: 2.2, z: 0 });
    const exactRh = holds.at(projectOnBar(shownRightHand), { x: 0, y: -1, z: 0 });
    const exactLh = holds.at(projectOnBar(shownLeftHand), { x: 0, y: -1, z: 0 });
    const exactRf = holds.at(projectOnBar(shownRightFoot), UP);
    const exactLf = holds.at(projectOnBar(shownLeftFoot), UP);

    const priorContacts: IAutoMovieMotionHumanContactWindow[] = [
      {
        part: "rightHand",
        kind: "grip",
        start: 0,
        end: 1,
        support: {
          kind: "prop",
          subject: "rope",
          point: stagedHangHoldName("line", exactRh),
        },
      },
      {
        part: "leftHand",
        kind: "grip",
        start: 0,
        end: 1,
        support: {
          kind: "prop",
          subject: "rope",
          point: stagedHangHoldName("line", exactLh),
        },
      },
      {
        part: "rightFoot",
        kind: "plant",
        start: 0,
        end: 1,
        support: {
          kind: "prop",
          subject: "rope",
          point: stagedHangHoldName("line", exactRf),
        },
      },
      {
        part: "leftFoot",
        kind: "plant",
        start: 0,
        end: 1,
        support: {
          kind: "prop",
          subject: "rope",
          point: stagedHangHoldName("line", exactLf),
        },
      },
    ];

    const baseCtx = motionActionContext(
      body,
      {},
      {
        offset: 1.0,
        pose: endPose,
        base: { kind: "hanging" },
        props: [rope],
        holds: { left: "rope", right: "rope" },
        supports: priorContacts.map(({ part, kind, support }) => ({
          part,
          kind,
          support,
        })),
      },
    );
    const priorMotion = {
      ...preparedMotion.part({
        contacts: priorContacts,
        ends: { kind: "hanging" as const },
      }),
      end: 1.0,
      interrupts: {},
    };
    const contCtx: IAutoMovieMotionHumanActionContext = {
      ...baseCtx,
      entry: {
        ...baseCtx.entry,
        from: {
          name: "crawl",
          family: "crawl",
          params: {},
          offset: 0,
          share: 1,
          motion: priorMotion,
        },
      },
    };

    const route = {
      kind: "traverse" as const,
      style: "monkey" as const,
      rope: "rope",
      line: "line",
      along: 1.2,
    };
    const entered: IMonkeyTraverseEntry = requireMotionValue(
      prepareMonkeyTraverseEntry(contCtx, route, line),
    );
    assert.ok(nclose(entered.hands.right.station, shownRightHand.x - line.low.x, 0.02));
    assert.ok(nclose(entered.feet.left.station, shownLeftFoot.x - line.low.x, 0.02));

    assert.equal(
      readMotionFinding(
        prepareMonkeyTraverseEntry(
          contCtx,
          { ...route, along: -1.2 },
          line,
        ),
      ).axis,
      "along",
    );

    assert.equal(
      readMotionFinding(
        prepareMonkeyTraverseEntry(
          {
            ...contCtx,
            entry: {
              ...contCtx.entry,
              time: 0.7,
              from: { ...contCtx.entry.from!, share: 0.7 },
            },
          },
          route,
          line,
        ),
      ).axis,
      "cut",
    );
  });
});
