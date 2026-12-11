import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBaseball,
  IAutoMovieMotionHumanCrouch,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanTrunk } from "../../authoring/AutoMovieMotionHumanTrunk";
import { CROUCH_DESCENT } from "../everyday/CROUCH_DESCENT";
import { CROUCH_INCLINE } from "../everyday/CROUCH_INCLINE";
import { CROUCH_KNEE } from "../everyday/CROUCH_KNEE";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { WALK_ROOT_REFERENCE_HIP } from "../locomotion/WALK_ROOT_REFERENCE_HIP";
import type { IBaseballStance } from "./IBaseballStance";

/** Fit the entering footing and descent before preparing either hand. */
export function prepareBaseballStance(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBaseball.IParams>,
): IAutoMovieResult<IBaseballStance, IAutoMovieMotionError, Pick<IBaseballStance, "base" | "phases"> | null> {
  const params: IAutoMovieMotionHumanBaseball.IParams = context.params;
  const catcher: boolean = params.kind === "catcherCrouch";
  if (catcher && params.glove === undefined)
    return refuseHumanMotion({
      kind: "parameter", axis: "glove", value: params.glove,
      reason: "no measured study places a catcher's target, so the author must",
      fix: "give the glove palm's centre from the standing pelvis along the root frame, metres",
    }, context.entry.time);
  const throwing: AutoMovieHumanSide = AutoMovieMotionHumanDominance.hand(context, undefined);
  const gloved: AutoMovieHumanSide = throwing === "right" ? "left" : "right";
  const depth: IAutoMovieMotionHumanCrouch.Depth = catcher ? "full" : "partial";
  const down: IAutoMovieMotionHumanPhases.Length = {
    type: "scaled", duration: CROUCH_DESCENT[depth], by: "hipHeight", reference: WALK_ROOT_REFERENCE_HIP,
  };
  const hold: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", params.hold, {
    kind: "range", minimum: 0, maximum: null, unit: "s",
  });
  if (!hold.success) return hold;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"set" | "ready" | "relax">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      ...(params.manner === undefined ? {} : { manner: params.manner }),
      phases: [
        { name: "set", length: down },
        { name: "ready", length: hold.value, still: true },
        { name: "relax", length: down },
      ],
    });
  if (!clock.success) return clock;
  const phases: IBaseballStance["phases"] = clock.value;
  const standing: ReturnType<typeof AutoMovieMotionHumanBase.stand> =
    AutoMovieMotionHumanBase.stand(context, { phases });
  if (!standing.success) return clock.warnings === undefined ? standing : {
    ...standing, warnings: [...clock.warnings, ...(standing.warnings ?? [])],
  };
  const base: IAutoMovieMotionHumanPreparedPart = standing.value;
  const loweredTrunk: ReturnType<typeof AutoMovieMotionHumanTrunk.crouch> =
    AutoMovieMotionHumanTrunk.crouch(context, {
      phases,
      start: "set",
      end: "end",
      rise: AutoMovieMotionHumanPhases.span(phases, "set", "ready"),
      fall: AutoMovieMotionHumanPhases.span(phases, "relax", "end"),
      depth: {
        type: "knee",
        degrees: CROUCH_KNEE[depth],
        heels: catcher ? "up" : "flat",
      },
      pitch: CROUCH_INCLINE[depth],
    });
  const warnings: IAutoMovieMotionError[] = [
    ...(clock.warnings ?? []), ...(standing.warnings ?? []), ...(loweredTrunk.warnings ?? []),
  ];
  const notices: Pick<typeof clock, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (!loweredTrunk.success) return { ...loweredTrunk, value: { phases, base }, ...notices };
  const crouched: IAutoMovieMotionHumanPreparedPart = loweredTrunk.value;
  const lowered: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(context, [base, crouched]);
  return { success: true, value: { phases, base, crouched, lowered, decisive: "ready", catcher, throwing, gloved }, ...notices };
}
