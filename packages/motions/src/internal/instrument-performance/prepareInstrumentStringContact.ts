import { AutoMovieEngineMath, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieClosestSegmentPoints,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IInstrumentStringBar } from "./IInstrumentStringBar";
import type { IInstrumentStringContact } from "./IInstrumentStringContact";
import { INSTRUMENT_STRING_COINCIDENCE } from "./INSTRUMENT_STRING_COINCIDENCE";
import { prepareInstrumentStringBar } from "./prepareInstrumentStringBar";
import { refuseInstrumentStringContact } from "./refuseInstrumentStringContact";

/**
 * Bind signed offsets along a string's own +X, in metres.
 *
 * The guitar's fret crossings and soundboard projection follow AutoMovie
 * b978939521f4e8a66a39b0809f07827190a64f2a,
 * handling/internal/resolveGuitarStringContact.ts. The bounded closest-point
 * kernel owns the geometry. Instruments without authored fret bars retain
 * the equal-tempered string convention of Hand.voice.
 */
export function prepareInstrumentStringContact(
  affordances: ReadonlyMap<string, IAutoMovieAffordance>,
  string: IAutoMovieAffordance,
  performer?: string,
): IInstrumentStringContact {
  const length: number = string.length!;
  const fretboard: boolean = affordances.get("fret1")?.kind === "bar";
  const board: IAutoMovieAffordance | undefined = affordances.get("body");
  const axis: IInstrumentStringBar = prepareInstrumentStringBar(string);

  /** Express a bound point in the string's own frame. */
  function local(point: IAutoMovieVector3): number {
    return AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(point, string.frame.translation),
      axis.axis,
    );
  }

  /** Bind the physical crossing of the named fret with this string. */
  function crossed(id: string, filmTime?: number): ReturnType<IInstrumentStringContact["stop"]> {
    const fret: IAutoMovieAffordance | undefined = affordances.get(id);
    if (fret?.kind !== "bar" || (fret.length ?? 0) <= 0)
      return refuseInstrumentStringContact(id, "a fretted note needs a sized fret bar", string.id, performer, filmTime);
    const span: IInstrumentStringBar = prepareInstrumentStringBar(fret);
    const crossing: IAutoMovieClosestSegmentPoints =
      AutoMovieEngineMath.closestPointsBetweenSegments(
        axis.start,
        axis.end,
        span.start,
        span.end,
      );
    const offset: number = local(crossing.pointA);
    if (
      crossing.distance > INSTRUMENT_STRING_COINCIDENCE ||
      Math.abs(offset) >= length / 2 - INSTRUMENT_STRING_COINCIDENCE ||
      Math.abs(AutoMovieEngineVector3.dot(axis.axis, span.axis)) >=
        1 - INSTRUMENT_STRING_COINCIDENCE
    )
      return refuseInstrumentStringContact(id, "the fret must cross the playing span of the string", string.id, performer, filmTime);
    return { success: true, value: offset };
  }

  return {
    stop(fret: number, filmTime?: number): ReturnType<IInstrumentStringContact["stop"]> {
      return fretboard
        ? crossed(`fret${fret}`, filmTime)
        : { success: true, value: length * (0.5 - (2 ** (-(fret - 1) / 12) + 2 ** (-fret / 12)) / 2) };
    },
    sound(filmTime?: number): ReturnType<IInstrumentStringContact["sound"]> {
      if (board?.kind !== "surface") return { success: true, value: length / 4 };
      const point: IAutoMovieVector3 = board.frame.translation;
      const projected: IAutoMovieClosestSegmentPoints =
        AutoMovieEngineMath.closestPointsBetweenSegments(axis.start, axis.end, point, point);
      const sounding: number = local(projected.pointA);
      if (Math.abs(sounding) >= length / 2 - INSTRUMENT_STRING_COINCIDENCE)
        return refuseInstrumentStringContact(board.id, "the soundboard centre must project inside the string", string.id, performer, filmTime);
      return { success: true, value: sounding };
    },
  };
}
