import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanFloor } from "../../floor/AutoMovieMotionHumanFloor";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("floorCrawlDown", () => {
  const params: AutoMovieMotionHumanFloor.ICrawlDown = { toPalms: 0.5, settle: 0.75, hold: 0.25 };
  async function prepared() {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, params, { seed: "floor-crawl-down", tempo: 1.25 });
    return { body, context, motion: requireMotionValue(AutoMovieMotionHumanFloor.crawlDown(context)) };
  }

  test("plants both palms 0.5 s in, after the shins bear, and opens the crawl cut at 1.25 s", async () => {
    const { motion } = await prepared();
    assert.equal(motion.ends?.kind, "crouched");
    assert.equal(motion.decisive, "down");
    assert.ok(nclose(motion.end, 1.5));
    for (const [name, time] of [["palms", 0.5], ["down", 1.25]] as const)
      assert.ok(nclose(motion.events.find((event) => event.name === name)?.time ?? -1, time), name);
    assert.deepEqual(motion.interrupts.crawl?.[0]?.window, { start: "down", end: 1 });
    for (const side of ["left", "right"] as const) {
      const palm: IAutoMovieMotionHumanPreparedContact | undefined = motion.contacts.find(
        ({ part }) => part === `${side}Hand`,
      );
      const shin: IAutoMovieMotionHumanPreparedContact | undefined = motion.contacts.find(
        ({ part }) => part === `${side}LowerLeg`,
      );
      assert.ok(
        palm?.kind === "plant" && palm.support.kind === "ground" && nclose(palm.start * motion.end, 0.5) && palm.end === 1,
        `${side} palm`,
      );
      assert.ok(
        shin?.kind === "bear" && shin.support.kind === "ground" && 0 < shin.start && shin.start < palm.start && shin.end === 1,
        `${side} shin`,
      );
    }
  });

  test("keeps the hips low through the hold, read in any order", async () => {
    const { body, context, motion } = await prepared();
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = motionActionContext.prepareDisplay(body);
    const hips = (t: number): IAutoMovieVector3 =>
      display(read(t, [], undefined, context.entry.posture)).bones[AutoMovieEngineBoneIndex.hips]!.worldPosition;
    const atEntry: IAutoMovieVector3 = hips(0);
    const down: IAutoMovieVector3 = hips(1.25);
    assert.ok(atEntry.y - down.y > body.measure.shank / 2);
    assert.ok(vclose(hips(1.375), down));
    assert.ok(vclose(hips(0), atEntry));
    assert.ok(vclose(hips(1.25), down));
  });

  test("ends a zero hold at the same cue and refuses zero time on either side of the palms or a crouched entry", async () => {
    const { context } = await prepared();
    assert.ok(nclose(requireMotionValue(AutoMovieMotionHumanFloor.crawlDown({ ...context, params: { ...params, hold: 0 } })).end, 1.25));
    for (const request of [{ ...params, toPalms: 0 }, { ...params, settle: 0 }]) {
      const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
        AutoMovieMotionHumanFloor.crawlDown({ ...context, params: request }),
      );
      assert.equal(refusal.kind, "parameter");
      assert.equal(refusal.axis, "palms");
    }
    const low: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanFloor.crawlDown({ ...context, entry: { ...context.entry, base: { kind: "crouched" } } }),
    );
    assert.equal(low.kind, "base");
    assert.equal(low.axis, "base");
  });
});

