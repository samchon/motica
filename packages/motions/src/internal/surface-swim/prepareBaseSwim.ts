import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { admitSurfaceSwim } from "./admitSurfaceSwim";
import { prepareBaseSwimPath } from "./prepareBaseSwimPath";
import { prepareSurfaceStroke } from "./prepareSurfaceStroke";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Fit strokes and their cues in the authored window, holding the entry before it. */
export function prepareBaseSwim<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.ISwim<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const { stroke: kind }: typeof props = props;
  let cycles: number | undefined;
  let planned: ReturnType<typeof prepareSurfaceStroke>;
  if (props.path === undefined) {
    const admitted: ReturnType<typeof admitSurfaceSwim> = admitSurfaceSwim(
      props,
    );
    if (!admitted.success) return admitted;
    cycles = admitted.value.cycles;
    planned = withContactWarnings(prepareSurfaceStroke(
      { ...context, params: { kind, water: admitted.value.water } },
      { cycles },
    ), admitted);
  } else {
    const prepared: ReturnType<typeof prepareBaseSwimPath> =
      prepareBaseSwimPath(context, props, props.path);
    if (prepared.value === null) return noHumanMotionValue(prepared);
    if (prepared.success) cycles = prepared.value.measure.cycles;
    planned = { ...prepared, value: prepared.value.motion };
  }
  if (planned.value === null) return noHumanMotionValue(planned);
  const motion: IHumanPlan = planned.value;
  const clock: IAutoMovieResult<readonly [number, number], IAutoMovieMotionError, null> =
    readHumanValidation(context, (): readonly [number, number] => [
      props.phases.time(props.start), props.phases.time(props.end),
    ]);
  if (!clock.success) return withContactWarnings({
    ...clock,
    errors: planned.success ? clock.errors : [...planned.errors, ...clock.errors],
  }, planned);
  const [start, end]: readonly [number, number] = clock.value;
  const earliest: number = start + motion.end;
  if (end < earliest - 1e-9) {
    const failure: IAutoMovieResult.IFailure<null, IAutoMovieMotionError> = refuseHumanMotion({
      kind: "parameter",
      performer: context.subject,
      axis: "to",
      value: props.end,
      feasible: {
        kind: "range",
        minimum: earliest,
        maximum: null,
        unit: "s",
      },
      reason: `${cycles === undefined ? "the admitted stroke" : `${cycles} cycles`} from ${start.toFixed(3)} s need until ${earliest.toFixed(3)} s`,
      fix: "end the swim later",
    }, context.offset + start, context.entry.posture.root);
    return withContactWarnings({
      ...failure,
      errors: planned.success ? failure.errors : [...planned.errors, ...failure.errors],
    }, planned, clock);
  }
  const duration: number = planned.success ? props.phases.end : earliest;
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const { preparePosture }: IHumanPlan = motion;
  const names: Set<string> = new Set(motion.events.map(({ name }: IAutoMovieMotionEvent): string => name));
  const events: IAutoMovieMotionEvent[] = [...motion.events];
  for (let i: number = 0; planned.success && cycles !== undefined && i < cycles; i++) {
    const name: string = `stroke${i + 1}`;
    if (!names.has(name)) events.push({ name, time: (i * motion.end) / cycles });
  }
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPlan({
    ...motion,
    end: duration,
    base: { kind: "immersed" },
    events: events.map((event: IAutoMovieMotionEvent): IAutoMovieMotionEvent => ({
      ...event,
      time: start + event.time,
    })),
    posture: inWindow(motion.posture),
    ...(preparePosture === undefined
      ? {}
      : { preparePosture: (channels: readonly AutoMovieMotionHumanChannel[]): IAutoMovieMotionHumanActionPlan.Read => inWindow(preparePosture(channels)) }),
  });
  if (planned.success) return withContactWarnings({ success: true, value }, planned, clock);
  const retained: IAutoMovieMotionHumanPreparedPart & Pick<IAutoMovieMotionHumanPrepared, "end"> = { ...value, end: duration };
  return withContactWarnings({ success: false, errors: planned.errors, value: retained }, planned, clock);

  function inWindow(
    read: IAutoMovieMotionHumanActionPlan.Read,
  ): IAutoMovieMotionHumanActionPlan.Read {
    return (
      t: number,
      projection?: Parameters<IAutoMovieMotionHumanActionPlan.Read>[1],
      evaluation?: Parameters<IAutoMovieMotionHumanActionPlan.Read>[2],
    ): IAutoMovieMotionHumanPosture =>
      t < start
        ? entry
        : read(Math.min(t - start, motion.end), projection, evaluation);
  }
}
