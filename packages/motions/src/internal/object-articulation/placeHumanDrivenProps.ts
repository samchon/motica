import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  findHumanProp,
} from "../action-placement";
import { refuseHumanMissing } from "../human-performance-reading/refuseHumanMissing";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { clearHumanDrivenProps } from "./clearHumanDrivenProps";
import type { Action } from "./place-human-driven-props/Action";
import type { IPropWrites } from "./place-human-driven-props/IPropWrites";
import type { State } from "./place-human-driven-props/State";
import { prepareSpan } from "./place-human-driven-props/prepareSpan";
import { refuse } from "./place-human-driven-props/refuse";

/** Bind an action's prop tracks before preparing the body's live inputs. */
export function placeHumanDrivenProps(
  self: Pick<IHumanPerformanceState, "props" | "index">,
  action: Action,
  previous?: readonly IAutoMovieMotionHumanPreparedTrack[],
): IAutoMovieResult<null, IAutoMovieMotionError, null> {
  const writes: IPropWrites[] = [];
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  for (const track of action.motion.tracks) {
    if (track.type !== "prop") continue;
    const start: number = Math.max(action.entryTime, action.offset + track.start);
    const state: State | undefined = findHumanProp(self, track.prop);
    if (state === undefined) {
      errors.push(toHumanMotionError(refuseHumanMissing(
        "prop",
        track.prop,
        self.props.map(({ prop }: State): string => prop.subject),
        `props.${track.prop}.track`,
      ), start));
      continue;
    }
    if (
      state.prop.fixed ||
      state.prop.soft !== undefined ||
      state.prop.motion !== undefined
    ) {
      errors.push(...refuse(
        track,
        start,
        "the prop is fixed, soft or driven by its own motion",
        "name a movable rigid prop with no independent motion callback",
      ).errors);
      continue;
    }
    if (track.weight !== undefined || track.mask !== undefined) {
      errors.push(...refuse(
        track,
        start,
        "the prop's root path blends with another owner",
        "supply an unweighted root path",
      ).errors);
      continue;
    }
    const span: ReturnType<typeof prepareSpan> = prepareSpan(
      action,
      track,
    );
    warnings.push(...(span.warnings ?? []));
    if (!span.success) {
      errors.push(...span.errors);
      continue;
    }
    const same: IPropWrites | undefined = writes.find(
      (write: IPropWrites): boolean => write.state === state,
    );
    if (same === undefined) writes.push({ state, spans: [span.value] });
    else same.spans.push(span.value);
  }
  if (errors.length !== 0)
    return { success: false, value: null, errors, ...(warnings.length === 0 ? {} : { warnings }) };
  for (const { state, spans } of writes) state.driven?.replace(action, spans);
  if (previous !== undefined) clearHumanDrivenProps(self, action, previous, writes);
  return warnings.length === 0 ? { success: true, value: null } : { success: true, value: null, warnings };
}
