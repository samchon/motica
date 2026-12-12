import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPlaying,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanPhases,
} from "../../index";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { AutoMovieMotionHumanPerformance } from "../../perform/AutoMovieMotionHumanPerformance";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { bakeHumanPlayback } from "./bakeHumanPlayback";
import { prepareHumanPlaybackState } from "./prepareHumanPlaybackState";

// The baked copy shares the placed performance, the immutable model, and adds
// only its window, the per-step data, as MuJoCo shares one `mjModel` between
// the `mjData` states that step it (mujoco/include/mujoco/mjmodel.h, mjdata.h).

test("bakes a window without resolving the performance again", async () => {
  const reads = { entities: 0, composition: 0 };
  const input: IAutoMovieMotionHumanPerformance.IInput = counted(
    await standing(),
    reads,
  );
  const state: IHumanPerformanceState = prepareHumanPlaybackState(input);
  // Resolution reads the entities once and places the composition once.
  assert.deepEqual(reads, { entities: 1, composition: 1 });
  const source: AutoMovieMotionHumanPerformance =
    new AutoMovieMotionHumanPerformance(input, [], state);
  let shared: IHumanPerformanceState | undefined;
  const baked = await bakeHumanPlayback(
    source,
    state,
    input,
    [],
    { start: 0, end: 0.25, subjects: ["actor"] },
    { kind: "kinematic" },
    class extends AutoMovieMotionHumanPerformance {
      public constructor(
        given: IAutoMovieMotionHumanPerformance.IInput,
        windows: ConstructorParameters<typeof AutoMovieMotionHumanPerformance>[1],
        resolved: IHumanPerformanceState,
      ) {
        super(given, windows, resolved);
        shared = resolved;
      }
    },
  );
  assert(baked.success);
  const copy = baked.value;
  assert.equal(shared, state);
  assert.equal(copy.schedule, source.schedule);
  assert.equal(copy.simulations().length, 1);
  // A copy that resolved its input again would read both a second time.
  assert.deepEqual(reads, { entities: 1, composition: 1 });
});

async function standing(): Promise<IAutoMovieMotionHumanPerformance.IInput> {
  const stand: IAutoMovieMotionHumanPlaying = {
    name: "stand",
    params: {},
    template(context: IAutoMovieMotionHumanActionContext) {
      const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "held"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "held", length: 1, fixed: true, event: false }],
      }));
      return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [],
      }));
    },
  };
  return {
    seed: "bake-human-playback",
    performers: [
      {
        subject: "actor",
        body: await humanFixtureBody("m-average"),
        at: { x: 0, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      },
    ],
    composition: AutoMovieMotionHumanChain.subject("actor").play(stand).node,
  };
}

function counted(
  input: IAutoMovieMotionHumanPerformance.IInput,
  reads: Record<"entities" | "composition", number>,
): IAutoMovieMotionHumanPerformance.IInput {
  return new Proxy(input, {
    get(
      target: IAutoMovieMotionHumanPerformance.IInput,
      property: string | symbol,
      receiver: unknown,
    ): unknown {
      if (property === "entities" || property === "composition") ++reads[property];
      return Reflect.get(target, property, receiver);
    },
  });
}
