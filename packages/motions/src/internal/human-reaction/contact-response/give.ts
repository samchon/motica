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
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";

/**
 * A give's act: the rise, the hold and the return.
 *
 * The head turns and rolls, or the trunk tilts and shifts, away from the
 * contact.
 *
 * @param context The authored contact, part, way and intensity.
 * @returns The act or the findings on its intensity, timing and contact.
 */
export function give(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGive.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const p: IAutoMovieMotionHumanGive.IParams = context.params;
  const strength: ReturnType<typeof admitHumanNumericRange> =
    admitHumanNumericRange("intensity", p.intensity ?? 1, {
      kind: "range", minimum: 0, maximum: 1, open: "minimum", unit: "",
    });
  if (!strength.success) return strength;
  const intensity: number = strength.value;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<ContactResponseInstant>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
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
  if (!clock.success) return withContactWarnings(clock, strength);
  const phases: IAutoMovieMotionHumanPhases<ContactResponseInstant> = clock.value;
  const window: Parameters<typeof head>[2] = {
    start: "start",
    end: "end",
    rise: phases.time("stroke"),
    fall: phases.time("end") - phases.time("relax"),
  };
  const target: ReturnType<typeof AutoMovieMotionHumanFrame.of> | undefined =
    p.target === undefined ? undefined : AutoMovieMotionHumanFrame.of(context, { target: p.target });
  if (target?.success === false) return withContactWarnings(target, strength, clock);
  const contact: IAutoMovieMotionFrameTarget | undefined = target?.value;
  const pull: boolean = p.way === "toward";
  const response: ReturnType<typeof head> | undefined =
    (p.part ?? "head") === "head"
      ? head(context, phases, window, contact, pull, intensity)
      : undefined;
  if (response?.success === false) return withContactWarnings(response, strength, clock, target);
  const parts: IAutoMovieMotionHumanAuthoring.IPartOutcome[] = response?.value ?? trunk(context, phases, window, contact, pull, intensity);
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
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
  }), strength, clock, target, response);
}
