import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHammerTurn,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
} from "@automovie/interface";

import { admitHumanEntryHeld } from "../action-entry/requireHumanEntryHeld";
import type { IHammerTurnHeldPlan } from "./IHammerTurnHeldPlan";

/** Bind the supporting hand and an optional release onto the turn clock. */
export function planHammerTurnHeld(
  context: IAutoMovieMotionHumanActionContext,
  phases: IAutoMovieMotionHumanPhases<string>,
  implement: IAutoMovieMotionHumanHammerTurn.IImplement,
  release: boolean,
): IAutoMovieResult<IHammerTurnHeldPlan, IAutoMovieMotionError, null> {
  const { prop, support, freedom }: IAutoMovieMotionHumanHammerTurn.IImplement = implement;
  const held: ReturnType<typeof admitHumanEntryHeld> = admitHumanEntryHeld(context, {
    prop,
    ...(implement.hand === undefined ? {} : { side: implement.hand }),
    axis: "implement.prop",
  });
  if (!held.success) return held;
  const lead: AutoMovieHumanSide = held.value;
  const value: IHammerTurnHeldPlan = {
    lead,
    grip: {
      phases,
      side: lead === "left" ? "right" : "left",
      target: { type: "site", entity: prop, site: support },
      freedom,
      time: "heel",
      take: false,
      ...(release ? { release: "release" } : {}),
    },
    ...(release ? {
      launch: { phases, prop, sides: [lead], time: "release", aim: { type: "inherit" } },
    } : {}),
  };
  return { ...held, value };
}
