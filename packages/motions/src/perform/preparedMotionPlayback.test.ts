import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFootStrike,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanStrike,
} from "../index";

import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

void test("a prepared foot strike leaves its occurrence unread during playback", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const watched = watchOccurrence(
    motionActionContext<IAutoMovieMotionHumanFootStrike.IParams>(body, {
      technique: "stomp",
      at: { kind: "point", frame: "world", at: { x: 0.25, y: 0.18, z: 0.45 } },
    }),
  );
  const motion: IAutoMovieMotionHumanPrepared =
    requireMotionValue(AutoMovieMotionHumanStrike.footStrike(watched.context));
  const sample: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
    AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
  const entry: IAutoMovieMotionHumanPosture = watched.context.entry.posture;
  const read = (seconds: number): IAutoMovieMotionHumanPosture =>
    sample(seconds, [], undefined, entry);
  const first: number = motion.end / 4;
  const last: number = (motion.end * 3) / 4;
  assert.equal(motion.decisive, "impact");
  watched.seal();
  assertReplay(read, first, last);

  const rebuilding = (seconds: number): IAutoMovieMotionHumanPosture => {
    const rebuilt = requireMotionValue(AutoMovieMotionHumanStrike.footStrike(watched.context));
    return AutoMovieMotionHumanEvaluator.prepareRead(body, rebuilt)(
      seconds, [], undefined, entry,
    );
  };
  const serializing = (seconds: number): IAutoMovieMotionHumanPosture => {
    JSON.stringify(watched.context);
    return read(seconds);
  };
  for (const mutant of [rebuilding, serializing])
    assert.throws(
      () => assertReplay(mutant, first, last),
      /fixed occurrence read during playback/u,
    );
});

/** Let preparation consume the occurrence and reject later rereads. */
function watchOccurrence<P extends object>(
  original: IAutoMovieMotionHumanActionContext<P>,
): {
  context: IAutoMovieMotionHumanActionContext<P>;
  props: readonly string[];
  seal: () => void;
} {
  const { params, prop, ...context }: typeof original = original;
  const props: string[] = [];
  let reads: number = 0;
  let sealed: boolean = false;
  return {
    context: {
      get params(): P {
        assert.ok(!sealed, "fixed occurrence read during playback");
        ++reads;
        return params;
      },
      ...context,
      prop(subject: string): ReturnType<typeof prop> {
        assert.ok(!sealed, "fixed occurrence read during playback");
        props.push(subject);
        return prop(subject);
      },
    },
    props,
    seal: (): void => {
      assert.ok(reads > 0, "the planned occurrence must exercise the witness");
      sealed = true;
    },
  };
}

/** Compare two distinct samples after reverse and repeated reads. */
function assertReplay(
  read: (seconds: number) => IAutoMovieMotionHumanPosture,
  firstTime: number,
  lastTime: number,
): void {
  const first: IAutoMovieMotionHumanPosture = read(firstTime);
  const last: IAutoMovieMotionHumanPosture = read(lastTime);
  assert.notDeepEqual(first, last);
  assert.deepEqual(read(firstTime), first);
  assert.deepEqual(read(lastTime), last);
}
