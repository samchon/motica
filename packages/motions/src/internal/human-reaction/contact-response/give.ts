import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanGive,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
} from "../../../authoring/AutoMovieMotionHumanAuthoring";
import {
  AutoMovieMotionHumanBase,
} from "../../../authoring/AutoMovieMotionHumanBase";
import { defineHumanCuts } from "../../action-cuts/defineHumanCuts";
import {
  AutoMovieMotionHumanFrame,
} from "../../../authoring/AutoMovieMotionHumanFrame";
import {
  AutoMovieMotionHumanPhases,
} from "../../../authoring/AutoMovieMotionHumanPhases";
import type { ContactResponseInstant } from "./ContactResponseInstant";
import { HOLD } from "./give/HOLD";
import { RETURN } from "./give/RETURN";
import { RISE } from "./give/RISE";
import { head } from "./give/head";
import { trunk } from "./give/trunk";
import { HumanMotionBound } from "../../human-refusal-diagnostics/HumanMotionBound";

/**
 * A give's act: the rise, the hold and the return.
 *
 * The head turns and rolls, or the trunk tilts and shifts, away from the
 * contact.
 *
 * @param context The authored contact, part, way and intensity.
 * @returns The act.
 * @throws When the intensity lies outside (0, 1].
 */
export function give(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGive.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const p: IAutoMovieMotionHumanGive.IParams = context.params;
  const intensity: number = HumanMotionBound.within(
    "intensity",
    p.intensity ?? 1,
    0,
    1,
    "",
    "minimum",
  );
  const phases: IAutoMovieMotionHumanPhases<ContactResponseInstant> =
    AutoMovieMotionHumanPhases.sequence(context, {
      phases: [
        { name: "strokeStart", length: { type: "range", range: RISE } },
        {
          name: "stroke",
          length: { type: "range", range: HOLD },
          still: true,
        },
        { name: "relax", length: { type: "range", range: RETURN } },
      ],
    });
  const window = {
    start: "start",
    end: "end",
    rise: phases.time("stroke"),
    fall: phases.time("end") - phases.time("relax"),
  } as const;
  const contact: IAutoMovieMotionFrameTarget | undefined =
    p.target === undefined
      ? undefined
      : AutoMovieMotionHumanFrame.of(context, { target: p.target });
  const pull: boolean = p.way === "toward";
  const parts: IAutoMovieMotionHumanAuthoring.IPartOutcome[] =
    (p.part ?? "head") === "head"
      ? head(context, phases, window, contact, pull, intensity)
      : trunk(context, phases, window, contact, pull, intensity);
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    interrupts: defineHumanCuts({
      rows: [
        { target: "any", window: "fromStroke", blend: "smooth" },
        { target: "stagger", window: "anytime", blend: "reflex" },
        { target: "knockdown", window: "anytime", blend: "reflex" },
      ],
    }),
    accepts: defineHumanCuts({
      rows: [{ target: "any", window: "anytime", blend: "reflex" }],
    }),
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    decisive: "strokeStart",
    parts,
  });
}
