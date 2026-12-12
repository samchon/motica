import type { IAutoMovieInspectionDiagnostics } from "@automovie/interface";

import type { IInspectorDiagnosticSeen } from "./IInspectorDiagnosticSeen";

/**
 * Remember one actual sample of the finding `key` in the recent history.
 *
 * The sample extends a frame range its frame follows, and the history keeps at
 * most `HISTORY_LIMIT` entries.
 *
 * @param recent The recent history, updated in place.
 * @param key The finding's key.
 * @param time The sample's time.
 * @returns Whether this is a new visit in the recent history.
 */
export function rememberInspectorDiagnosticSample(
  recent: IInspectorDiagnosticSeen[],
  key: string,
  time: IAutoMovieInspectionDiagnostics.ITime,
): boolean {
  const frame: number | undefined = time.outputFrame;
  let extension: Extract<IInspectorDiagnosticSeen, { kind: "frames" }> | undefined;
  for (let index: number = recent.length - 1; index >= 0; --index) {
    const known: IInspectorDiagnosticSeen = recent[index]!;
    if (known.key !== key) continue;
    if (known.kind === "second") {
      if (frame === undefined && known.seconds === time.filmTime) return false;
    } else if (frame !== undefined) {
      if (frame >= known.first && frame <= known.last) return false;
      if (frame === known.last + 1) extension ??= known;
    }
  }
  if (extension !== undefined && frame !== undefined) {
    extension.last = frame;
    return true;
  }
  recent.push(
    frame === undefined
      ? { key, kind: "second", seconds: time.filmTime }
      : { key, kind: "frames", first: frame, last: frame },
  );
  if (recent.length > HISTORY_LIMIT) recent.shift();
  return true;
}

/**
 * Maximum recent ranges retained for replay deduplication per mounted subject.
 */
const HISTORY_LIMIT: number = 128;
