import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";
import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPreparedPart,
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBaseClimbRope,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanProp,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPhases,
} from "../../../../index";
import assert from "node:assert/strict";

import { nclose } from "@automovie/config";
import { vclose } from "@automovie/config";
import { humanFixtureBody } from "../humanFixtureBody";
import { motionActionContext } from "../motionActionContext";
import { requireMotionValue } from "../requireMotionValue";
import { testAffordance } from "../testAffordance";

/** Stage a rope course and read its displayed grip and foot contacts. */
export async function ropeFixture() {
  const body = await humanFixtureBody("m-average");
  const line: IAutoMovieVector3 = { x: 0, y: 1.7, z: 0.28 };
  const rope: IAutoMovieMotionHumanProp = {
    subject: "rope",
    frame: {
      position: { x: 0, y: 0, z: 0 },
      rotation: AutoMovieEngineQuaternion.identity(),
    },
    points: {},
    fixed: true,
    affordances: [
      testAffordance(
        "line",
        "bar",
        line,
        AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(90),
        { length: 3.4 },
      ),
    ],
  };
  const at: IAutoMovieMotionHumanActionContext = motionActionContext(
    body,
    {},
    { props: [rope], offset: 2 },
  );
  const route: IAutoMovieMotionHumanBaseClimbRope = {
    type: "rope",
    line: { type: "site", entity: "rope", site: "line" },
    rise: 0.16,
  };
  const display = motionActionContext.prepareDisplay(body);
  const grips = {
    left: AutoMovieMotionHumanObject.prepareGrip(body, { side: "left" }),
    right: AutoMovieMotionHumanObject.prepareGrip(body, { side: "right" }),
  };
  const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
  return {
    body,
    rope,
    line,
    at,
    route,
    tolerance,
    placed,
    continued,
    check,
    locked,
    grip,
  };

  function continued(motion: ReturnType<typeof placed>): IAutoMovieMotionHumanActionContext {
    return motionActionContext(
      body,
      {},
      {
        props: [rope],
        offset: at.offset + motion.end,
        base: { kind: "hanging" },
        posture: motion.read(motion.end),
        supports: motion.contacts.filter(({ end }) => end === 1),
      },
    );
  }

  function placed(
    context: IAutoMovieMotionHumanActionContext,
    climb: IAutoMovieMotionHumanBaseClimbRope,
    hands?: readonly AutoMovieHumanSide[],
  ) {
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "course"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "course", length: 7, fixed: true, event: false }],
    }));
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanBase.climb(context, {
      route: climb,
      phases,
      start: "start",
      end: "end",
      ...(hands === undefined ? {} : { hands }),
    }));
    assert.equal(part.ends?.kind, "hanging");
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: part,
      parts: [],
    }));
    const posture = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const read = (t: number) => posture(
      t,
      [],
      undefined,
      context.entry.posture,
    );
    return {
      end: phases.end,
      contacts: part.contacts,
      events: part.events,
      read,
      bones: (t: number): IAutoMovieResolvedBones => display(read(t)).bones,
      active: (limb: IAutoMovieMotionHumanPreparedContact["part"], t: number): boolean =>
        part.contacts.some(
          ({ part: name, start, end }) => name === limb && start * phases.end < t && t < end * phases.end,
        ),
    };
  }

  function check(motion: ReturnType<typeof placed>, hands: readonly AutoMovieHumanSide[], rise: number) {
    const first: number[] = [];
    const last: number[] = [];
    const movements: IGripMove[] = [];
    const tail: IAutoMovieResolvedBones = motion.bones(motion.end);
    const left: IAutoMovieVector3 = tail[AutoMovieEngineBoneIndex.leftToes]!.worldPosition;
    const right: IAutoMovieVector3 = tail[AutoMovieEngineBoneIndex.rightToes]!.worldPosition;
    const middle: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(left, right)(
      0.5,
    );
    assert.ok(Math.hypot(middle.x - line.x, middle.z - line.z) <= tolerance);
    for (const side of hands) {
      const hand = `${side}Hand` as const;
      const windows = motion.contacts.filter(({ part }) => part === hand);
      assert.ok(windows.length > 1);
      for (const [index, window] of windows.entries()) {
        const at: number = window.start * motion.end;
        const mid: number = (window.start + window.end) / 2 * motion.end;
        const start: IAutoMovieVector3 = grip(side, motion.bones(at));
        assert.ok(Math.hypot(start.x - line.x, start.z - line.z) <= tolerance);
        assert.ok(vclose(grip(side, motion.bones(mid)), start, tolerance));
        if (index === 0) first.push(start.y);
        else {
          const previous = windows[index - 1]!;
          assert.ok(previous.end < window.start);
          // The moving hand opens a gap from the line, rather than sliding
          // along it to the next grip.
          const leaving: number = (2 * previous.end + window.start) / 3 * motion.end;
          const cleared: IAutoMovieVector3 = grip(side, motion.bones(leaving));
          assert.ok(
            Math.hypot(cleared.x - line.x, cleared.z - line.z) > tolerance,
          );
          movements.push({
            hand,
            time: (previous.end + window.start) / 2 * motion.end,
            quarter: (window.start - previous.end) / 4 * motion.end,
          });
        }
      }
      assert.equal(windows.at(-1)!.end, 1);
      last.push(grip(side, tail).y);
    }
    if (hands.length === 1) assert.ok(!motion.contacts.some(({ part }) => part === "leftHand"));
    assert.ok(
      nclose(Math.min(...last) - Math.min(...first), rise, 2 * tolerance),
    );
    assert.ok(
      nclose(Math.max(...last) - Math.max(...first), rise, 2 * tolerance),
    );
    return movements;
  }

  function grip(side: AutoMovieHumanSide, bones: IAutoMovieResolvedBones): IAutoMovieVector3 {
    return grips[side](bones).position;
  }

  function locked(motion: ReturnType<typeof placed>, { time, quarter }: IGripMove): void {
    const early: IAutoMovieResolvedBones = motion.bones(time - quarter);
    const late: IAutoMovieResolvedBones = motion.bones(time + quarter);
    for (const side of ["left", "right"] as const) {
      const toe: number = AutoMovieEngineBoneIndex[`${side}Toes`];
      assert.ok(motion.active(`${side}Foot`, time));
      assert.ok(
        vclose(early[toe]!.worldPosition, late[toe]!.worldPosition, tolerance),
      );
    }
  }
}

interface IGripMove {
  hand: "leftHand" | "rightHand";
  time: number;
  quarter: number;
}
