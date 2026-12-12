import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";

/** Retain the prepared display without publishing an unrealized action's effects. */
export function previewHumanMotion(
  motion: IAutoMovieMotionHumanPrepared,
  events: readonly IAutoMovieMotionEvent[] = [],
): IAutoMovieMotionHumanPrepared {
  const {
    decisive: _decisive,
    launch: _launch,
    wields: _wields,
    offers: _offers,
    physical: _physical,
    ...display
  } = motion;
  return {
    ...display,
    tracks: motion.tracks.filter((track) => track.type !== "prop"),
    events,
    contacts: motion.contacts.filter((contact) =>
      contact.support.kind === "ground" &&
      (contact.kind === "plant" || contact.kind === "pivot" || contact.kind === "bear")),
    claims: [],
    holds: [],
    wears: [],
    mounts: [],
    drives: [],
    launches: [],
    cues: [],
    weapons: [],
    forces: [],
    flights: 0,
    physicalWindow: null,
  };
}
