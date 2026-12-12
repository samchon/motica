import type {
  IAutoMovieActingRhythmError,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanVerdicts,
} from "@automovie/interface";

import { AutoMovieMotionHumanVerdicts } from "../../audit/AutoMovieMotionHumanVerdicts";
import { readHumanActingRhythm } from "../human-motion-verdict/readHumanActingRhythm";
import { readHumanMotionVerdicts } from "../human-motion-verdict/readHumanMotionVerdicts";
import type { IHumanVerdictInspectionPacket as Packet } from "./IHumanVerdictInspectionPacket";
import { humanVerdictPathOf } from "./humanVerdictPathOf";
import { inspectHumanVerdictReport } from "./inspectHumanVerdictReport";

/** Read only the displayed film window and preserve authored performer paths. */
export function readHumanVerdictInspection(source: IAutoMovieMotionHumanVerdicts.ISource): Packet {
  const start: number = source.start ?? 0;
  const { performance } = source;
  const end: number = source.end ?? performance.end;
  const diagnostics: (IAutoMovieMotionError | IAutoMovieActingRhythmError)[] = readPreparedHumanMotion(source);
  const report: IAutoMovieMotionHumanVerdicts.IReport = readHumanMotionVerdicts(
    performance, 24, { start, end },
    (bones): void => {
      const rhythm = readHumanActingRhythm(
        {
          end, performers: performance.performers, bones,
          segments: performance.segments.bind(performance),
          ...(performance.prepareRhythmBearing === undefined ? {} : {
            prepareRhythmBearing: performance.prepareRhythmBearing.bind(performance),
          }),
        },
        source.rhythm ?? {},
        start,
      );
      for (const finding of rhythm.warnings ?? []) {
        const span: IAutoMovieActingRhythmError["span"] = {
          start: finding.span.start - start,
          end: finding.span.end - start,
        };
        diagnostics.push({ ...finding, span, location: { ...finding.location, filmTime: span.end } });
      }
    },
  );
  const packet: Packet = inspectHumanVerdictReport(
    report,
    performance.performers.map(
      (
        person: IAutoMovieMotionHumanPerformer,
      ): IAutoMovieMotionHumanVerdicts.IPerformer => ({
        subject: person.subject,
        path: humanVerdictPathOf(source.paths, person.subject),
        airborne: AutoMovieMotionHumanVerdicts.airborne(
          performance,
          person.subject,
        ),
      }),
    ),
    start,
  );
  return diagnostics.length === 0 ? packet : {
    ...packet,
    motionDiagnostics: [...(packet.motionDiagnostics ?? []), ...diagnostics],
  };
}

/** Read the prepared findings on the displayed film clock. */
export function readPreparedHumanMotion(
  source: Pick<IAutoMovieMotionHumanVerdicts.ISource, "performance" | "start" | "end">,
): (IAutoMovieMotionError | IAutoMovieActingRhythmError)[] {
  const { performance } = source;
  const start: number = source.start ?? 0;
  const end: number = source.end ?? performance.end;
  const diagnostics: (IAutoMovieMotionError | IAutoMovieActingRhythmError)[] = [];
  for (const finding of [...(performance.errors ?? []), ...(performance.warnings ?? [])]) {
    const filmTime: number | undefined = finding.location?.filmTime;
    if (filmTime === undefined) diagnostics.push(finding);
    else if (start <= filmTime && filmTime <= end)
      diagnostics.push({ ...finding, location: { ...finding.location, filmTime: filmTime - start } });
  }
  return diagnostics;
}
