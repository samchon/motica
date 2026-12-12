import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanBallSport,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
} from "../../authoring/AutoMovieMotionHumanAuthoring";
import {
  AutoMovieMotionHumanBase,
} from "../../authoring/AutoMovieMotionHumanBase";
import {
  AutoMovieMotionHumanFrame,
} from "../../authoring/AutoMovieMotionHumanFrame";
import {
  AutoMovieMotionHumanLook,
} from "../../authoring/AutoMovieMotionHumanLook";
import {
  AutoMovieMotionHumanPhases,
} from "../../authoring/AutoMovieMotionHumanPhases";
import {
  AutoMovieMotionHumanReach,
} from "../../authoring/AutoMovieMotionHumanReach";
import {
  AutoMovieMotionHumanTrunk,
} from "../../authoring/AutoMovieMotionHumanTrunk";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { COURT_CONTEST_CUTS } from "./COURT_CONTEST_CUTS";
import type {
  ContestInstant,
} from "./prepare-high-hand-contest/ContestInstant";
import { contestPalm } from "./prepare-high-hand-contest/contestPalm";

/** Raise and settle both palms above a crouched entry stance. */
export function prepareHighHandContest(
  context: IAutoMovieMotionHumanActionContext<
    Pick<IAutoMovieMotionHumanBallSport.IParams, "at" | "manner">
  >,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { at, manner } = context.params;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<ContestInstant>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "preparation", length: 0.34, event: false },
        { name: "ready", length: 0, still: true },
        { name: "strokeStart", length: 0.55 },
        { name: "stroke", length: 0.22 },
        { name: "strokeEnd", length: 0.24, still: true },
        { name: "relax", length: 0.34 },
      ],
      manner,
    });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<ContestInstant> = clock.value;
  const base: IAutoMovieMotionHumanPreparedPart =
    AutoMovieMotionHumanBase.entered(context, { phases });
  const crouch: ReturnType<typeof AutoMovieMotionHumanTrunk.crouch> =
    AutoMovieMotionHumanTrunk.crouch(context, {
      phases,
      start: "start",
      end: "end",
      rise: phases.time("ready"),
      fall: AutoMovieMotionHumanPhases.span(phases, "relax", "end"),
      depth: AutoMovieMotionHumanFrame.distance(context, "stature", 0.05),
      pitch: 7,
    });
  if (!crouch.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases, base: { ...clock, value: base }, parts: [crouch],
    });
  const crouched: IAutoMovieMotionHumanActionContext =
    AutoMovieMotionHumanAuthoring.over(context, [base, crouch.value]);
  const watch: ReturnType<typeof AutoMovieMotionHumanLook.at> | undefined = at === undefined ? undefined : AutoMovieMotionHumanLook.at(crouched, {
    phases,
    start: "start",
    end: "end",
    target: { type: "world", transform: { position: at, rotation: AutoMovieEngineQuaternion.identity() } },
    recruit: "head",
    track: "frozen",
  });
  if (watch?.success === false) return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases, base: { ...clock, value: base }, parts: [crouch, watch],
  });
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts: [
      crouch,
      ...(["left", "right"] as const).map(
        (side: AutoMovieHumanSide): IAutoMovieMotionHumanAuthoring.IPartOutcome => {
          const arm: ReturnType<typeof AutoMovieMotionHumanReach.prepareArm> = AutoMovieMotionHumanReach.prepareArm(crouched, {
            phases,
            side,
            shape: "flat",
            recourse: [],
            stages: [
              {
                type: "goal",
                goal: contestPalm(context, side, 0.34, 0.175),
                start: "ready",
              },
              {
                type: "goal",
                goal: contestPalm(context, side, 0.73, 0.21),
                start: "stroke",
                end: "relax",
              },
            ],
            back: "end",
          });
          return arm.success ? { ...arm, value: joinHumanParts([...arm.value.base, arm.value.part]) } : arm;
        },
      ),
      ...(watch === undefined ? [] : [{ ...watch, value: { ...watch.value, events: [] } }]),
    ],
    decisive: "stroke",
    interrupts: COURT_CONTEST_CUTS,
  });
  return clock.warnings === undefined ? prepared : {
    ...prepared,
    warnings: [...clock.warnings, ...(prepared.warnings ?? [])],
  };
}
