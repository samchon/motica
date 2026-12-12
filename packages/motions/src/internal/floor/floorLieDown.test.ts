import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanLieDown,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPosture,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanFloor } from "../../floor/AutoMovieMotionHumanFloor";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("floorLieDown", () => {
  const hold: number = 0.75;
  const names: readonly string[] = ["getDown", "kneeContact", "handsDown", "prone", "settled"];
  async function prone(seconds: number = hold) {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFloor.lieDown(
      motionActionContext<IAutoMovieMotionHumanLieDown.IParams>(
        body,
        { kind: "prone", hold: seconds },
        { seed: "prone-floor-plan" },
      ),
    ));
    const cues: IAutoMovieMotionEvent[] = motion.events.filter(({ name }) => names.includes(name));
    return { body, motion, cues };
  }
  function baseTrack(motion: IAutoMovieMotionHumanPrepared): IAutoMovieMotionHumanPreparedPosture {
    const base = motion.tracks.find(
      (track): track is IAutoMovieMotionHumanPreparedPosture => track.type === "posture" && !track.over,
    );
    assert.ok(base, "the prone plan publishes a base posture track");
    return base;
  }

  test("pivots both feet on the ground to the knee cue, and the hands land before the face-down arrival", async () => {
    const { motion, cues } = await prone();
    assert.deepEqual(cues.map(({ name }) => name), names);
    const [down, knee, hands, face, settled] = cues;
    assert.ok(nclose(down!.time, 0));
    assert.ok(down!.time < knee!.time && knee!.time < hands!.time && hands!.time < face!.time);
    assert.ok(nclose(face!.time, settled!.time));
    for (const part of ["leftFoot", "rightFoot"] as const)
      assert.ok(
        motion.contacts.some(
          (contact) =>
            contact.part === part &&
            contact.kind === "pivot" &&
            contact.support.kind === "ground" &&
            nclose(contact.start, 0) &&
            nclose(contact.end * motion.end, knee!.time),
        ),
        part,
      );
  });

  test("rests the authored hold lying and admits a deliberate rise from rest", async () => {
    const { motion, cues } = await prone();
    assert.equal(motion.ends?.kind, "lying");
    assert.equal(motion.decisive, "settled");
    assert.ok(nclose(motion.end - cues[4]!.time, hold));
    const cut = motion.interrupts.getUp?.[0];
    assert.deepEqual(cut?.window, { start: "settled", end: 1 });
    assert.equal(cut?.entry, 0);
    assert.equal(cut?.kind, "inertialize");
    assert.ok(nclose(cut?.blend ?? 0, 0.3));
  });

  test("replays its descent cues with the same seed", async () => {
    const { motion } = await prone();
    const { motion: replay } = await prone();
    for (const [index, event] of motion.events.entries())
      assert.ok(
        replay.events[index]?.name === event.name && nclose(replay.events[index]!.time, event.time),
        event.name,
      );
  });

  test("holds the face-down root throughout the hold in any read order and releases it at an interior end", async () => {
    const { body, motion, cues } = await prone();
    const base: IAutoMovieMotionHumanPreparedPosture = baseTrack(motion);
    assert.ok(base.start === 0 && base.end === motion.end);
    const terminal: IAutoMovieMotionHumanPosture = base.read(base.end);
    assert.ok(terminal.pitch > 80);
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const entry: IAutoMovieMotionHumanPosture = read(base.start, []);
    const released: IAutoMovieMotionHumanPosture = AutoMovieMotionHumanEvaluator.prepareRead(body, {
      ...motion,
      end: motion.end + 0.25,
    })(base.end, [], undefined, entry);
    assert.ok(nclose(released.pitch, entry.pitch) && vclose(released.root, entry.root));
    const settled: number = cues[4]!.time;
    for (const time of [base.end, base.end - Number.EPSILON * base.end, settled, settled + hold / 2, settled]) {
      const posture: IAutoMovieMotionHumanPosture = read(time, []);
      assert.ok(
        nclose(posture.yaw, terminal.yaw) &&
          nclose(posture.pitch, terminal.pitch) &&
          nclose(posture.roll, terminal.roll) &&
          vclose(posture.root, terminal.root),
        `${time}`,
      );
    }
  });

  test("admits a zero hold at the same cue and refuses a negative one", async () => {
    const { cues } = await prone();
    const { motion: noHold } = await prone(0);
    assert.ok(nclose(noHold.end, cues[4]!.time));
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanFloor.lieDown(
        motionActionContext<IAutoMovieMotionHumanLieDown.IParams>(body, { kind: "prone", hold: -0.01 }, { seed: "prone-floor-plan" }),
      ),
    );
    assert.equal(refusal.kind, "parameter");
    assert.equal(refusal.axis, "hold");
    assert.ok(refusal.feasible?.kind === "range" && refusal.feasible.minimum === 0);
  });
});
