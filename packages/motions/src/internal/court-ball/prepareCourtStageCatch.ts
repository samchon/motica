import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
} from "../../authoring/AutoMovieMotionHumanAuthoring";
import {
  AutoMovieMotionHumanIntercept,
} from "../../authoring/AutoMovieMotionHumanIntercept";
import type {
  AutoMovieMotionHumanCourt,
} from "../../sport/AutoMovieMotionHumanCourt";
import { CATCH_ACCEPTS } from "./prepare-court-stage-catch/CATCH_ACCEPTS";
import { CATCH_INTERRUPTS } from "./prepare-court-stage-catch/CATCH_INTERRUPTS";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import {
  PAIRED_CATCH_INTERRUPTS,
} from "./prepare-court-stage-catch/PAIRED_CATCH_INTERRUPTS";

/** Prepare the launch reception with the requested hand or both palms. */
export function prepareCourtStageCatch(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanCourt.IStageCatch>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const params: AutoMovieMotionHumanCourt.IStageCatch = context.params;
  const paired: boolean = params.hands !== undefined;
  const received: ReturnType<typeof AutoMovieMotionHumanIntercept.preparePaired> | ReturnType<typeof AutoMovieMotionHumanIntercept.prepareSingle> = params.hands !== undefined
    ? AutoMovieMotionHumanIntercept.preparePaired(context, params)
    : AutoMovieMotionHumanIntercept.prepareSingle(context, {
        ...params,
        anticipation: 0.1,
        recovery: 1.15,
      });
  if (received.value === null) return noHumanMotionValue(received);
  const { phases, base }: typeof received.value = received.value;
  const part: IAutoMovieMotionHumanAuthoring.IPartOutcome = received.success
    ? received.value.part
    : { success: false, value: "part" in received.value ? received.value.part : null, errors: received.errors };
  const composed: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts: [part],
    family: "catchObject",
    ...(received.success ? {
      decisive: "contact",
      interrupts: paired ? PAIRED_CATCH_INTERRUPTS : CATCH_INTERRUPTS,
      accepts: CATCH_ACCEPTS,
    } : {}),
    ...(context.carrier === undefined ? {} : { overlay: true }),
  });
  return withContactWarnings(composed, received);
}
