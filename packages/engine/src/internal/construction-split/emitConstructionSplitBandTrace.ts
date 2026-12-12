import type {
  IAutoMovieBlendColumn,
  IAutoMovieConstructionSplitBandTrace,
} from "@automovie/interface";

export function emitConstructionSplitBandTrace(
  sink: IAutoMovieConstructionSplitBandTrace.Sink | undefined,
  event: IAutoMovieConstructionSplitBandTrace.IEvent,
): void {
  if (sink === undefined) return;
  if (event.kind === "prepared") {
    sink({
      ...event,
      childPhases: [...event.childPhases],
      columns: event.columns.map(
        (column: IAutoMovieBlendColumn): IAutoMovieBlendColumn => ({
          start: {
            point: [...column.start.point],
            first: [...column.start.first],
            second: [...column.start.second],
          },
          end: {
            point: [...column.end.point],
            first: [...column.end.first],
            second: [...column.end.second],
          },
        }),
      ),
      backward: [...event.backward],
      forwardIndices: [...event.forwardIndices],
      factors: [...event.factors],
    });
  } else if (event.kind === "local-pass") {
    sink({
      ...event,
      backward: [...event.backward],
      own: event.own.map(
        (
          value: IAutoMovieConstructionSplitBandTrace.ITarget,
        ): IAutoMovieConstructionSplitBandTrace.ITarget => ({ ...value }),
      ),
      goal: event.goal.map(
        (
          value: IAutoMovieConstructionSplitBandTrace.ITarget,
        ): IAutoMovieConstructionSplitBandTrace.ITarget => ({ ...value }),
      ),
      envelope: [...event.envelope],
      smooth: [...event.smooth],
      field: [...event.field],
      adjustments: event.adjustments.map(
        (
          value: IAutoMovieConstructionSplitBandTrace.IAdjustment,
        ): IAutoMovieConstructionSplitBandTrace.IAdjustment => ({ ...value }),
      ),
    });
  } else if (event.kind === "minorant") {
    sink({ kind: "minorant", result: structuredClone(event.result) });
  } else sink({ ...event });
}
