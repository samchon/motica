import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieBuildup,
  IAutoMovieCaptureCell,
  IAutoMovieCapturePlan,
  IAutoMovieCaptureSubject,
  IAutoMovieInspectionColorAssignment,
  IAutoMovieInspectionDrawable,
  IAutoMoviePlaybackEvent,
} from "@automovie/interface";

import { nclose } from "@automovie/config";

import { INSPECTION_PALETTE } from "../inspection-identity/INSPECTION_PALETTE";
import { captureRefusalReason } from "../test/captureRefusalReason";
import { requireVideoValue } from "../test/requireVideoValue";
import { parseCapturePlanRequest } from "./parseCapturePlanRequest";
import { planRenderCapture } from "./planRenderCapture";

/** The first three stage colours: blue, orange and red. */
const BLUE: number = 0x4e79a7;
const ORANGE: number = 0xf28e2b;
const RED: number = 0xe15759;

/** A shed raised in three stages over ground that stands throughout. */
const SHED: IAutoMovieCaptureSubject = {
  name: "shed",
  durationSeconds: 2,
  fps: 30,
  width: 32,
  height: 18,
  views: [],
  drawables: [
    { path: "site/ground", min: { x: -5, y: -0.1, z: -5 }, max: { x: 5, y: 0, z: 5 } },
    { path: "shed/slab", min: { x: -1, y: 0, z: -1 }, max: { x: 1, y: 0.2, z: 1 } },
    { path: "shed/post", min: { x: -1, y: 0.2, z: -1 }, max: { x: -0.9, y: 2, z: -0.9 } },
    { path: "shed/roof", min: { x: -1.2, y: 2, z: -1.2 }, max: { x: 1.2, y: 2.4, z: 1.2 } },
    { path: "shed/brace", min: { x: -1, y: 0.2, z: -1 }, max: { x: 1, y: 2, z: -0.9 } },
  ],
  marks: [],
  buildup: {
    stages: [
      { id: "foundation", label: "foundation" },
      { id: "frame", label: "frame" },
      { id: "roof", label: "roof" },
    ],
    parts: [
      { pattern: "ground", enters: null, leaves: null },
      { pattern: "slab", enters: "foundation", leaves: null },
      { pattern: "post", enters: "frame", leaves: null },
      { pattern: "brace", enters: "frame", leaves: "roof" },
      { pattern: "roof", enters: "roof", leaves: null },
    ],
  },
};

/**
 * A model drawn under display names: `Garden shed` with the part `Concrete
 * slab` and the unnamed part `roof`, each listing the identity path its ids
 * give it, and a build-up naming the ids.
 */
const NAMED: IAutoMovieCaptureSubject = {
  name: "shed",
  durationSeconds: 2,
  fps: 30,
  width: 32,
  height: 18,
  views: [],
  drawables: [
    {
      path: "Garden shed/Concrete slab",
      identities: ["shed/slab"],
      min: { x: -1, y: -0.1, z: -1 },
      max: { x: 1, y: 0.1, z: 1 },
    },
    {
      path: "Garden shed/roof",
      identities: ["shed/roof"],
      min: { x: -1.2, y: 1.8, z: -1.2 },
      max: { x: 1.2, y: 2.2, z: 1.2 },
    },
  ],
  marks: [],
  buildup: {
    stages: [
      { id: "foundation", label: "foundation" },
      { id: "roof", label: "roof" },
    ],
    parts: [
      { pattern: "shed/slab", enters: "foundation", leaves: null },
      { pattern: "shed/roof", enters: "roof", leaves: null },
    ],
  },
};

function plan(text: string, subject: IAutoMovieCaptureSubject = SHED): IAutoMovieCapturePlan {
  return requireVideoValue(requestPlan(text, subject));
}

function requestPlan(text: string, subject: IAutoMovieCaptureSubject): ReturnType<typeof planRenderCapture> {
  return planRenderCapture({
    request: parseCapturePlanRequest(new URLSearchParams(text)),
    subject,
    cuts: [],
  });
}

