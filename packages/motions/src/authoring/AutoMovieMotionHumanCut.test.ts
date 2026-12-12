import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanVerdicts,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanCut,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanVerdicts,
} from "../index";
import { captureRefusal } from "../internal/test/motions/captureRefusal";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { isHumanMotionAbort, type HumanMotionAbort } from "../internal/human-refusal-diagnostics/humanMotionAbort";
import { requireHumanValidation } from "../internal/human-refusal-diagnostics/requireHumanValidation";

/**
 * A phase cut joins unequal authored cycles on the same supporting stance.
 *
 * Scenarios:
 * 1. The source's second numbered marker at 0.75 s meets the target's first
 *    at its local 0.25 s. The target's earlier prefix-only event is not played.
 * 2. The displayed stance foot holds across the cut and the take has no
 *    skating or slipping near that boundary.
 * 3. A prefix-only source event, a source marker outside the declared window,
 *    and a target that omits the marker produce typed refusals.
 */
describe("cut phase", () => {
  interface IWindow {
    start: number;
    end: number;
  }

  /* Two synthetic clocks with a previously matched, fixed supporting frame. */
  function performance(
    body: IAutoMovieMotionHumanBody,
    event: string,
    window?: IWindow,
    targetMarker: string = "leftHeelStrike1",
  ): AutoMovieMotionHumanPerformance {
    function source(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
      const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "opening" | "leftHeelStrike1" | "leftHeelStrikeLead" | "leftHeelStrike2"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "opening", length: 0.25, fixed: true },
          { name: "leftHeelStrike1", length: 0.25, fixed: true },
          { name: "leftHeelStrikeLead", length: 0.25, fixed: true },
          { name: "leftHeelStrike2", length: 0.5, fixed: true },
        ],
      }));
      return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [],
        interrupts: requireMotionValue(AutoMovieMotionHumanCut.table({
          rows: [
            requireMotionValue(AutoMovieMotionHumanCut.phase({
              target: "nextCycle",
              marker: "leftHeelStrike",
              blend: 0,
              ...(window === undefined ? {} : { window }),
            })),
          ],
        })),
      }));
    }

    function target(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
      const phases: IAutoMovieMotionHumanPhases<string> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "opening", length: 0.125, fixed: true },
          { name: "leftHeelStrikeLead", length: 0.125, fixed: true },
          { name: targetMarker, length: 0.25, fixed: true },
          {
            name: targetMarker === "leftHeelStrike1"
              ? "leftHeelStrike2"
              : "rightHeelStrike2",
            length: 0.125,
            fixed: true,
          },
        ],
      }));
      return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [],
      }));
    }

    return new AutoMovieMotionHumanPerformance({
      seed: "phase cut",
      performers: [{
        subject: "actor",
        body,
        at: { x: 0, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      }],
      composition: AutoMovieMotionHumanChain.subject("actor")
        .play({ name: "firstCycle", anchor: "source", params: {}, template: source })
        .until({ type: "event", event })
        .play({ name: "nextCycle", anchor: "target", params: {}, template: target })
        .node,
    });
  }

  test("A phase cut joins unequal authored cycles on the same supporting stance", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const take: AutoMovieMotionHumanPerformance = performance(
      body,
      "leftHeelStrike2",
    );
    const [from, to]: readonly IAutoMovieMotionHumanSegment[] = take.segments(
      "actor",
    );
    const cut: number = 0.75;
    assert.ok(nclose(from!.end, cut, 1e-12) &&
        nclose(to!.entryTime, cut, 1e-12) &&
        nclose(to!.offset, 0.5, 1e-12) &&
        nclose(requireHumanValidation(take.time({ of: "source", event: "leftHeelStrike2" })), cut, 1e-12) &&
        nclose(requireHumanValidation(take.time({ of: "target", event: "leftHeelStrike1" })), cut, 1e-12), "both named occurrences meet at the cut, with the target entered at local 0.25 s");
    const beforeEntry: HumanMotionAbort | null = captureRefusal(
      isHumanMotionAbort,
      () => requireHumanValidation(take.time({ of: "target", event: "leftHeelStrikeLead" })),
    );
    assert.ok(beforeEntry !== null, "target events before the matching marker are skipped");

    const bones: ReturnType<typeof take.bones> = take.bones("actor");
    function foot(time: number): IAutoMovieVector3 {
      return bones(time)[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition;
    }
    const margin: number = 0.1;
    const anchored: IAutoMovieVector3 = foot(cut - margin);
    assert.ok(vclose(foot(cut), anchored, 0.005) && vclose(foot(cut + margin), anchored, 0.005), "the planted foot holds to 5 mm across the cut");
    const report: IAutoMovieMotionHumanVerdicts.IReport = AutoMovieMotionHumanVerdicts.read(
      take,
      24,
      { start: cut - margin, end: cut + margin },
    );
    assert.ok(report.findings.every(({ check }) => check !== "skate" && check !== "slip"), "the take's cut window has no skate or slip");

    const [prefix] = performance(body, "leftHeelStrikeLead").errors;
    const [outside] = performance(body, "leftHeelStrike2", { start: 0, end: 0.5 }).errors;
    const [missing] = performance(body, "leftHeelStrike2", undefined, "rightHeelStrike1").errors;
    assert.ok(prefix?.kind === "cut" && prefix.axis === "cut" &&
        outside?.kind === "cut" && outside.axis === "cut", "source admission distinguishes the real marker from a prefix and checks its window");
    assert.ok(missing?.kind === "cut" && missing.axis === "event" &&
        missing.value === "leftHeelStrike", "the target reports a missing matching marker");
  });
});
