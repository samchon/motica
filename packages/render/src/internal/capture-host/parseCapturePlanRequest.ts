import type {
  AutoMovieCaptureStages,
  AutoMovieInspectionShade,
  IAutoMovieCapturePlanRequest,
  IAutoMovieCaptureRequestSource,
  IAutoMovieCaptureSampling,
  IAutoMovieInspectionRequest,
} from "@automovie/interface";

import { parseInspectionRequest } from "../inspection-identity/parseInspectionRequest";
import { parseInspectionView } from "../inspection-identity/parseInspectionView";
import { CAPTURE_PLAN_DEFAULT_LONGEST } from "./CAPTURE_PLAN_DEFAULT_LONGEST";
import { CAPTURE_PLAN_DEFAULT_PIXELS } from "./CAPTURE_PLAN_DEFAULT_PIXELS";
import { CAPTURE_PLAN_DEFAULT_SMALLEST } from "./CAPTURE_PLAN_DEFAULT_SMALLEST";
import { CAPTURE_PLAN_DEFAULT_THRESHOLD } from "./CAPTURE_PLAN_DEFAULT_THRESHOLD";
import { CAPTURE_PLAN_DEFAULT_VIEW } from "./CAPTURE_PLAN_DEFAULT_VIEW";
import { CAPTURE_PLAN_DEFAULT_WINDOW } from "./CAPTURE_PLAN_DEFAULT_WINDOW";
import { CAPTURE_PLAN_KEYS } from "./CAPTURE_PLAN_KEYS";
import { CAPTURE_PLAN_KNOWN_KEYS } from "./CAPTURE_PLAN_KNOWN_KEYS";
import { CAPTURE_PLAN_VIEW_SEPARATOR } from "./CAPTURE_PLAN_VIEW_SEPARATOR";
import { boundedCapturePlanNumber } from "./boundedCapturePlanNumber";
import { capturePlanItems } from "./capturePlanItems";
import { capturePlanRoundName } from "./capturePlanRoundName";
import { capturePlanShadeOf } from "./capturePlanShadeOf";
import { distinctCapturePlanItems } from "./distinctCapturePlanItems";
import { evenCapturePlanSampling } from "./evenCapturePlanSampling";
import { parseCapturePlanRequestSeconds } from "./parseCapturePlanRequestSeconds";
import { parseCapturePlanRequestSubject } from "./parseCapturePlanRequestSubject";
import { refuseCapturePlanValue } from "./refuseCapturePlanValue";
import { wholeCapturePlanNumber } from "./wholeCapturePlanNumber";

