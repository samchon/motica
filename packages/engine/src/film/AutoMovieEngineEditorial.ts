import {
  IAutoMovieShot,
  type IAutoMovieCut,
  type IAutoMovieEditPlan,
  type IAutoMoviePlaybackEditorialMarker,
  type IAutoMoviePlaybackEvent,
  type IAutoMoviePlaybackTimeline,
  type IAutoMovieSequence,
} from "@automovie/interface";

import type { IEditorialMarkerTimelineProps } from "../internal/editorial-timeline/IEditorialMarkerTimelineProps";
import { cutSequence as cutSequenceImplementation } from "../internal/editorial-timeline/cutSequence";
import { prepareSequenceEventTimeline as prepareSequenceEventTimelineImplementation } from "../internal/editorial-timeline/prepareSequenceEventTimeline";
import { sequenceEditorialMarkerTimeline as sequenceEditorialMarkerTimelineImplementation } from "../internal/editorial-timeline/sequenceEditorialMarkerTimeline";
import { sequenceEventTimeline as sequenceEventTimelineImplementation } from "../internal/editorial-timeline/sequenceEventTimeline";
import { AutoMovieEnginePlayback } from "./AutoMovieEnginePlayback";

/** Cut a sequence and lay out its shot, event and editorial-marker timelines. */
export namespace AutoMovieEngineEditorial {
  /**
   * Assemble a cut list over built shots or return all admission violations.
   *
   * Require unique built shots, positive rates and a nonempty sequence. Trims
   * use valid source intervals, and event trims resolve uniquely. Transitions
   * fit both adjacent output spans and cannot overlap a previous incoming
   * transition.
   *
   * Runtime subtracts overlaps from retimed output spans. Event requirements
   * use trim and seam ownership. Prop requirements sample both retained sides
   * of a hard cut.
   */
  export function cutSequence(
    assemble: IAutoMovieEditPlan,
    shots: IAutoMovieShot[],
  ): IAutoMovieCut {
    return cutSequenceImplementation(assemble, shots);
  }

  /**
   * Place shot events on the output clock once per retained play.
   *
   * A contiguous same-shot entry owns its incoming source boundary. Otherwise
   * preserve an event at the outgoing trim end, including shot-final events.
   * Use exact event trim and retimed seam boundaries.
   *
   * Order by global second, entry index and event ID. Keep source time and
   * attach playback identity. Invalid layout throws as in
   * {@link sequenceTimeline} .
   *
   * @param sequence The cut, already accepted by `cutSequence`.
   * @param shots Every shot the cut references.
   * @returns Every emitted play of every event, in output order.
   *
   *   Symbolic trims and retimed plays use exact event membership. On an adjacent
   *   same-shot hard cut involving either, both plays use exact adjoining
   *   edges. When the edges meet, the incoming source start owns the seam.
   *   Numeric duration reconstruction can disagree with that start by binary64
   *   roundoff. Outside a shared seam the numeric source end is the binary64
   *   sum of the start and duration. Select an end event explicitly to keep an
   *   independently authored time. If the numeric sum rounds back to the start,
   *   an event at that instant is still an opening event. Other numeric edges
   *   retain the existing tolerance.
   */
  export function sequenceEventTimeline(
    sequence: IAutoMovieSequence,
    shots: IAutoMovieShot[],
  ): IAutoMoviePlaybackEvent[] {
    return sequenceEventTimelineImplementation(sequence, shots);
  }

  /** Project events over the established cut prefix and report any invalid layout. */
  export function prepareSequenceEventTimeline(
    sequence: IAutoMovieSequence,
    shots: readonly IAutoMovieShot[],
  ): ReturnType<typeof prepareSequenceEventTimelineImplementation> {
    return prepareSequenceEventTimelineImplementation(sequence, shots);
  }

  /**
   * Lay the cut onto the output clock, the playback mirror of `cutSequence`'s
   * runtime arithmetic: each entry occupies its retained source duration
   * divided by its playback rate, and a transition pulls its entry forward to
   * overlap the previous entry's tail by the transition's duration.
   *
   * Precondition: the sequence passed `cutSequence`, so every trim fits its
   * shot and every transition fits both adjacent output spans. The structural
   * faults this layout cannot proceed past still throw, naming the offending
   * position: an empty sequence, a transition on the first entry, a sequence
   * entry whose shot is not supplied, two supplied shots sharing an id, and a
   * nondefault playback rate that cannot produce a representable output span.
   *
   * @param sequence The cut, already accepted by `cutSequence`.
   * @param shots Every shot the cut references; extra shots are allowed.
   * @returns One placement per sequence entry and the total runtime in seconds.
   */
  export function sequenceTimeline(
    sequence: IAutoMovieSequence,
    shots: IAutoMovieShot[],
  ): IAutoMoviePlaybackTimeline {
    return AutoMovieEnginePlayback.preparePlaybackTimeline(
      sequence,
      shots,
    ).timeline;
  }

  /** Project admitted shot markers through each play of a sequence. */
  export function sequenceEditorialMarkerTimeline(
    sequence: Pick<IAutoMovieSequence, "shots">,
    props: IEditorialMarkerTimelineProps,
  ): IAutoMoviePlaybackEditorialMarker[] {
    return sequenceEditorialMarkerTimelineImplementation(sequence, props);
  }
}
