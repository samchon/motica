import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLeadAnimal,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { createHumanRangeRefusal } from "../human-refusal-diagnostics/createHumanRangeRefusal";
import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Hold the live lead site through a walk without transferring animal custody. */
export function prepareHumanAnimalLead(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLeadAnimal>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { hand, on, point, duration, transition }: IAutoMovieMotionHumanLeadAnimal =
    context.params;
  const errors: IAutoMovieMotionError[] = [];
  function finding(props: IHumanMotionAbortProps): IAutoMovieMotionError {
    return toHumanMotionError(props, context.offset);
  }
  if (!(duration > 0))
    errors.push(createHumanRangeRefusal("duration", duration, {
      kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
    }, finding));
  if (!(transition > 0) || (duration > 0 && transition >= duration / 2))
    errors.push(createHumanRangeRefusal("transition", transition, {
      kind: "range", minimum: 0, maximum: duration > 0 ? duration / 2 : null,
      unit: "s", open: duration > 0 ? "both" : "minimum",
    }, finding));
  if (context.entry.holds[hand] !== undefined)
    errors.push(finding({
      kind: "affordance",
      axis: "hand",
      value: hand,
      reason: "the lead hold needs a free hand at entry",
      fix: "choose an unoccupied hand for the lead",
    }));
  const animal: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, on);
  const site: string = point ?? "lead";
  if (!animal.success) errors.push(...animal.errors);
  else if (animal.value.prop.motion === undefined || !animal.value.prop.affordances?.some(
    ({ id, kind }: IAutoMovieAffordance): boolean => id === site && (kind === "rein" || kind === "handle"),
  ))
    errors.push(finding({
      kind: "affordance",
      axis: "on",
      value: `${on}.${site}`,
      reason: "the animal needs an independently placed moving lead handle",
      fix: "place the animal's plan and name its fitted lead handle",
    }));
  if (errors.length !== 0)
    return withContactWarnings({ success: false, value: null, errors }, animal);
  type Stage = "approach" | "hold" | "letGo";
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<Stage>> =
    AutoMovieMotionHumanPhases.sequenceResult<Stage>(context, {
      phases: [
        { name: "approach", length: transition, fixed: true, event: false },
        { name: "hold", length: duration - 2 * transition, fixed: true, event: false },
        { name: "letGo", length: transition, fixed: true, event: false },
      ],
    });
  if (!clock.success) return withContactWarnings(clock, animal);
  const phases: IAutoMovieMotionHumanPhases<Stage | "start" | "end"> = clock.value;
  const base: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(
    context, { phases },
  );
  const grip: ReturnType<typeof AutoMovieMotionHumanGrip.on<Stage | "start" | "end">> = AutoMovieMotionHumanGrip.on(
    AutoMovieMotionHumanAuthoring.over(context, [base]),
    {
      phases,
      beneath: base,
      target: { type: "site", entity: on, site },
      side: hand,
      time: "hold",
      release: "letGo",
      back: "end",
      take: false,
      recourse: [],
    },
  );
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts: [grip],
    decisive: "grip",
    overlay: true,
  }), animal, clock);
}
