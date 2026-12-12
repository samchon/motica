import {
  type IAutoMovieAdmitContourEvents64,
  type IAutoMovieContourLoft64,
  type IAutoMovieGeometryError,
  type IAutoMoviePrepareContourDocument64Document,
  type IAutoMoviePrepareContourDocument64Observation,
  type IAutoMoviePrepareContourDocument64Slice,
  type IAutoMoviePreparedContourEvent64,
  type IAutoMovieResult,
} from "@automovie/interface";

import { clone as clone64 } from "../engineCurveMath64/clone";
import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { admitContourBrackets64 } from "./admitContourBrackets64";
import { admitContourEventsResult64 } from "./admitContourEventsResult64";

/** Admit saved contour events and build the local section document. */
export function admitContourDocument64(
  input: IAutoMovieContourLoft64,
): IAutoMovieResult<IAutoMoviePrepareContourDocument64Document, IAutoMovieGeometryError, IAutoMoviePrepareContourDocument64Document | null> {
  if (input.chordToleranceMm <= 0)
    return refuseGeometry("surface", "Positive physical curve chord tolerance required", {
      path: "$input.chordToleranceMm",
      value: input.chordToleranceMm,
    });
  const sections: Map<number, IAutoMovieContourLoft64.ISection> = new Map();
  for (const [index, section] of input.sections.entries()) {
    if (index > 0 && section.coordinateMm <= input.sections[index - 1]!.coordinateMm)
      return refuseGeometry("surface", "Increasing section coordinates required", {
        path: `$input.sections[${index}].coordinateMm`,
        value: section.coordinateMm,
      });
    sections.set(section.coordinateMm, section);
  }
  const admitted = admitContourEventsResult64(input, sections);
  if (!admitted.success) return admitted;
  const admittedEvents: IAutoMovieAdmitContourEvents64.IResult = admitted.value;
  const events: IAutoMovieContourLoft64.IEvent[] = admittedEvents.events;
  const document: IAutoMoviePrepareContourDocument64Document = {
    declaredEvents: events,
    slices: input.sections
      .filter(
        (section: IAutoMovieContourLoft64.ISection): boolean =>
          section.loops.length > 0 ||
          !events.some(
            (event: IAutoMovieContourLoft64.IEvent, i: number): boolean =>
              admittedEvents.unsupported[i] === undefined &&
              event.coordinateMm === section.coordinateMm,
          ),
      )
      .map(
        (
          section: IAutoMovieContourLoft64.ISection,
        ): IAutoMoviePrepareContourDocument64Slice => ({
          y: section.coordinateMm,
          loops: section.loops.map(
            (
              loop: IAutoMovieContourLoft64.ISection["loops"][number],
            ): IAutoMoviePrepareContourDocument64Observation => ({
              curve: loop.curve,
              winding: loop.winding,
            }),
          ),
        }),
      ),
    events: events.map(
      (
        event: IAutoMovieContourLoft64.IEvent,
        i: number,
      ): IAutoMoviePreparedContourEvent64 => ({
        y: event.coordinateMm,
        y0: event.beforeMm,
        y1: event.afterMm,
        point: event.terminal === null ? null : clone64(event.terminal),
        below: event.before.map(
          (loop: number): IAutoMoviePreparedContourEvent64.IIncident => ({
            loop,
            winding: sections.get(event.beforeMm)!.loops[loop]!.winding,
          }),
        ),
        above: event.after.map(
          (loop: number): IAutoMoviePreparedContourEvent64.IIncident => ({
            loop,
            winding: sections.get(event.afterMm)!.loops[loop]!.winding,
          }),
        ),
        lowerLinkComponents: event.kind === "minimum" ? 0 : 1,
        upperLinkComponents: event.kind === "maximum" ? 0 : 1,
        manifoldLink: event.regular,
        equalHeightNeighbour: !event.regular,
        ...(admittedEvents.unsupported[i] === undefined
          ? {}
          : { unsupported: admittedEvents.unsupported[i] }),
      }),
    ),
  };
  if (input.intervals !== undefined) {
    const brackets: ReturnType<typeof admitContourBrackets64> = admitContourBrackets64(document.slices, input.intervals, input.events);
    if (brackets.value !== null) document.intervalSlabs = brackets.value;
    if (!brackets.success)
      return { ...brackets, value: brackets.value === null ? null : document };
  }
  return { success: true, value: document };
}
