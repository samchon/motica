import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineRandom } from "@automovie/engine";
import type { IAutoMovieMotionHumanConversation, IAutoMovieMotionHumanGaze } from "@automovie/interface";

import { planGlances } from "./planGlances";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

type Turn = IAutoMovieMotionHumanConversation.ITurn;
const random = AutoMovieEngineRandom.createRandom(AutoMovieEngineRandom.deriveSeed("plan-glances"));
const props = (turns: readonly Turn[]) => ({ subject: "a", turns, partner: (): string => "b", random, eyes: 1.6 });
const opening: Turn = { speaker: "a", start: 0, end: 2 };
const reply: Turn = { speaker: "b", start: 2.5, end: 6, anchor: "reply" };

test("plans an anchored turn the same whatever turns precede it", (): void => {
  const alone: IAutoMovieMotionHumanGaze.ILayer[] = requireMotionValue(planGlances(props([reply]), "independent"));
  const after: IAutoMovieMotionHumanGaze.ILayer[] = requireMotionValue(planGlances(props([opening, reply]), "independent")).filter(
    (layer: IAutoMovieMotionHumanGaze.ILayer): boolean => layer.start >= reply.start,
  );
  assert.deepEqual(after, alone);
});

test("keeps each turn's glances within it, in order", (): void => {
  const layers: IAutoMovieMotionHumanGaze.ILayer[] = requireMotionValue(planGlances(props([opening, reply]), "independent"));
  assert.ok(layers.length >= 2);
  for (const [i, layer] of layers.entries()) {
    if (i > 0) assert.ok(layer.start >= layers[i - 1]!.start);
    assert.ok(layer.end === undefined || layer.end > layer.start);
  }
});

test("refuses a reused anchor before planning", (): void => {
  const result: ReturnType<typeof planGlances> = planGlances(props([{ ...opening, anchor: "reply" }, reply]), "independent");
  assert.equal(readMotionFinding(result).path, "turns.anchor");
  assert.equal(result.value, null);
});

test("retains the admitted glances when a later turn has an invalid clock span", (): void => {
  const result: ReturnType<typeof planGlances> = planGlances(props([opening, { ...reply, end: reply.start }]), "independent");
  assert.equal(readMotionFinding(result).path, "turns.end");
  assert.deepEqual(result.value, requireMotionValue(planGlances(props([opening]), "independent")));
});
