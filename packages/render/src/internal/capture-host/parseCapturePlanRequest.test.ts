import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieCapturePlanRequest } from "@automovie/interface";

import { parseCapturePlanRequest } from "./parseCapturePlanRequest";

/** The request read from an address query. */
function parse(query: string): IAutoMovieCapturePlanRequest {
  return parseCapturePlanRequest(new URLSearchParams(query));
}

describe("parseCapturePlanRequest", (): void => {
  test("reads an empty source as the film view of the host's subject, sampled evenly at five per second", (): void => {
    const request: IAutoMovieCapturePlanRequest = parse("");
    assert.deepEqual(
      {
        subject: request.subject,
        sampling: request.sampling,
        events: request.events,
        cue: request.cue,
        window: request.window,
        threshold: request.threshold,
        views: request.views,
        passes: request.passes,
        sweep: request.sweep,
        margin: request.margin,
        stages: request.stages,
        budget: request.budget,
        round: request.round,
        compare: request.compare,
        tolerance: request.tolerance,
        shade: request.inspection.shade,
      },
      {
        subject: null,
        sampling: { kind: "even", from: 0, to: null, rate: 5 },
        events: [],
        cue: undefined,
        window: 3,
        threshold: 10,
        views: ["film"],
        passes: ["beauty"],
        sweep: null,
        margin: 0,
        stages: undefined,
        budget: { longest: 1568, pixels: 1176000, smallest: 200, reduction: "area" },
        round: null,
        compare: null,
        tolerance: 0,
        shade: "beauty",
      },
    );
  });

  test("reads every explicit value, trimming list items and the sweep", (): void => {
    const request: IAutoMovieCapturePlanRequest = parse(
      "subject=hero&from=1.5&to=4&rate=2&events=3, 0.5,&window=0&threshold=12.5" +
        "&views=film; front@ortho&passes=depth, mask&sweep= hero/* &margin=0.25&stages=color" +
        "&longest=800&pixels=640000&smallest=800&reduction=nearest&round=r-1&compare=r.0&tolerance=255",
    );
    assert.deepEqual(
      [
        request.subject,
        request.sampling,
        request.events,
        request.window,
        request.threshold,
        request.views,
        request.passes,
        request.sweep,
        request.margin,
        request.stages,
        request.budget,
        request.round,
        request.compare,
        request.tolerance,
        request.inspection.shade,
      ],
      [
        "hero",
        { kind: "even", from: 1.5, to: 4, rate: 2 },
        [3, 0.5],
        0,
        12.5,
        ["film", "front@ortho"],
        ["depth", "mask"],
        "hero/*",
        0.25,
        "color",
        { longest: 800, pixels: 640000, smallest: 800, reduction: "nearest" },
        "r-1",
        "r.0",
        255,
        "depth",
      ],
    );
  });

  test("reads exact seconds, a cue with and without its entry, and one shade as the single pass", (): void => {
    assert.deepEqual(parse("at=0,1e0, .5").sampling, { kind: "at", seconds: [0, 1, 0.5] });
    assert.deepEqual(parse("cue=door").cue, { id: "door" });
    assert.deepEqual(parse("cue=door&entry=2").cue, { id: "door", entry: 2 });
    const shaded: IAutoMovieCapturePlanRequest = parse("shade=normal");
    assert.deepEqual([shaded.passes, shaded.inspection.shade], [["normal"], "normal"]);
  });

  test("reads every value at its accepted limit", (): void => {
    const limits: IAutoMovieCapturePlanRequest = parse(
      "from=0&window=0&compare=b&tolerance=255&longest=300&pixels=90000&smallest=300&sweep=a&margin=0",
    );
    assert.deepEqual(
      [limits.sampling, limits.window, limits.tolerance, limits.budget, limits.margin],
      [
        { kind: "even", from: 0, to: null, rate: 5 },
        0,
        255,
        { longest: 300, pixels: 90000, smallest: 300, reduction: "area" },
        0,
      ],
    );
  });

  test("refuses an unknown or repeated key before reading any value", (): void => {
    assert.throws((): unknown => parse("frame=1"), /^Error: Capture key "frame" is not one of subject, from, /);
    assert.throws((): unknown => parse("rate=x&rate=2"), /^Error: Capture key "rate" is given twice$/);
  });

  test("refuses keys that exclude or require one another", (): void => {
    const cases: [query: string, message: string][] = [
      ["passes=depth&shade=depth", "Capture passes and shade name one thing; give only one"],
      ["at=1&rate=2", "Capture at excludes from, to and rate"],
      ["entry=1", "Capture entry requires cue"],
      ["cue=door&events=1", "Capture cue excludes at, from, to, rate and events"],
      ["margin=1", "Capture margin applies only with sweep"],
      ["tolerance=1&round=a", "Capture tolerance applies only with compare"],
      ["round=a&compare=a", 'Capture round "a" cannot be compared against itself'],
    ];
    for (const [query, message] of cases)
      assert.throws((): unknown => parse(query), { message });
  });

  test("refuses a value it cannot read, naming the key, the text and what is accepted", (): void => {
    const cases: [query: string, message: string][] = [
      ["from=-1", 'Capture from "-1" is not a number of at least 0'],
      ["from=2&to=2", 'Capture to "2" is not a second after from (2)'],
      ["rate=0", 'Capture rate "0" is not a positive number of stills per second'],
      ["rate=1x", 'Capture rate "1x" is not a number of at least 0'],
      ["at=,", 'Capture at "," is not one or more seconds separated by commas'],
      ["at=1,-2", 'Capture at "1,-2" is not seconds of zero or more separated by commas'],
      ["cue=%20", 'Capture cue " " is not an exact source event id'],
      ["cue=door&entry=1.5", 'Capture entry "1.5" is not a whole number of at least 0'],
      ["passes=depth,depth", 'Capture passes "depth,depth" names "depth" twice'],
      ["passes=,", 'Capture passes "," is not one or more shades'],
      ["views=film;film", 'Capture views "film;film" names "film" twice'],
      ["views=;", 'Capture views ";" is not view texts separated by ;'],
      ["sweep=%20", 'Capture sweep " " is not a path pattern'],
      ["stages=all", 'Capture stages "all" is not plain or color'],
      ["longest=0", 'Capture longest "0" is not a whole number of at least 1'],
      ["longest=100&smallest=101", 'Capture smallest "101" is not at most longest (100)'],
      ["pixels=0", 'Capture pixels "0" is not a whole number of at least 1'],
      ["smallest=200&pixels=39999", 'Capture pixels "39999" is not at least smallest squared (40000)'],
      ["reduction=cubic", 'Capture reduction "cubic" is not area or nearest'],
      ["round=-a", 'Capture round "-a" is not a name of letters, digits, dots, underscores and hyphens'],
      ["compare=a&tolerance=256", 'Capture tolerance "256" is not a number from 0 to 255'],
      ["threshold=101", 'Capture threshold "101" is not a number from 0 to 100'],
      ["window=-1", 'Capture window "-1" is not a whole number of at least 0'],
      ["subject=", 'Capture subject "" is not a subject name'],
    ];
    for (const [query, message] of cases)
      assert.throws((): unknown => parse(query), { message });
  });

  test("names a pass or a view the inspection readers refuse, keeping their reason", (): void => {
    assert.throws((): unknown => parse("passes=sepia"), /^Error: Capture passes "sepia" is not a shade: Inspection shade "sepia" is not one of /);
    assert.throws((): unknown => parse("views=film@ortho"), /^Error: Capture views "film@ortho" is not a view: /);
  });
});
