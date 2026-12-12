import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineBoneIndex, AutoMovieEngineComposition, AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanPlaying, IAutoMovieMotionHumanPreparedPart, IAutoMovieQuaternion } from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanTrunk } from "../../authoring/AutoMovieMotionHumanTrunk";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanPerformance } from "../../perform/AutoMovieMotionHumanPerformance";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { HUMAN_PLACEMENT_BASIS } from "./humanPlacementBasis";
import type { IHumanPlacementBasisContext } from "./humanPlacementBasis";

test("simultaneous fits see the other carrier through their shared window in either declaration order", async () => {
  const body = await humanFixtureBody("m-average");
  const interval = 0.6;
  const samples = [0.15, 0.3, 0.45];
  const head = AutoMovieEngineBoneIndex.head;
  for (const names of [["a", "b"], ["b", "a"]] as const) {
    const observations: Map<string, IAutoMovieQuaternion[]> = new Map();
    function chain(subject: string, other: string, degrees: number): AutoMovieMotionHumanChain {
      const stand: IAutoMovieMotionHumanPlaying = {
        name: "stand",
        params: {},
        template(context) {
          const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, { phases: [
            { name: "hold", length: interval, fixed: true },
          ] }));
          const base = AutoMovieMotionHumanBase.entered(context, { phases });
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [] }));
        },
      };
      return AutoMovieMotionHumanChain.subject(subject).play(stand).play({
        name: "stand",
        params: {},
        template(context: IAutoMovieMotionHumanActionContext & IHumanPlacementBasisContext) {
          const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "turn"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, { phases: [
            { name: "turn", length: interval, fixed: true },
          ] }));
          const base = AutoMovieMotionHumanBase.entered(context, { phases });
          const turn: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanTrunk.turn(context, {
            phases, by: { type: "yaw", degrees }, start: "start", end: "end", rise: interval / 2, fall: interval / 2,
          }));
          const reader = context.performer(other).prepareBones(["head"]);
          reader(context.offset);
          const carrier = AutoMovieMotionHumanAuthoring.over(context, [base, turn]);
          return context[HUMAN_PLACEMENT_BASIS]!(carrier, phases.end, () => {
            observations.set(other, samples.map((time) => reader(context.offset + time)[head]!.worldRotation));
            return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [turn] }));
          });
        },
      });
    }
    const performance = AutoMovieMotionHumanPerformance.prepare({
      seed: "simultaneous staged carriers",
      performers: [
        { subject: "a", body, at: { x: -1, y: 0, z: 0 }, yaw: 0, proficiency: { type: "level", level: "trained" } },
        { subject: "b", body, at: { x: 1, y: 0, z: 0 }, yaw: 180, proficiency: { type: "level", level: "trained" } },
      ],
      composition: AutoMovieEngineComposition.parallel(...names.map((subject, index) =>
        chain(subject, names[1 - index]!, subject === "a" ? 24 : -20).node,
      )),
    });
    assert.ok(performance.success);
    for (const subject of names) {
      const observed = observations.get(subject)!;
      const actual = performance.value.bones(subject);
      for (const [index, time] of samples.entries())
        assert.ok(AutoMovieEngineQuaternion.angle(observed[index]!, actual(interval + time)[head]!.worldRotation) < 1e-6);
      assert.ok(AutoMovieEngineQuaternion.angle(observed[0]!, observed[1]!) > 0.01);
    }
  }
});
