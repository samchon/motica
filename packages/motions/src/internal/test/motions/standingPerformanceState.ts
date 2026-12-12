import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { requireMotionValue } from "./requireMotionValue";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPlaying,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanPhases,
} from "../../../index";

import { HumanPerformanceState } from "../../performance-state/HumanPerformanceState";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { humanFixtureBody } from "./humanFixtureBody";

/**
 * A performance record for readers of people, segments or intents.
 * It places the stored average man at the origin facing +Z for two one-second
 * stands, with the supplied props available to the placed action context.
 *
 * @param props The props, empty by default.
 * @returns A fresh state and the first stand's context.
 */
export async function standingPerformanceState(
  props: IAutoMovieMotionHumanProp[] = [],
  options: { sway?: 0 } = {},
): Promise<standingPerformanceState.IResult> {
  const performer: IAutoMovieMotionHumanPerformer = {
    subject: "actor",
    body: await humanFixtureBody("m-average"),
    at: { x: 0, y: 0, z: 0 },
    yaw: 0,
    proficiency: { type: "level", level: "trained" },
  };
  const stand: IAutoMovieMotionHumanPlaying = {
    name: "stand",
    params: options,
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
  const state: IHumanPerformanceState = new HumanPerformanceState({
    seed: "standing-performance-state",
    performers: [performer],
    props,
    composition: AutoMovieMotionHumanChain.subject(performer.subject)
      .play(stand)
      .play(stand).node,
  });
  return { state, context: state.people[0]!.segments[0]!.context };
}

/** Companion types of {@link standingPerformanceState}. */
export namespace standingPerformanceState {
  /** The placed state and the first stand's context. */
  export interface IResult {
    /** The context of the first stand. */
    context: IAutoMovieMotionHumanActionContext;

    /** The placed two-second performance state. */
    state: IHumanPerformanceState;
  }
}
