import type { IAutoMovieInspectionDiagnostics } from "@automovie/interface";

import type { IAutoMovieRenderFilmProduction } from "../../film/IAutoMovieRenderFilmProduction";
import { countEncodedFrames } from "../encoded-timing/countEncodedFrames";
import type { IProjectedMotionInterval } from "./IProjectedMotionInterval";

/** Prepare film-time findings once and expose the ones active at a sample. */
export function projectMotionDiagnostics(
  diagnostics: IAutoMovieRenderFilmProduction.IVerdicts["motionDiagnostics"],
  fps: number,
  duration: number,
): (
  filmTime: number,
  window?: IAutoMovieInspectionDiagnostics.IInterval,
  exact?: boolean,
) => Pick<IAutoMovieInspectionDiagnostics, "findings" | "coverage"> {
  const lastFrame: number = countEncodedFrames(fps, duration) - 1;
  // The last encoded frame covers the end of the film, which has no sample of its own.
  function frameAt(second: number): number {
    return Math.min(lastFrame, Math.round(second * fps));
  }
  const instants: Map<number, IAutoMovieInspectionDiagnostics.IFinding[]> = new Map();
  const untimed: IAutoMovieInspectionDiagnostics.IFinding[] = [];
  const intervals: IProjectedMotionInterval[] = [];
  const coverage: Map<string, IAutoMovieInspectionDiagnostics.ICoverage> = new Map();
  for (const [index, finding] of (diagnostics ?? []).entries()) {
    const location: (typeof finding)["location"] = finding.location;
    const second: number | undefined = location?.filmTime;
    const interval: IAutoMovieInspectionDiagnostics.IInterval | undefined =
      finding.domain === "rhythm" ? finding.span : undefined;
    const projected: IAutoMovieInspectionDiagnostics.IFinding = {
      check: finding.domain === "rhythm" ? "acting-rhythm" : "motion-refusal",
      key: JSON.stringify([finding.path, index]),
      code: finding.kind,
      paths: location?.subject === undefined ? [] : [location.subject],
      category: finding.severity,
      confidence: "confirmed",
      message: `${finding.reason}. ${finding.fix}`,
      witness: {
        ...(second === undefined ? {} : { time: { filmTime: second } }),
        ...(location?.point === undefined ? {} : { point: location.point }),
        ...(interval === undefined ? {} : { interval }),
      },
    };
    coverage.set(projected.key, {
      check: projected.check,
      key: projected.key,
      paths: projected.paths,
      required: false,
      success: true,
    });
    const frame: number | undefined = second !== undefined && second >= 0 && second <= duration
      ? frameAt(second)
      : undefined;
    if (interval !== undefined) {
      if (interval.end >= 0 && interval.start <= duration) {
        const { point, ...witness }: IAutoMovieInspectionDiagnostics.IWitness = projected.witness;
        intervals.push({
          finding: projected,
          summary: point === undefined ? projected : { ...projected, witness },
          firstFrame: frameAt(interval.start),
          endFrame: frameAt(interval.end),
          witnessFrame: frame,
        });
      }
    } else if (second === undefined) untimed.push(projected);
    else if (frame !== undefined) {
      const existing: IAutoMovieInspectionDiagnostics.IFinding[] | undefined = instants.get(frame);
      if (existing === undefined) instants.set(frame, [projected]);
      else existing.push(projected);
    }
  }
  const timed: readonly IAutoMovieInspectionDiagnostics.IFinding[] = [...instants.values()].flat().sort(
    (a, b): number => a.witness.time!.filmTime - b.witness.time!.filmTime,
  );
  return (
    filmTime: number,
    window?: IAutoMovieInspectionDiagnostics.IInterval,
    exact: boolean = false,
  ): Pick<IAutoMovieInspectionDiagnostics, "findings" | "coverage"> => {
    const frame: number = frameAt(filmTime);
    const findings: IAutoMovieInspectionDiagnostics.IFinding[] = [...untimed];
    if (window === undefined && !exact) findings.push(...(instants.get(frame) ?? []));
    else {
      const start: number = window?.start ?? filmTime;
      let first: number = 0;
      let last: number = timed.length;
      while (first < last) {
        const middle: number = Math.floor((first + last) / 2);
        if (timed[middle]!.witness.time!.filmTime < start) first = middle + 1;
        else last = middle;
      }
      for (let i: number = first; i < timed.length; ++i) {
        const finding: IAutoMovieInspectionDiagnostics.IFinding = timed[i]!;
        const second: number = finding.witness.time!.filmTime;
        if (window === undefined ? second !== filmTime : second >= window.end) break;
        findings.push(finding);
      }
    }
    for (const { finding, summary, firstFrame, endFrame, witnessFrame } of intervals) {
      const span: IAutoMovieInspectionDiagnostics.IInterval = finding.witness.interval!;
      if (
        window !== undefined
          ? span.end < window.start || span.start >= window.end
          : exact
            ? filmTime < span.start || filmTime > span.end
            : frame < firstFrame || frame > endFrame
      ) continue;
      const second: number | undefined = finding.witness.time?.filmTime;
      const witnessHere: boolean =
        second === undefined ||
        (window !== undefined
          ? second >= window.start && second < window.end
          : exact
            ? second === filmTime
            : witnessFrame === frame);
      findings.push(witnessHere ? finding : summary);
    }
    return {
      findings,
      coverage: findings.map((finding: IAutoMovieInspectionDiagnostics.IFinding) =>
        coverage.get(finding.key)!),
    };
  };
}
