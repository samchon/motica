import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { AutoMovieHumanSide, IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { AutoMovieMotionHumanSport } from "../../sport/AutoMovieMotionHumanSport";
import { admitHumanEntryHeld } from "../action-entry/requireHumanEntryHeld";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { UP } from "../reference-frames/UP";
import type { IImplementHitPlan } from "./IImplementHitPlan";

/** Time the plant, lead strike and supporting grip for a held implement. */
export function planImplementHit(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanSport.ImplementHit>,
): IAutoMovieResult<IImplementHitPlan, IAutoMovieMotionError, null> {
  const p: AutoMovieMotionHumanSport.ImplementHit = context.params;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  const { ready, swing, recovery }: AutoMovieMotionHumanSport.ImplementHit = p;
  for (const [axis, value, unit] of [
    ["ready", ready, "s"],
    ["swing", swing, "s"],
    ["recovery", recovery, "s"],
    ["velocity", AutoMovieEngineVector3.length(p.velocity), "m/s"],
  ] as const) {
    const admit: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, value, {
      kind: "range", minimum: 0, maximum: null, open: "minimum", unit,
    });
    if (!admit.success) return admit;
  }
  if (p.kind === "golfPutt" && p.velocity.y !== 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "velocity.y",
      value: p.velocity.y,
      reason: "a level putt gives the ball no upward or downward launch",
      fix: "give the level putt a horizontal velocity",
    }, context.entry.time);
  const heldAtEntry: ReturnType<typeof admitHumanEntryHeld> = admitHumanEntryHeld(context, {
    prop: p.tool,
    ...(p.hand === undefined ? {} : { side: p.hand }),
    axis: "tool",
  });
  if (!heldAtEntry.success) return heldAtEntry;
  const lead: AutoMovieHumanSide = heldAtEntry.value;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"address" | "ready" | "impact", "relax">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "address", length: ready, fixed: true },
      { name: "ready", length: swing, fixed: true },
      { name: "impact", length: recovery, fixed: true },
    ],
    names: { end: "relax" },
  });
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  let turns: IImplementHitPlan["turns"] = { success: true, value: [] };
  if (p.kind !== "golfPutt") {
    const finish: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("turn.finishAfter", p.turn.finishAfter, {
      kind: "range", minimum: 0, maximum: recovery, open: "both", unit: "s",
    });
    turns = finish.success ? { ...finish, value: [
      {
        phases,
        start: "start",
        end: "impact",
        rise: ready,
        fall: swing,
        by: { type: "yaw", degrees: p.turn.backswing },
      },
      {
        phases,
        start: "impact",
        end: "end",
        rise: finish.value,
        fall: recovery - finish.value,
        by: { type: "yaw", degrees: p.turn.finish },
      },
    ] } : finish;
  }
  const effector: { type: "held"; prop: string; site: "strike" | "face" } = {
    type: "held",
    prop: p.tool,
    site: p.kind === "baseballHit" ? "strike" : "face",
  };
  const value: IImplementHitPlan = {
    phases,
    lead,
    turns,
    reach: {
      phases,
      side: lead,
      limb: `${lead}Arm`,
      goal: { effector, target: p.target, align: "frame" },
      through: UP,
      drive: { type: "speed", speed: p.speed },
      follow: p.follow,
      ...(p.kind === "golfPutt" ? {} : { windup: p.windup }),
      start: "start",
      time: "impact",
      end: "end",
    },
    grip: {
      phases,
      side: lead === "left" ? "right" : "left",
      target: { type: "site", entity: p.tool, site: p.support.site },
      freedom: p.support.freedom,
      time: "ready",
      take: false,
    },
    ball: {
      phases,
      prop: p.ball,
      effector,
      hand: lead,
      time: "impact",
      aim: { type: "velocity", velocity: p.velocity },
      contact: "sphere",
    },
  };
  return { ...clock, value };
}
