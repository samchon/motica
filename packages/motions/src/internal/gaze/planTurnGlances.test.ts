import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanConversation, IAutoMovieMotionHumanLook } from "@automovie/interface";

import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { GLANCE_LISTENING } from "./GLANCE_LISTENING";
import { GLANCE_SPEAKING } from "./GLANCE_SPEAKING";
import type { IGlanceDraws } from "./IGlanceDraws";
import { glanceAway } from "./glanceAway";
import { planTurnGlances } from "./planTurnGlances";

describe("planTurnGlances", () => {
  const props = (release?: boolean): IAutoMovieMotionHumanLook.IGlances =>
    ({ subject: "a", partner: (): string => "b", eyes: 1.6, ...(release === undefined ? {} : { release }) }) as unknown as IAutoMovieMotionHumanLook.IGlances;
  const turn = (speaker: string, start: number, end: number): IAutoMovieMotionHumanConversation.ITurn =>
    ({ speaker, start, end }) as unknown as IAutoMovieMotionHumanConversation.ITurn;
  /** Every length draw at 1 - 1/e, so each glance lasts exactly its mean; records where each draw reads. */
  const draws = (side: number, direction: number = 0) => {
    const reads: string[] = [];
    const recorded: IGlanceDraws = {
      taken: 1,
      duration: (index, at) => (reads.push(`duration ${index}@${at}`), 1 - Math.exp(-1)),
      direction: (index, at) => (reads.push(`direction ${index}@${at}`), direction),
      side: (index, at) => (reads.push(`side ${index}@${at}`), side),
    };
    return { recorded, reads };
  };

  test("alternates the partner's face and a diagonal look away, each its listening mean, until the turn ends", () => {
    const { recorded, reads } = draws(0.25);
    const planned = requireMotionValue(planTurnGlances(props(), turn("b", 0, 5), recorded, 0, 0));
    assert.equal(planned.layers.length, 3);
    assert.deepEqual(planned.layers[0], { target: { kind: "person", subject: "b", region: "face" }, start: 0, with: "head" });
    assert.ok(nclose(planned.layers[1]!.start, GLANCE_LISTENING.on, 1e-12));
    assert.deepEqual(planned.layers[1]!.target, glanceAway(1.6, "diagonal", 1));
    assert.ok(nclose(planned.layers[2]!.start, GLANCE_LISTENING.on + GLANCE_LISTENING.away, 1e-12));
    // The face draws only a length; a listener's look away its side, then its length.
    assert.deepEqual(reads, ["duration 0@0", "side 1@1", "duration 1@2", "duration 2@3"]);
    assert.equal(planned.drawn, 4);
  });

  test("draws a speaker's aversion direction before its side and length, and turns right past the side's half", () => {
    const { recorded, reads } = draws(0.75);
    const planned = requireMotionValue(planTurnGlances(props(), turn("a", 0, 2), recorded, 10, 0));
    assert.ok(nclose(planned.layers[1]!.start, GLANCE_SPEAKING.on, 1e-12));
    assert.deepEqual(planned.layers[1]!.target, glanceAway(1.6, "right", -1));
    assert.deepEqual(reads.slice(1), ["direction 1@11", "side 1@12", "duration 1@13"]);
  });

  test("holds the last glance to the turn's end on release", () => {
    const planned = requireMotionValue(planTurnGlances(props(true), turn("b", 0, 1), draws(0.25).recorded, 0, 0));
    assert.deepEqual(planned.layers, [{ target: { kind: "person", subject: "b", region: "face" }, start: 0, with: "head", end: 1 }]);
  });

  test("refuses a turn that ends before it starts on turns.end", () => {
    const refusal = readMotionFinding(planTurnGlances(props(), turn("b", 2, 1), draws(0.25).recorded, 0, 0));
    assert.equal(refusal.path, "turns.end");
  });
});