/**
 * Read a capture plan request from named text values, the one reader every
 * host maps its source onto: the page passes its address's `URLSearchParams`,
 * the command passes the map of `readCaptureArguments`, and a component
 * passes its props as text.
 *
 * A key given without a value reads as the empty string, which turns a switch
 * on. `CAPTURE_PLAN_KEYS` lists every key and
 * `formatCapturePlanRequest` writes a request back. The inspection keys are
 * read by `parseInspectionRequest`.
 *
 * | Key          | Text                                                                             | Absent                   |
 * | ------------ | -------------------------------------------------------------------------------- | ------------------------ |
 * | `subject`    | The name of the subject to load                                                  | The host's only subject  |
 * | `from`, `to` | Subject seconds of an even sampling, `0 <= from < to`                            | 0 and the subject's end  |
 * | `rate`       | Stills per second of an even sampling, positive                                  | 5                        |
 * | `at`         | Exact seconds separated by commas, instead of `from`, `to` and `rate`            | Even sampling            |
 * | `events`     | Seconds separated by commas whose surrounding frames are drawn                   | None                     |
 * | `cue`        | Exact id of a played source event, captured with its native neighborhood         | None                     |
 * | `entry`      | Zero-based sequence entry selecting one repeated play of `cue`                   | A unique play            |
 * | `window`     | Frames drawn on each side of an event or cut, a whole number                     | 3                        |
 * | `threshold`  | The `scdet` score from 0 to 100 at which a video file's frame starts a new scene | 10                       |
 * | `views`      | View texts of the inspection view grammar separated by `;`                       | `film`                   |
 * | `passes`     | Shades separated by commas, instead of `shade`                                   | The inspection's `shade` |
 * | `sweep`      | A path pattern of the units drawn alone and with their neighbours                | No sweep                 |
 * | `margin`     | Metres between two units' boxes that still make them neighbours, with `sweep`    | 0                        |
 * | `stages`     | `plain` or `color`: each selection drawn once per build-up stage                 | No stages                |
 * | `longest`    | The reader's longest edge in pixels                                              | 1568                     |
 * | `pixels`     | The reader's largest sheet area in pixels, at least `smallest` squared           | 1176000                  |
 * | `smallest`   | The smallest legible cell edge in pixels, at most `longest`                      | 200                      |
 * | `reduction`  | `area` or `nearest`                                                              | `area`                   |
 * | `round`      | A round name: letters, digits, `.`, `_`, `-`                                     | The unnamed capture      |
 * | `compare`    | An earlier round's name, not `round`                                             | No comparison            |
 * | `tolerance`  | Bytes 0 to 255 of channel difference counted as unchanged, with `compare`        | 0                        |
 *
 * It throws an `Error` naming the key for a key it does not know, a key given
 * twice, `at` beside `from`, `to` or `rate`, `passes` beside `shade`,
 * `margin` without `sweep`, `tolerance` without `compare`, and a round
 * compared against itself; and naming the key, the text and what is accepted
 * for a value it cannot read. A view text is checked by
 * `parseInspectionView`; whether the subject offers that view, and whether
 * times lie within it, is `planCapture`'s check.
 *
 * ```ts
 * const request = parseCapturePlanRequest(
 *   new URL(location.href).searchParams,
 * );
 * ```
 */
