import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanAuthoring, IAutoMovieMotionHumanPreparedPart, IAutoMovieResult } from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { AutoMovieMotionHumanTrunk } from "../../authoring/AutoMovieMotionHumanTrunk";
import type { AutoMovieMotionHumanSport } from "../../sport/AutoMovieMotionHumanSport";
import type { IImplementHitPlan } from "./IImplementHitPlan";
import { planImplementHit } from "./planImplementHit";

/** Drive a held face through checked ball contact with both sporting grips. */
export function prepareImplementHit(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanSport.ImplementHit>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const p: AutoMovieMotionHumanSport.ImplementHit = context.params;
  const planned: ReturnType<typeof planImplementHit> = planImplementHit(context);
  if (!planned.success) return planned;
  const plan: IImplementHitPlan = planned.value;
  const { phases, turns }: IImplementHitPlan = plan;
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = fit();
  return planned.warnings === undefined ? prepared : {
    ...prepared,
    warnings: [...planned.warnings, ...(prepared.warnings ?? [])],
  };

  function fit(): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
    const base: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(context, { phases });
    const parts: IAutoMovieResult.ISuccess<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError>[] = [];
    const footing: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(context, [base]);
    function decline(part: IAutoMovieMotionHumanAuthoring.IPartOutcome): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
      return AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [...parts, part], family: p.kind });
    }
    if (p.lean !== undefined) {
      const lean: ReturnType<typeof AutoMovieMotionHumanTrunk.lean> = AutoMovieMotionHumanTrunk.lean(footing, {
        phases,
        start: "start",
        end: "end",
        rise: p.ready,
        fall: p.recovery,
        toward: { type: "heading", azimuth: 0 },
        angle: p.lean,
        share: "hips",
      });
      if (!lean.success) return decline(lean);
      parts.push(lean);
    }
    if (!turns.success) return decline(turns);
    if (turns.value.length > 0) {
      const turned: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(footing, parts.map(
        (part: (typeof parts)[number]): IAutoMovieMotionHumanPreparedPart => part.value,
      ));
      for (const turn of turns.value) {
        const fittedTurn: ReturnType<typeof AutoMovieMotionHumanTrunk.turn> = AutoMovieMotionHumanTrunk.turn(turned, turn);
        if (!fittedTurn.success) return decline(fittedTurn);
        parts.push(fittedTurn);
      }
    }
    const poised: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(footing, parts.map(
      (part: (typeof parts)[number]): IAutoMovieMotionHumanPreparedPart => part.value,
    ));
    const strike: ReturnType<typeof AutoMovieMotionHumanReach.strike> =
      AutoMovieMotionHumanReach.strike(poised, plan.reach);
    if (!strike.success) return decline(strike);
    const carrying: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(poised, [strike.value]);
    const second: ReturnType<typeof AutoMovieMotionHumanGrip.on> = AutoMovieMotionHumanGrip.on(carrying, plan.grip);
    if (!second.success) return decline(second);
    const held: ReturnType<typeof AutoMovieMotionHumanCustody.prepareCarry> = AutoMovieMotionHumanCustody.prepareCarry(context, {
      phases,
      prop: p.tool,
      sides: [plan.lead],
      start: "start",
      end: "end",
    });
    if (!held.success) return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases, base, parts: [...parts, strike, second, held], family: p.kind,
    });
    const ball: ReturnType<typeof AutoMovieMotionHumanCustody.strike> = AutoMovieMotionHumanCustody.strike(
      AutoMovieMotionHumanAuthoring.over(carrying, [second.value]),
      plan.ball,
    );
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [...parts, strike, second, held, ball],
      family: p.kind,
      decisive: plan.ball.time,
      interrupts: defineHumanCuts({
        rows: [{ target: "stand", window: "fromRelax", blend: "deliberate" }],
      }),
    });
  }
}
