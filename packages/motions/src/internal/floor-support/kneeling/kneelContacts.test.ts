import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionClock,
  IAutoMovieMotionClockPhase,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
} from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { motionClockSequence } from "../../phase-clock/motionClockSequence";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import type { IKneelFootKey } from "./IKneelFootKey";
import type { IKneelKey } from "./IKneelKey";
import type { IKneelContactsSpanPhase } from "./kneel-contacts/IKneelContactsSpanPhase";
import { kneelContacts } from "./kneelContacts";

describe("kneelContacts", () => {
  const flat: IKneelFootKey = {
    at: { x: 0.1, y: 0, z: 0 },
    heading: 0,
    pitch: 0,
    toes: 0,
    planted: true,
  };
  // The kneeling foot steps back onto its toe pads and stays there.
  const back: IKneelFootKey = { ...flat, at: { x: 0.1, y: 0, z: -0.5 }, pitch: -50 };
  const right: IKneelFootKey = { ...flat, at: { x: -0.1, y: 0, z: 0 } };
  const keys: IKneelKey[] = [flat, back, back, back].map(
    (left: IKneelFootKey, i: number): IKneelKey => ({
      root: { x: 0, y: 0.9 - 0.1 * i, z: 0 },
      feet: { left, right },
    }),
  );
  // Down to both knees, a hold, and back up, each phase a second.
  const phases: IKneelContactsSpanPhase[] = [
    { name: "step", from: 0, to: 1 },
    { name: "lowering", from: 1, to: 2 },
    { name: "second", from: 2, to: 3 },
    { name: "settled", from: 3, to: 3 },
    { name: "up", from: 3, to: 2 },
    { name: "stand", from: 2, to: 1 },
    { name: "return", from: 1, to: 0 },
  ];
  const clock: IAutoMovieMotionClock = requireMotionValue(motionClockSequence(
    phases.map(({ name }: IKneelContactsSpanPhase): IAutoMovieMotionClockPhase => ({ name, duration: 1 })),
  ));
  const mat: IAutoMovieMotionHumanContactWindow.ISupport = { kind: "prop", subject: "mat" };
  const entered = async (): Promise<IAutoMovieMotionHumanActionContext> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    return motionActionContext(body, {}, {
      supports: [
        { part: "leftFoot", kind: "plant", support: mat },
        { part: "rightFoot", kind: "plant", support: { kind: "ground" } },
      ],
    });
  };
  const window = (
    part: IAutoMovieMotionHumanContactWindow["part"],
    kind: IAutoMovieMotionHumanContactWindow["kind"],
    start: number,
    end: number,
    support: IAutoMovieMotionHumanContactWindow.ISupport,
  ): IAutoMovieMotionHumanContactWindow => ({ part, kind, start, end, support });
  const same = (
    actual: IAutoMovieMotionHumanContactWindow[],
    expected: IAutoMovieMotionHumanContactWindow[],
  ): void => {
    assert.deepEqual(
      actual.map(({ part, kind, support }) => ({ part, kind, support })),
      expected.map(({ part, kind, support }) => ({ part, kind, support })),
    );
    actual.forEach((contact: IAutoMovieMotionHumanContactWindow, i: number): void => {
      assert.ok(Math.abs(contact.start - expected[i]!.start) <= 1e-12, `${i} start ${contact.start}`);
      assert.ok(Math.abs(contact.end - expected[i]!.end) <= 1e-12, `${i} end ${contact.end}`);
    });
  };

  test("plants a foot from its toe strike to its toe-off and bears each knee while it is down", async () => {
    same(kneelContacts(await entered(), keys, phases, clock, "left"), [
      // Struck at four fifths of the step; off a fifth into the return.
      window("leftFoot", "plant", 0.8 / 7, 6.2 / 7, mat),
      // The kneeling knee is down from its own phase through the hold.
      window("leftLowerLeg", "bear", 2 / 7, 5 / 7, mat),
      window("rightFoot", "plant", 0, 1, { kind: "ground" }),
      // The other knee is down only while both are.
      window("rightLowerLeg", "bear", 3 / 7, 4 / 7, { kind: "ground" }),
    ]);
  });

  test("lands the named kneeling side's knee first", async () => {
    same(
      kneelContacts(await entered(), keys, phases, clock, "right").filter(
        (contact: IAutoMovieMotionHumanContactWindow): boolean => contact.kind === "bear",
      ),
      [
        window("leftLowerLeg", "bear", 3 / 7, 4 / 7, mat),
        window("rightLowerLeg", "bear", 2 / 7, 5 / 7, { kind: "ground" }),
      ],
    );
  });
});
