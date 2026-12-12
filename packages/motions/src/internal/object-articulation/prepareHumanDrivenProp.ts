import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IWriter } from "./prepare-human-driven-prop/IWriter";
import type { Source } from "./prepare-human-driven-prop/Source";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Index independent prop paths as their actions place and prepare again.
 *
 * A writer owns its half-open film span. Its sampled endpoint becomes the
 * prop's rest frame at the cut or stop. Placement may still shorten a span.
 * Settlement binds the final span and samples that endpoint once.
 */
export function prepareHumanDrivenProp(
  subject: string,
): IAutoMovieMotionHumanPerformanceState.IDrivenProp {
  let writers: IWriter[] = [];
  let settled: readonly IAutoMovieMotionHumanPerformanceState.IDrivenPropSpan[] = [];
  let after: (t: number) => number = (): number => 0;
  let read: (t: number) => IAutoMovieMotionHumanPerformanceState.IDrivenPropSpan | undefined = provisional;

  function provisional(t: number): IAutoMovieMotionHumanPerformanceState.IDrivenPropSpan | undefined {
    for (let i: number = after(t) - 1; i >= 0; --i) {
      const { source, span }: IWriter = writers[i]!;
      const end: number = Math.min(span.end, source.end);
      if (span.start < end) return { ...span, end };
    }
    return undefined;
  }

  function admitted(errors: IAutoMovieMotionError[]): IAutoMovieMotionHumanPerformanceState.IDrivenPropSpan[] {
    const spans: IAutoMovieMotionHumanPerformanceState.IDrivenPropSpan[] = [];
    for (const { source, span } of writers) {
      const end: number = Math.min(span.end, source.end);
      if (end <= span.start) continue;
      if ((spans.at(-1)?.end ?? -Infinity) > span.start) {
        errors.push(toHumanMotionError({
          kind: "channel",
          axis: `props.${subject}.track`,
          value: subject,
          reason: `two independent paths move ${subject} at ${span.start} s`,
          fix: "place the paths in separate intervals",
        }, span.start));
        continue;
      }
      spans.push({ ...span, end });
    }
    return spans;
  }

  return {
    replace(source: Source, spans: readonly IAutoMovieMotionHumanPerformanceState.IDrivenPropSpan[]): void {
      const kept: IWriter[] = writers.filter(
        (writer: IWriter): boolean => writer.source !== source,
      );
      if (spans.length === 0 && kept.length === writers.length) return;
      writers = [
        ...kept,
        ...spans.map((span: IAutoMovieMotionHumanPerformanceState.IDrivenPropSpan): IWriter => ({ source, span })),
      ].sort((a: IWriter, b: IWriter): number => a.span.start - b.span.start);
      after = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
        writers.length,
        (i: number): number => writers[i]!.span.start,
      );
      settled = [];
      read = provisional;
    },
    admit(): IAutoMovieResult<null, IAutoMovieMotionError> {
      const errors: IAutoMovieMotionError[] = [];
      const spans: IAutoMovieMotionHumanPerformanceState.IDrivenPropSpan[] = admitted(errors);
      if (errors.length === 0) return { success: true, value: null };
      const find: (t: number) => number = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
        spans.length, (i: number): number => spans[i]!.start,
      );
      read = (t: number): IAutoMovieMotionHumanPerformanceState.IDrivenPropSpan | undefined => spans[find(t) - 1];
      return { success: false, value: null, errors };
    },
    settle(): IAutoMovieResult<null, IAutoMovieMotionError> {
      const errors: IAutoMovieMotionError[] = [];
      const spans: readonly IAutoMovieMotionHumanPerformanceState.IDrivenPropSpan[] = admitted(errors).map(
        (span: IAutoMovieMotionHumanPerformanceState.IDrivenPropSpan): IAutoMovieMotionHumanPerformanceState.IDrivenPropSpan => {
          const end: number = span.end;
          const last: IAutoMovieRigidTransform = span.frame(end);
          return {
            ...span,
            frame(t: number): IAutoMovieRigidTransform {
              return t < end
                ? span.frame(t)
                : {
                    position: { ...last.position },
                    rotation: { ...last.rotation },
                  };
            },
          };
        },
      );
      const find: (t: number) => number =
        AutoMovieEngineKeyframeSearch.prepareFirstAfter(
          spans.length,
          (i: number): number => spans[i]!.start,
        );
      settled = spans;
      read = (t: number): IAutoMovieMotionHumanPerformanceState.IDrivenPropSpan | undefined => spans[find(t) - 1];
      return errors.length === 0 ? { success: true, value: null } : { success: false, value: null, errors };
    },
    spans(): readonly IAutoMovieMotionHumanPerformanceState.IDrivenPropSpan[] {
      return settled;
    },
    at(t: number): IAutoMovieMotionHumanPerformanceState.IDrivenPropSpan | undefined {
      return read(t);
    },
  };
}