export function parseCapturePlanRequest(
  source: IAutoMovieCaptureRequestSource,
): IAutoMovieCapturePlanRequest {
  // Admit every name before reading any value.
  const given: Set<string> = new Set();
  for (const key of source.keys()) {
    if (!CAPTURE_PLAN_KNOWN_KEYS.has(key))
      throw new Error(
        `Capture key "${key}" is not one of ${CAPTURE_PLAN_KEYS.join(", ")}`,
      );
    if (given.has(key)) throw new Error(`Capture key "${key}" is given twice`);
    given.add(key);
  }
  function read(key: string): string | null {
    return source.get(key) ?? null;
  }

  // The inspection core reads its own keys; passes are its shades.
  const inspection: IAutoMovieInspectionRequest = parseInspectionRequest(read);
  if (given.has("passes") && given.has("shade"))
    throw new Error("Capture passes and shade name one thing; give only one");
  const passes: AutoMovieInspectionShade[] = given.has("passes")
    ? distinctCapturePlanItems(
        "passes",
        read("passes")!,
        capturePlanItems(read("passes")!),
      ).map(
        (text: string): AutoMovieInspectionShade => capturePlanShadeOf(text),
      )
    : [inspection.shade];
  if (passes.length === 0)
    refuseCapturePlanValue("passes", read("passes")!, "one or more shades");

  // Seconds: explicit, or an even sampling.
  if (
    given.has("at") &&
    (given.has("from") || given.has("to") || given.has("rate"))
  )
    throw new Error("Capture at excludes from, to and rate");
  const sampling: IAutoMovieCaptureSampling = given.has("at")
    ? {
        kind: "at",
        seconds: parseCapturePlanRequestSeconds("at", read("at")!, true),
      }
    : evenCapturePlanSampling(read);
  const cue: string | null = read("cue");
  const entry: number | null = wholeCapturePlanNumber(
    "entry",
    read("entry"),
    0,
  );
  if (cue === null && entry !== null)
    throw new Error("Capture entry requires cue");
  if (cue !== null) {
    if (cue.trim().length === 0)
      refuseCapturePlanValue("cue", cue, "an exact source event id");
    if (
      ["at", "from", "to", "rate", "events"].some((key: string): boolean =>
        given.has(key),
      )
    )
      throw new Error("Capture cue excludes at, from, to, rate and events");
  }

  // Views, each checked by the view grammar.
  const views: string[] =
    read("views") === null
      ? [CAPTURE_PLAN_DEFAULT_VIEW]
      : distinctCapturePlanItems(
          "views",
          read("views")!,
          read("views")!
            .split(CAPTURE_PLAN_VIEW_SEPARATOR)
            .map((view: string): string => view.trim())
            .filter((view: string): boolean => view !== ""),
        );
  if (views.length === 0)
    refuseCapturePlanValue(
      "views",
      read("views")!,
      `view texts separated by ${CAPTURE_PLAN_VIEW_SEPARATOR}`,
    );
  for (const view of views)
    try {
      parseInspectionView(view);
    } catch (error) {
      throw new Error(
        `Capture views "${view}" is not a view: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error },
      );
    }

  // Sweep and its margin.
  const sweep: string | null = read("sweep");
  if (sweep !== null && sweep.trim() === "")
    refuseCapturePlanValue("sweep", sweep, "a path pattern");
  if (given.has("margin") && sweep === null)
    throw new Error("Capture margin applies only with sweep");

  // Build-up stages.
  const staging: string | null = read("stages");
  const stages: AutoMovieCaptureStages | null =
    staging === null || staging === "plain" || staging === "color"
      ? staging
      : refuseCapturePlanValue("stages", staging, "plain or color");

  // The reader budget.
  const longest: number =
    wholeCapturePlanNumber("longest", read("longest"), 1) ??
    CAPTURE_PLAN_DEFAULT_LONGEST;
  const smallest: number =
    wholeCapturePlanNumber("smallest", read("smallest"), 1) ??
    CAPTURE_PLAN_DEFAULT_SMALLEST;
  if (smallest > longest)
    refuseCapturePlanValue(
      "smallest",
      String(smallest),
      `at most longest (${longest})`,
    );
  const pixels: number =
    wholeCapturePlanNumber("pixels", read("pixels"), 1) ??
    CAPTURE_PLAN_DEFAULT_PIXELS;
  if (pixels < smallest * smallest)
    refuseCapturePlanValue(
      "pixels",
      String(pixels),
      `at least smallest squared (${smallest * smallest})`,
    );
  const reduction: string = read("reduction") ?? "area";
  if (reduction !== "area" && reduction !== "nearest")
    refuseCapturePlanValue("reduction", reduction, "area or nearest");

  // Rounds.
  const round: string | null = capturePlanRoundName("round", read("round"));
  const compare: string | null = capturePlanRoundName(
    "compare",
    read("compare"),
  );
  if (compare !== null && compare === round)
    throw new Error(
      `Capture round "${round}" cannot be compared against itself`,
    );
  if (given.has("tolerance") && compare === null)
    throw new Error("Capture tolerance applies only with compare");
  const tolerance: number =
    boundedCapturePlanNumber("tolerance", read("tolerance"), 0, 255) ?? 0;

  return {
    subject: parseCapturePlanRequestSubject(read("subject")),
    sampling,
    events:
      read("events") === null
        ? []
        : parseCapturePlanRequestSeconds("events", read("events")!, false),
    ...(cue === null
      ? {}
      : { cue: { id: cue, ...(entry === null ? {} : { entry }) } }),
    window:
      wholeCapturePlanNumber("window", read("window"), 0) ??
      CAPTURE_PLAN_DEFAULT_WINDOW,
    threshold:
      boundedCapturePlanNumber("threshold", read("threshold"), 0, 100) ??
      CAPTURE_PLAN_DEFAULT_THRESHOLD,
    views,
    passes,
    sweep: sweep === null ? null : sweep.trim(),
    margin: boundedCapturePlanNumber("margin", read("margin"), 0, Infinity) ?? 0,
    ...(stages === null ? {} : { stages }),
    budget: { longest, pixels, smallest, reduction },
    round,
    compare,
    tolerance,
    inspection: { ...inspection, shade: passes[0]! },
  };
}
