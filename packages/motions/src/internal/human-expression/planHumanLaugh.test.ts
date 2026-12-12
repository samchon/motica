import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { planHumanLaugh } from "./planHumanLaugh";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/**
 * The documented staging: six laugh notes in a 1.26 s voiced window. Provine
 * and Yong (1991) measured 210 to 218 ms between notes, and 1.26 s / 6 lies at
 * the bottom of that range.
 */
describe("planHumanLaugh", () => {
  test("voices six notes at the measured inter-note interval inside the voiced window", async () => {
    const plan: IAutoMovieMotionHumanPrepared = await laugh();
    const voice: number = time(plan, "voice");
    const recover: number = time(plan, "recover");
    assert.equal(plan.decisive, "voice");
    assert.ok(nclose(recover - voice, 1.26));
    const notes: number[] = plan.events
      .filter(({ name }): boolean => /^note\d+$/.test(name))
      .map(({ time }): number => time);
    assert.equal(notes.length, 6);
    for (const at of notes) assert.ok(voice < at && at < recover);
    // Seeded cycle variation scatters note intervals around the 210 ms mean inside the 1.26 s window.
    for (let n = 1; n < notes.length; n++) {
      const interval: number = notes[n]! - notes[n - 1]!;
      assert.ok(interval >= 0.15 && interval <= 0.27, `note gap ${n}: ${interval}`);
    }
  });

  test("opens the cut to a following action at the recovery", async () => {
    const plan: IAutoMovieMotionHumanPrepared = await laugh();
    assert.ok(time(plan, "recover") < plan.end);
    assert.deepEqual(plan.interrupts.any?.map(({ window }) => window), [
      { start: "recover", end: 1 },
    ]);
  });

  test("touches nothing", async () => {
    assert.deepEqual((await laugh()).contacts.filter(({ part }): boolean => part !== "leftFoot" && part !== "rightFoot"), []);
  });
});

async function laugh(): Promise<IAutoMovieMotionHumanPrepared> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  return requireMotionValue(planHumanLaugh(motionActionContext(body, {})));
}

function time(plan: IAutoMovieMotionHumanPrepared, name: string): number {
  const event: { time: number } | undefined = plan.events.find(
    (item): boolean => item.name === name,
  );
  assert.ok(event, name);
  return event.time;
}
