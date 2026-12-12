import type { IAutoMovieInspectionDiagnostics } from "@automovie/interface";

import { compareInspectionFindings } from "../inspection-identity/compareInspectionFindings";
import { sameInspectionShotClock } from "../inspection-identity/sameInspectionShotClock";
import type { IMutableCoverage } from "./IMutableCoverage";
import type { IMutableEpisode } from "./IMutableEpisode";
import type { IOpenScope } from "./IOpenScope";
import { createInspectionMarkCoverageKey } from "./createInspectionMarkCoverageKey";

/**
 * Extend witnessed episodes only if this and the preceding sample checked the
 * evidence.
 */
export function appendEpisodes(
  packet: IAutoMovieInspectionDiagnostics,
  coverage: ReadonlyMap<string, IMutableCoverage>,
  adjacent: IOpenScope | undefined,
  output: IMutableEpisode[],
): Map<string, IMutableEpisode> {
  const current: Map<string, IMutableEpisode> = new Map();
  const found: Set<string> = new Set();
  for (const finding of packet.findings) {
    const key: string = JSON.stringify([
      finding.check,
      finding.key,
      finding.code,
      finding.paths,
    ]);
    if (found.has(key))
      throw new Error(
        "Inspection sample has duplicate evidence for one finding.",
      );
    found.add(key);

    const observation: IAutoMovieInspectionDiagnostics.IObservation = {
      time: finding.witness.time ?? packet.time,
      finding,
    };
    const sampledShotClock: boolean =
      observation.time.shot === undefined ||
      sameInspectionShotClock(observation.time, packet.time);
    const checked: boolean =
      coverage.get(createInspectionMarkCoverageKey(finding))?.coverage.success === true;
    const previous: IMutableEpisode | undefined = checked
      ? adjacent?.episodes.get(key)
      : undefined;
    if (previous !== undefined) {
      const worst: IAutoMovieInspectionDiagnostics.IObservation = previous.worst;
      const comparison: number = compareInspectionFindings(finding, worst.finding);
      if (comparison > 0)
        previous.worst = observation;
      else if (
        comparison === 0 &&
        worst.finding.witness.point === undefined &&
        finding.witness.point !== undefined &&
        finding.witness.time !== undefined &&
        worst.finding.witness.time !== undefined &&
        worst.time.filmTime === observation.time.filmTime &&
        sameInspectionShotClock(worst.time, observation.time)
      )
        previous.worst = {
          ...worst,
          finding: {
            ...worst.finding,
            witness: { ...worst.finding.witness, point: finding.witness.point },
          },
        };
      previous.last = packet.time;
      ++previous.samples;
      if (!sampledShotClock) previous.sampledShotClock = false;
      current.set(key, previous);
      continue;
    }

    const episode: IMutableEpisode = {
      scope: packet.scope,
      first: observation,
      ...(observation.time.filmTime === packet.time.filmTime
        ? {}
        : { firstSample: packet.time }),
      worst: observation,
      last: packet.time,
      samples: 1,
      sampledShotClock,
    };
    output.push(episode);
    if (checked) current.set(key, episode);
  }
  return current;
}
