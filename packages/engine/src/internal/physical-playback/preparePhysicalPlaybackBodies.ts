import type { IAutoMoviePhysicalPlayback } from "@automovie/interface";

import type { IPhysicalPlaybackLayout } from "./IPhysicalPlaybackLayout";
import { PHYSICAL_PLAYBACK_RECORD_BYTES } from "./PHYSICAL_PLAYBACK_RECORD_BYTES";
import type { ReadPhysicalPlaybackSegment } from "./ReadPhysicalPlaybackSegment";
import { prepareCompletedPhysicalPlaybackBreaks } from "./prepareCompletedPhysicalPlaybackBreaks";
import { preparePhysicalPlaybackRecords } from "./preparePhysicalPlaybackRecords";
import { preparePhysicalPlaybackSegment } from "./preparePhysicalPlaybackSegment";

/**
 * Prepare every stored segment's reader by body and bone, in first-seen header
 * order. Segment records follow each other, each segment storing its frames
 * less the ones its held runs omit.
 */
export function preparePhysicalPlaybackBodies(
  view: DataView,
  offset: number,
  header: IPhysicalPlaybackLayout,
): Map<string, Map<string, ReadPhysicalPlaybackSegment>> {
  const frames: number = Math.round(header.end * header.rate) + 1;
  const runs: IAutoMoviePhysicalPlayback.IHeld[][] = header.segments.map(
    (): IAutoMoviePhysicalPlayback.IHeld[] => [],
  );
  for (const run of header.held) runs[run.segment]!.push(run);
  const hasBreak: (body: string, bone: string) => (step: number) => boolean =
    prepareCompletedPhysicalPlaybackBreaks(
      header.contacts,
      header.impulses,
      header.rate,
    );
  const between: ReturnType<typeof preparePhysicalPlaybackSegment> =
    preparePhysicalPlaybackSegment(1 / header.rate);
  const bodies: Map<string, Map<string, ReadPhysicalPlaybackSegment>> =
    new Map();
  let base: number = 0;
  for (const [index, held] of runs.entries()) {
    const { body, bone }: IAutoMoviePhysicalPlayback.ISegment = header.segments[index]!;
    let bones: Map<string, ReadPhysicalPlaybackSegment> | undefined =
      bodies.get(body);
    if (bones === undefined) bodies.set(body, (bones = new Map()));
    const count: number = held.reduce(
      (stored: number, run: IAutoMoviePhysicalPlayback.IHeld): number =>
        stored - (run.to - run.from),
      frames,
    );
    bones.set(
      bone,
      preparePhysicalPlaybackRecords(
        view,
        offset + base * PHYSICAL_PLAYBACK_RECORD_BYTES,
        PHYSICAL_PLAYBACK_RECORD_BYTES,
        frames,
        count,
        held,
        hasBreak(body, bone),
        between,
      ),
    );
    base += count;
  }
  return bodies;
}