/** Each clay cell's hide list and colour entries. */
function clayControls(cells: readonly IAutoMovieCaptureCell[]): [string[], [string, number][]][] {
  return cells
    .filter((cell: IAutoMovieCaptureCell): boolean => cell.pass === "clay")
    .map((cell: IAutoMovieCaptureCell): [string[], [string, number][]] => [
      cell.request.hide,
      cell.request.color.map((entry: IAutoMovieInspectionColorAssignment): [string, number] => [
        entry.pattern,
        entry.color,
      ]),
    ]);
}

describe("planRenderCapture", (): void => {
  test("plans each pass once per stage, stage first, captioned with the legend so far", (): void => {
    const colored: IAutoMovieCapturePlan = plan("at=1&passes=beauty,clay&stages=color&hide=site&color=roof=ffffff");
    assert.deepEqual(
      colored.cells.map((cell: IAutoMovieCaptureCell): [string, string, string | undefined] => [
        cell.name,
        cell.caption,
        cell.stage?.id,
      ]),
      [
        ["t001.000-film-beauty-stage-foundation", "f30 1.000s beauty stage foundation - foundation blue", "foundation"],
        ["t001.000-film-clay-stage-foundation", "f30 1.000s clay stage foundation - foundation blue", "foundation"],
        ["t001.000-film-beauty-stage-frame", "f30 1.000s beauty stage frame - foundation blue / frame orange", "frame"],
        ["t001.000-film-clay-stage-frame", "f30 1.000s clay stage frame - foundation blue / frame orange", "frame"],
        ["t001.000-film-beauty-stage-roof", "f30 1.000s beauty stage roof - foundation blue / frame orange / roof red", "roof"],
        ["t001.000-film-clay-stage-roof", "f30 1.000s clay stage roof - foundation blue / frame orange / roof red", "roof"],
      ],
    );
  });

  test("labels and captions a cell at a named instant, matched to the millisecond", (): void => {
    const walk: IAutoMovieCaptureSubject = {
      name: "walk",
      durationSeconds: 3,
      fps: 30,
      width: 32,
      height: 18,
      views: ["front"],
      drawables: [],
      marks: [],
      instants: [
        { seconds: 0.6202217844988447, label: "heel strike" },
        { seconds: 2, label: "arrive" },
      ],
    };
    const labelled = (text: string, subject: IAutoMovieCaptureSubject = walk): [string | null, string][] =>
      plan(text, subject).cells.map((cell: IAutoMovieCaptureCell): [string | null, string] => [cell.label, cell.caption]);
    assert.deepEqual(labelled("at=0.6202217844988447,1,2&views=front;film"), [
      ["heel strike", "0.620s heel strike front"],
      ["heel strike", "0.620s heel strike film"],
      [null, "f30 1.000s front"],
      [null, "f30 1.000s film"],
      ["arrive", "f60 2.000s arrive front"],
      ["arrive", "f60 2.000s arrive film"],
    ]);
    assert.deepEqual(
      labelled("at=0.6202,0.621").map(([label]: [string | null, string]): string | null => label),
      ["heel strike", null],
    );
    const { instants: _, ...bare } = walk;
    assert.deepEqual(labelled("at=2", bare), [[null, "f60 2.000s"]]);
  });

  test("reads the build-up patterns once per plan however many times it samples", (): void => {
    let reads: number = 0;
    const counted: IAutoMovieCaptureSubject = {
      ...SHED,
      buildup: {
        ...SHED.buildup!,
        parts: SHED.buildup!.parts.map(
          (part: IAutoMovieBuildup.IPart): IAutoMovieBuildup.IPart => ({
            ...part,
            get pattern(): string {
              ++reads;
              return part.pattern;
            },
          }),
        ),
      },
    };
    const query: string = "passes=beauty,clay&stages=color&hide=site&color=roof=ffffff";
    const single: IAutoMovieCapturePlan = plan(`at=1&${query}`, counted);
    const singleReads: number = reads;
    reads = 0;
    const repeated: IAutoMovieCapturePlan = plan(`at=1,1.5&${query}`, counted);
    assert.deepEqual([single.cells.length, repeated.cells.length], [6, 12]);
    assert.ok(singleReads > 0);
    assert.equal(reads, singleReads);
  });

  test("gives every cell its own controls, so changing one leaves the others as planned", (): void => {
    const planned: IAutoMovieCapturePlan = plan("at=1,1.5&passes=beauty,clay&stages=color&hide=site&color=roof=ffffff");
    const expected: [string[], [string, number][]][] = clayControls(planned.cells);
    // The second cell is the first clay cell.
    const changed: IAutoMovieCaptureCell = planned.cells[1]!;
    changed.request.hide.length = 0;
    changed.request.color.length = 0;
    assert.deepEqual(clayControls(planned.cells).slice(1), expected.slice(1));
  });

  test("hides absent parts after the request's own and colours present ones before its own colour", (): void => {
    // The ground stands before the first stage and takes no stage colour; the
    // brace leaves at the roof stage.
    const colored: IAutoMovieCapturePlan = plan("at=1&passes=beauty,clay&stages=color&hide=site&color=roof=ffffff");
    assert.deepEqual(clayControls(colored.cells), [
      [["site", "post", "brace", "roof"], [["slab", BLUE], ["roof", 0xffffff]]],
      [["site", "roof"], [["slab", BLUE], ["post", ORANGE], ["brace", ORANGE], ["roof", 0xffffff]]],
      [["site", "brace"], [["slab", BLUE], ["post", ORANGE], ["roof", RED], ["roof", 0xffffff]]],
    ]);
  });

  test("hides the same parts under plain stages without a stage colour or legend", (): void => {
    const plain: IAutoMovieCapturePlan = plan("at=1&passes=beauty,clay&stages=plain&hide=site");
    assert.deepEqual(clayControls(plain.cells), [
      [["site", "post", "brace", "roof"], []],
      [["site", "roof"], []],
      [["site", "brace"], []],
    ]);
    assert.equal(plain.cells[2]?.caption, "f30 1.000s beauty stage frame");
  });

  test("leaves a request without stages unstaged and as asked", (): void => {
    assert.deepEqual(
      plan("at=1&shade=clay&hide=site").cells.map((cell: IAutoMovieCaptureCell): [string, boolean, string[]] => [
        cell.name,
        cell.stage !== undefined,
        cell.request.hide,
      ]),
      [["t001.000-film-clay", false, ["site"]]],
    );
  });

  test("matches a build-up part by a drawable's identity path under its display name", (): void => {
    const foundation: IAutoMovieCaptureCell | undefined = plan("at=1&shade=clay&stages=color", NAMED).cells[0];
    assert.deepEqual(
      [foundation?.stage?.id, foundation?.request.hide, foundation?.request.color],
      ["foundation", ["shed/roof"], [{ pattern: "shed/slab", color: BLUE }]],
    );
    const anonymous: IAutoMovieCaptureSubject = {
      ...NAMED,
      drawables: NAMED.drawables.map(
        ({ identities: _identities, ...drawable }: IAutoMovieInspectionDrawable): IAutoMovieInspectionDrawable => drawable,
      ),
    };
    assert.match(captureRefusalReason(requestPlan("at=1&shade=clay&stages=color", anonymous)), /match no drawn object: shed\/slab, shed\/roof/);
  });

  test("refuses stages without a build-up, a part matching no drawable, and more stages than colours", (): void => {
    const { buildup: _buildup, ...bare } = SHED;
    assert.match(captureRefusalReason(requestPlan("at=1&stages=plain", bare)), /subject shed declares none/);
    const parts: IAutoMovieBuildup.IPart[] = [
      ...(SHED.buildup?.parts ?? []),
      { pattern: "door", enters: "frame", leaves: null },
      { pattern: "shed/gutter", enters: "roof", leaves: null },
    ];
    assert.match(
      captureRefusalReason(requestPlan("at=1&stages=plain", { ...SHED, buildup: { stages: SHED.buildup?.stages ?? [], parts } })),
      /match no drawn object: door, shed\/gutter/,
    );
    const stages: IAutoMovieBuildup.IStage[] = Array.from(
      { length: INSPECTION_PALETTE.stage.length + 1 },
      (_: unknown, index: number): IAutoMovieBuildup.IStage => ({ id: `s${index}`, label: `s${index}` }),
    );
    assert.match(captureRefusalReason(requestPlan("at=1&stages=color", { ...SHED, buildup: { stages, parts: [] } })), /distinct stage colours/);
  });

  test("plans one played cue entry as its native neighborhood and a separate continuous pose", (): void => {
    const source: IAutoMoviePlaybackEvent = {
      id: "seat.contact",
      kind: "attach",
      source: "scriptedCue",
      time: 0.5000004,
      shotTime: 0.5000004,
      actor: "actor",
      target: "partner",
      object: "cup",
      point: null,
      actionIndex: 0,
      reaction: null,
      shot: "seat-shot",
      entry: 0,
      globalTime: 0.2500002,
    };
    const subject: IAutoMovieCaptureSubject = {
      name: "seat",
      durationSeconds: 2.5,
      fps: 24,
      width: 128,
      height: 64,
      views: [],
      drawables: [],
      marks: [],
      instants: [{ seconds: 0.25, label: "authored beat" }],
      playedCues: [
        source,
        { ...source, entry: 1, globalTime: 1.5000008 },
        { ...source, id: "seat.open", time: 0, shotTime: 0, globalTime: 0 },
        { ...source, id: "seat.close", entry: 1, globalTime: 2.5 },
        { ...source, id: "seat.late", entry: 1, globalTime: 2.5000002 },
      ],
    };
    const cuePlan = (query: string): IAutoMovieCapturePlan => plan(query, subject);
    assert.match(
      captureRefusalReason(requestPlan("cue=seat.contact", subject)),
      /entry 0 at 0\.2500002 s, entry 1 at 1\.5000008 s/u,
    );
    assert.match(captureRefusalReason(requestPlan("cue=seat.contact&entry=2", subject)), /no played cue/u);

    const selected = cuePlan("cue=seat.contact&entry=0&window=1");
    const cue: IAutoMoviePlaybackEvent | undefined = selected.playedCue;
    assert.notEqual(cue, source);
    assert.deepEqual([cue?.id, cue?.entry, cue?.shot, cue?.actor, cue?.kind],
      [source.id, source.entry, source.shot, source.actor, source.kind],
    );
    assert.ok(cue !== undefined &&
        nclose(cue.globalTime, source.globalTime, 1e-12) &&
        nclose(cue.shotTime, source.shotTime, 1e-12),
    );
    const window = selected.windows[0];
    assert.deepEqual([
        selected.windows.length,
        window?.kind,
        window?.frame,
        window?.first,
        window?.last,
        window?.clipped,
      ],
      [1, "event", 6, 5, 7, false],
    );
    assert.ok(window !== undefined && nclose(window.seconds, source.globalTime, 1e-12),
    );
    assert.deepEqual(selected.times.map(({ frame }) => frame),
      [5, 6, null, 7],
    );
    assert.ok([5 / 24, 0.25, source.globalTime, 7 / 24].every(
        (seconds: number, k: number): boolean =>
          nclose(selected.times[k]!.seconds, seconds, 1e-12),
      ),
    );
    assert.equal(selected.cells[1]!.label, "authored beat");
    assert.equal(selected.cells[2]!.label, "seat.contact");
    assert.match(selected.cells[2]!.name, /-pose-/u);

    const opening = cuePlan("cue=seat.open&window=1");
    assert.deepEqual(
      opening.times.map(({ frame }) => frame),
      [0, 1],
    );
    assert.equal(opening.times[0]?.seconds, 0);
    assert.equal(opening.windows[0]?.clipped, true);

    const closing = cuePlan("cue=seat.close&entry=1&window=1");
    assert.deepEqual(
      closing.times.map(({ frame }) => frame),
      [58, 59, null],
    );
    assert.equal(closing.windows[0]?.frame, 59);
    assert.equal(closing.windows[0]?.clipped, true);
    assert.equal(closing.times.at(-1)?.seconds, 2.5);
    assert.equal(closing.cells.at(-1)?.label, "seat.close");
    assert.match(closing.cells.at(-1)!.name, /-pose-/u);
    assert.match(captureRefusalReason(requestPlan("cue=seat.late&entry=1", subject)), /invalid source timing/u);
  });
});
