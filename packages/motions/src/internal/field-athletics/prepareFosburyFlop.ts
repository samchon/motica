import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanCrossing } from "../../authoring/AutoMovieMotionHumanCrossing";
import { AutoMovieMotionHumanFlight } from "../../authoring/AutoMovieMotionHumanFlight";
import type { AutoMovieMotionHumanSport } from "../../sport/AutoMovieMotionHumanSport";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { ISportFlight } from "./ISportFlight";
import { prepareSportFlight } from "./prepareSportFlight";

/** Place a one-foot launch, back-first turning flight and mat reception. */
export function prepareFosburyFlop(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanSport.IFosburyFlop>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const p: AutoMovieMotionHumanSport.IFosburyFlop = context.params;
  const pushTime: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("push", p.push, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!pushTime.success) return pushTime;
  const absorption: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("absorb", p.absorb, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!absorption.success) return absorption;
  return prepareSportFlight(context, {
    family: "fosburyFlop",
    push: pushTime.value,
    settle: absorption.value,
    feet: p.takeoffFoot,
    turn: {
      // A half yaw reverses the pitch axis in the rotation owner's order.
      somersaults: p.twists === 0 ? -0.25 : 0.25,
      twists: p.twists,
      shape: "arch",
      velocity: p.velocity,
      land: p.to ?? p.mat,
      landing: "body",
      ...(p.to === undefined ? { landingPlacement: "height" } : {}),
    },
    receive(
      flying: IAutoMovieMotionHumanActionContext,
      phases: Parameters<ISportFlight["receive"]>[1],
    ): ReturnType<ISportFlight["receive"]> {
      const reception: ReturnType<typeof AutoMovieMotionHumanFlight.landOnMat> =
        AutoMovieMotionHumanFlight.landOnMat(flying, {
          phases, start: "flight", through: "touchdown", end: "end",
          mat: p.mat, land: "back", frequency: p.frequency, travel: p.travel,
        });
      if (!reception.success) return reception;
      const clearance: ReturnType<typeof AutoMovieMotionHumanCrossing.clear> =
        AutoMovieMotionHumanCrossing.clear(flying, {
          obstacles: [p.bar], end: phases.time("touchdown"),
        });
      return withContactWarnings(clearance.success
        ? { ...clearance, value: reception.value }
        : clearance, reception);
    },
  });
}
