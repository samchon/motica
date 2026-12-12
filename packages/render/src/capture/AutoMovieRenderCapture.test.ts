import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, throwsError } from "@automovie/config";
import { AutoMovieEngineCaptureRecord } from "@automovie/engine";
import type {
  IAutoMovieCaptureCell,
  IAutoMovieCaptureCellComparison,
  IAutoMovieCaptureCellRecord,
  IAutoMovieCaptureDrawing,
  IAutoMovieCaptureFindingDiff,
  IAutoMovieCapturePlan,
  IAutoMovieCapturePlanRequest,
  IAutoMovieCaptureRecord,
  IAutoMovieCaptureSubject,
  IAutoMovieDrawDescription,
  IAutoMovieDrawResult,
  IAutoMovieGuidePassOutput,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieInspectionTrail,
  IAutoMovieRasterImage,
} from "@automovie/interface";
import {
  AutoMovieRenderCapture,
  AutoMovieRenderCaptureFolder,
  AutoMovieRenderCapturePlanKeys,
  AutoMovieRenderDrawSession,
  AutoMovieRenderInspectionKeys,
  AutoMovieRenderPicture,
  type IAutoMovieRenderDrawPage,
  type IAutoMovieRenderDrawPageRequest,
} from "../index";

import { planGuidePassOutputs } from "../internal/capture-guides/planGuidePassOutputs";
import { createCaptureMemory } from "../internal/test/render/capture/createCaptureMemory";
import { nrows } from "../internal/test/render/nrows";
import { requireVideoValue } from "../internal/test/requireVideoValue";

describe("motion trails", (): void => {
  /**
   * Retains the exact source-backed motion samples of a drawn still and compares
   * the bytes against capture without trail evidence. A custom host cannot add
   * evidence for an unselected path. Both readers accept old rows and reject
   * corrupt optional motion data.
   *
   */
  test("retains source-backed motion samples of a drawn still without changing its bytes", async (): Promise<void> => {
    const subject: IAutoMovieCaptureSubject = {
      name: "walker",
      durationSeconds: 3,
      fps: 24,
      width: 64,
      height: 36,
      views: [],
      drawables: [
        { path: "walker", min: { x: 0, y: 0, z: 0 }, max: { x: 2, y: 2, z: 2 } },
      ],
      marks: [],
    };
    const point = { x: 0, y: 0, z: 0 };
    const trail: IAutoMovieInspectionTrail = {
      path: "walker",
      times: [1.25, 1.5, 1.75],
      positions: [1, 0.01, 0.25, 1.5, 0.02, 0.25, 1.75, 0, 0.5],
      stationary: false,
      motion: {
        route: {
          id: "corner",
          points: [
            { x: 1, y: 0, z: 0.25 },
            { x: 1.75, y: 0, z: 0.5 },
          ],
          requestedSpeed: 1,
          effectiveSpeed: 0.75,
        },
        samples: [
          {
            time: { filmTime: 1.25, outputFrame: 30 },
            entry: null,
            projection: { status: "behind" },
          },
          {
            time: {
              filmTime: 1.5,
              outputFrame: 36,
              shot: { path: "turn", time: 0.625 },
            },
            entry: 2,
            baseline: {
              time: 0.625,
              position: { x: 1.5, y: 0, z: 0.25 },
              yawDeg: 90,
              tangent: { x: 1, y: 0, z: 0 },
            },
            forward: { x: 1, y: 0, z: 0 },
            phase: 0.375,
            projection: {
              status: "in-frame",
              ndc: { x: 0.25, y: -0.5, z: 0.75 },
            },
            support: {
              success: true,
              path: "deck",
              local: { x: 0.25, y: 0.005, z: -0.5 },
              gap: 0.005,
              slip: 0.02,
            },
          },
          {
            time: { filmTime: 1.75, outputFrame: 42 },
            entry: null,
            projection: { status: "unprojectable" },
            support: { success: false },
          },
        ],
      },
    };
    const { motion: _source, ...providerless } = trail;
    let tracks: readonly IAutoMovieInspectionTrail[] | undefined;
    const times: number[] = [];
    const page: IAutoMovieRenderDrawPage = {
      addInitScript: async () => {},
      goto: async () => {},
      waitForFunction: async () => {},
      evaluate,
      close: async () => {},
    };
    const session = await AutoMovieRenderDrawSession.open({
      page,
      url: "http://test.invalid/",
      props: { subject: "walker", props: null },
      backend: "fixture",
      timeout: 2000,
    });
    try {
      const inactive = await capture(undefined);
      const motionless = await capture([providerless]);
      const selected = await capture([
        providerless,
        { ...trail, path: "another-actor" },
        trail,
      ]);
      const unselected = await capture(undefined, false);
      const unsolicited = await capture([trail], false);
      assert.ok(nrows([times], [[1.5, 1.5, 1.5, 1.5, 1.5]]),
      );
      assert.equal(unsolicited.bytes, unselected.bytes);
      assert.deepEqual(unsolicited.stills, unselected.stills);
      assert.equal("motionTrails" in unsolicited.row, false);
      assert.equal(motionless.bytes, inactive.bytes);
      assert.deepEqual(motionless.stills, inactive.stills);
      assert.deepEqual(selected.stills, inactive.stills);
      assert.equal("motionTrails" in inactive.row, false);
      assert.deepEqual(selected.row.motionTrails, [trail]);
      assert.deepEqual(
        AutoMovieEngineCaptureRecord.comparison(selected.record)?.rows,
        selected.record.rows,
      );
      const observed = AutoMovieEngineCaptureRecord.observe(selected.record);
      assert.ok(observed.success && observed.value !== null);
      assert.equal(observed.value.rows[0]?.success, true);
      assert.deepEqual(observed.value.rows[0]?.motionTrails, [trail]);
      assert.equal(
        AutoMovieEngineCaptureRecord.observe(motionless.record).success,
        true,
      );
      assert(AutoMovieEngineCaptureRecord.comparison(motionless.record));

      const excessiveTimes = Array.from({ length: 1_202 }, (_, at) => at / 60);
      for (const value of [
        [],
        [{ ...trail, motion: undefined }],
        [{ ...trail, times: [1, 1.5, 1.75] }],
        [{ ...trail, positions: [1, 2, 3] }],
        [
          {
            ...trail,
            motion: {
              ...trail.motion,
              route: { ...trail.motion!.route, effectiveSpeed: 0 },
            },
          },
        ],
        [
          {
            ...trail,
            motion: {
              ...trail.motion,
              samples: [
                {
                  ...trail.motion!.samples[0],
                  projection: { status: "behind", ndc: point },
                },
                ...trail.motion!.samples.slice(1),
              ],
            },
          },
        ],
        [{ ...trail, times: excessiveTimes }],
        Array.from({ length: 65 }, (_, at) => ({ ...trail, path: String(at) })),
      ]) {
        const corrupt = {
          ...selected.record,
          rows: [{ ...selected.row, motionTrails: value }],
        };
        const refused = AutoMovieEngineCaptureRecord.observe(corrupt);
        assert.ok(!refused.success && refused.value === null);
        assert.equal(refused.errors[0]?.cause, "malformed");
        assert.equal(AutoMovieEngineCaptureRecord.comparison(corrupt), null);
      }
      const failed = {
        ...selected.record,
        rows: [{ ...selected.row, success: false, cause: "aborted" }],
      };
      assert.equal(AutoMovieEngineCaptureRecord.comparison(failed), null);
      const refused = AutoMovieEngineCaptureRecord.observe(failed);
      assert.ok(!refused.success && refused.value === null);
      assert.equal(refused.errors[0]?.cause, "malformed");
    } finally {
      await session.close();
    }

    async function capture(evidence: typeof tracks, selectTrail: boolean = true) {
      tracks = evidence;
      const memory = createCaptureMemory();
      const plan = requireVideoValue(AutoMovieRenderCapture.plan({
        request: AutoMovieRenderCapture.parsePlanRequest(
          new URLSearchParams(
            selectTrail ? "at=1.5&trail=walker&reach=.25&ticks=4" : "at=1.5",
          ),
        ),
        subject: session.subject,
        cuts: [],
      }));
      const result = await AutoMovieRenderCapture.run({
        plan,
        draw: (cell) => session.drawing(cell, plan),
        folder: await AutoMovieRenderCaptureFolder.open({
          storage: memory.storage,
          root: "capture",
          round: null,
          compare: null,
        }),
        revision: "same-source",
        match: "cell",
      }).then(requireVideoValue);
      const bytes: string = memory.text("capture/record.json");
      const record = JSON.parse(bytes) as typeof result;
      const row = record.rows[0];
      assert(row?.success === true);
      return {
        bytes,
        record,
        row,
        stills: [...memory.files].filter(([name]) => name.endsWith(".png")),
      };
    }

    function evaluate(
      task: unknown,
      request: IAutoMovieRenderDrawPageRequest.IDescribe,
    ): Promise<IAutoMovieDrawDescription>;
    function evaluate(
      task: unknown,
      request: IAutoMovieRenderDrawPageRequest.ISpeak,
    ): Promise<void>;
    function evaluate(
      task: unknown,
      request: IAutoMovieRenderDrawPageRequest.IDraw,
    ): Promise<IAutoMovieDrawResult>;
    async function evaluate(
      _task: unknown,
      request: IAutoMovieRenderDrawPageRequest,
    ): Promise<IAutoMovieDrawDescription | IAutoMovieDrawResult | void> {
      if (request.kind === "describe") return { subject, renderer: "fixture" };
      if (request.kind === "speak") return;
      const filmTime: number = request.call.seconds;
      times.push(filmTime);
      return structuredClone({
        pixels: Buffer.alloc(subject.width * subject.height * 4, 127).toString(
          "base64",
        ),
        width: subject.width,
        height: subject.height,
        labels: [],
        legend: [],
        resolved: [],
        camera: {
          view: "film",
          projection: "perspective",
          position: { x: 0, y: 0, z: 4 },
          target: point,
          up: { x: 0, y: 1, z: 0 },
          fovDeg: 45,
          metresPerPixel: null,
          near: 0.1,
          far: 100,
        },
        diagnostics: {
          scope: "film",
          time: { filmTime, outputFrame: 36 },
          findings: [],
          coverage: [],
        },
        ...(tracks === undefined ? {} : { motionTrails: tracks }),
      } satisfies IAutoMovieDrawResult);
    }
  });
});

describe("plan request keys", (): void => {
  /**
   * A value for every key that differs from its absent value, with the keys it
   * needs beside it.
   */
  const SAMPLES: Readonly<Record<string, readonly [string, string][]>> = {
    subject: [["subject", "duel"]],
    from: [["from", "1"]],
    to: [["to", "3"]],
    rate: [["rate", "10"]],
    at: [["at", "0.5,1"]],
    events: [["events", "2"]],
    cue: [["cue", "seat.contact"]],
    entry: [
      ["cue", "seat.contact"],
      ["entry", "1"],
    ],
    window: [["window", "5"]],
    threshold: [["threshold", "25"]],
    views: [["views", "front;top@ortho"]],
    passes: [["passes", "clay,normal"]],
    sweep: [["sweep", "hero/*"]],
    margin: [
      ["sweep", "hero/*"],
      ["margin", "0.1"],
    ],
    stages: [["stages", "color"]],
    longest: [["longest", "2576"]],
    pixels: [["pixels", "3588000"]],
    smallest: [["smallest", "256"]],
    reduction: [["reduction", "nearest"]],
    round: [["round", "after"]],
    compare: [["compare", "before"]],
    tolerance: [
      ["compare", "before"],
      ["tolerance", "3"],
    ],
    parts: [["parts", "hero"]],
    hide: [["hide", "prop"]],
    shade: [["shade", "faces"]],
    depth: [["depth", "relative"]],
    pose: [["pose", "bone-segments"]],
    surface: [["surface", "0"]],
    marks: [["marks", "curve/**"]],
    sliver: [["sliver", "6"]],
    section: [["section", "y:1.2"]],
    xray: [["xray", "1"]],
    stroke: [["stroke", "5"]],
    label: [["label", "hero/*"]],
    color: [["color", "hero/arm=ff8800"]],
    trail: [["trail", "hero/*Hand"]],
    reach: [["reach", "0.5"]],
    ticks: [["ticks", "10"]],
    grid: [["grid", "-2,-3,4,5@step=0.5"]],
    underlay: [["underlay", "plan:0,0,8,6@opacity=0.4"]],
    pick: [["pick", "0.5:0.5,0.25:0.75"]],
  };

  /**
   * Every option of the grammar exists in both hosts: each key of
   * `AutoMovieRenderCapturePlanKeys` reaches the request through the address
   * mapping and through the command-line mapping alike, and no host has an option
   * of its own.
   *
   * Scenarios:
   *
   * 1. The key list is the capture's own keys followed by
   *    `AutoMovieRenderInspectionKeys`, each once, and this test has a sample for
   *    exactly those keys.
   * 2. For every key, its sample read through `URLSearchParams` and through
   *    `AutoMovieRenderCapture.readArguments` gives equal requests.
   * 3. For every key, the request with the key differs from the request with only
   *    the keys it needs, so the key is not ignored by either host.
   *
   */
  test("lists exactly the keys the grammar reads, each round-tripping its sample values", (): void => {
    // 1. The key list.
    assert.deepEqual(AutoMovieRenderCapturePlanKeys.slice(-AutoMovieRenderInspectionKeys.length),
      [...AutoMovieRenderInspectionKeys],
    );
    assert.deepEqual(new Set(AutoMovieRenderCapturePlanKeys).size,
      AutoMovieRenderCapturePlanKeys.length,
    );
    assert.deepEqual([...AutoMovieRenderCapturePlanKeys].sort((a: string, b: string): number =>
        a < b ? -1 : a > b ? 1 : 0,
      ),
      Object.keys(SAMPLES).sort((a: string, b: string): number =>
        a < b ? -1 : a > b ? 1 : 0,
      ),
    );

    // 2 and 3. Each key through both hosts, and against its absence.
    function address(
      pairs: readonly [string, string][],
    ): IAutoMovieCapturePlanRequest {
      return AutoMovieRenderCapture.parsePlanRequest(
        new URLSearchParams([...pairs]),
      );
    }
    function command(
      pairs: readonly [string, string][],
    ): IAutoMovieCapturePlanRequest {
      return AutoMovieRenderCapture.parsePlanRequest(
        AutoMovieRenderCapture.readArguments(
          pairs.flatMap(([key, value]: readonly [string, string]): string[] => [
            `--${key}=${value}`,
          ]),
        ),
      );
    }
    for (const key of AutoMovieRenderCapturePlanKeys) {
      const pairs: readonly [string, string][] = SAMPLES[key]!;
      const without: readonly [string, string][] = pairs.filter(
        ([name]: readonly [string, string]): boolean => name !== key,
      );
      assert.deepEqual(command(pairs),
        address(pairs),
      );
      assert.ok(JSON.stringify(address(pairs)) !== JSON.stringify(address(without)),
      );
    }
  });
});

describe("host request parity", (): void => {
  /**
   * The same named values give the same plan request whether a page address or a command line carries them, because both hosts only map their text onto the one reader.
   *
   * Scenarios:
   *
   * 1. An address and a command line naming the subject, a range, events, two views holding commas and colons, two passes, a sweep with its margin, a budget, a round with its comparison and tolerance, and inspection keys read to equal requests, and the request holds the values written.
   * 2. A switch given bare (`?xray`, `--xray`), with `=1` and with a value after a space reads alike in both hosts.
   * 3. A command line value that starts with one dash, such as the axis cut `-x:0.2` or `-1`, is a value, and `--key=` gives the empty string.
   * 4. A command line argument that is not an option and an option given twice are refused naming them.
   *
   */
  test("reads a request alike from every host source", (): void => {
    // 1. A full request through both hosts.
    const pairs: [string, string][] = [
      ["subject", "duel"],
      ["from", "1.5"],
      ["to", "4"],
      ["rate", "8"],
      ["events", "2,3.25"],
      ["window", "2"],
      ["views", "front@ortho;1,2,3:0,1,0"],
      ["passes", "clay,depth"],
      ["sweep", "hero/*"],
      ["margin", "0.05"],
      ["longest", "2576"],
      ["smallest", "240"],
      ["reduction", "nearest"],
      ["round", "after"],
      ["compare", "before"],
      ["tolerance", "2"],
      ["marks", "curve/section"],
      ["section", "-x:0.2"],
      ["stroke", "4"],
    ];
    const address: IAutoMovieCapturePlanRequest =
      AutoMovieRenderCapture.parsePlanRequest(new URLSearchParams(pairs));
    const command: IAutoMovieCapturePlanRequest =
      AutoMovieRenderCapture.parsePlanRequest(
        AutoMovieRenderCapture.readArguments(
          pairs.flatMap(([key, value]: [string, string]): string[] => [
            `--${key}`,
            value,
          ]),
        ),
      );
    assert.deepEqual(command, address);
    assert.deepEqual([
        address.subject,
        address.sampling,
        address.events,
        address.window,
        address.views,
        address.passes,
        address.inspection.shade,
        address.sweep,
        address.margin,
        address.budget,
        address.round,
        address.compare,
        address.tolerance,
        address.inspection.marks,
        address.inspection.section,
        address.inspection.stroke,
      ],
      [
        "duel",
        { kind: "even", from: 1.5, to: 4, rate: 8 },
        [2, 3.25],
        2,
        ["front@ortho", "1,2,3:0,1,0"],
        ["clay", "depth"],
        "clay",
        "hero/*",
        0.05,
        { longest: 2576, pixels: 1176000, smallest: 240, reduction: "nearest" },
        "after",
        "before",
        2,
        ["curve/section"],
        { point: { x: 0.2, y: 0, z: 0 }, normal: { x: -1, y: 0, z: 0 } },
        4,
      ],
    );

    // 2. Every switch form.
    const switched: boolean[] = [
      AutoMovieRenderCapture.parsePlanRequest(new URLSearchParams("xray")),
      AutoMovieRenderCapture.parsePlanRequest(new URLSearchParams("xray=1")),
      AutoMovieRenderCapture.parsePlanRequest(AutoMovieRenderCapture.readArguments(["--xray"])),
      AutoMovieRenderCapture.parsePlanRequest(
        AutoMovieRenderCapture.readArguments(["--xray=1"]),
      ),
      AutoMovieRenderCapture.parsePlanRequest(
        AutoMovieRenderCapture.readArguments(["--xray", "1", "--stroke", "2"]),
      ),
    ].map(
      (request: IAutoMovieCapturePlanRequest): boolean => request.inspection.xray,
    );
    assert.deepEqual(switched, [
      true,
      true,
      true,
      true,
      true,
    ]);

    // 3. Values that start with one dash, and an empty value.
    assert.deepEqual([
        ...AutoMovieRenderCapture.readArguments([
          "--section",
          "-x:0.2",
          "--from",
          "-1",
          "--wire=",
        ]),
      ],
      [
        ["section", "-x:0.2"],
        ["from", "-1"],
        ["wire", ""],
      ],
    );

    // 4. Argument refusals.
    for (const [title, argv, fragment] of [
      ["a stray value", ["duel"], "duel"],
      ["a single-dash option", ["-x"], "-x"],
      ["an option given twice", ["--rate", "5", "--rate", "6"], "--rate"],
    ] as const)
      assert.ok(throwsError((): unknown => AutoMovieRenderCapture.readArguments(argv), fragment),
        title,
      );
  });
});

describe("finding diff", (): void => {
  /** A subject of four seconds at 10 fps, drawn 32 by 18. */
  const SUBJECT: IAutoMovieCaptureSubject = {
    name: "s",
    durationSeconds: 4,
    fps: 10,
    width: 32,
    height: 18,
    views: [],
    drawables: [],
    marks: [],
  };

  /**
   * A capture compared with an earlier round diffs the two rounds' recorded
   * findings and decides the round outcome from its errors.
   *
   * Scenarios:
   *
   * 1. An earlier confirmed error gone while its obligation is still checked at its
   *    second is `fixed`, and the outcome is `better`.
   * 2. One identity at rank 0.02 and then 0.05 is `carried` and `worse`, and the
   *    outcome is `worse`.
   * 3. A candidate at rank 0.5 that becomes confirmed at rank 0.1 is `worse`,
   *    because confidence orders before rank.
   * 4. An identity without a rank and then with rank 0.01 is `worse`, because an
   *    absent rank orders below any present one.
   * 5. A finding absent because this round deferred its obligation is `unmatched`
   *    with cause `deferred`, and the outcome is `same`, not `better`.
   * 6. A finding absent because this round sampled only another second is
   *    `unmatched` with cause `not-sampled`.
   * 7. One error fixed and another unmatched gives the outcome `same`.
   * 8. An error at a second the earlier round also checked, with no earlier finding,
   *    is `new`, and the outcome is `worse`.
   * 9. A new warning with no change in errors is listed as `new` and leaves the
   *    outcome `same`.
   * 10. Two episodes of one identity, at 1 s and 2 s with ranks 0.1 and 0.3, give one
   *     entry at the rank 0.3 observation.
   * 11. An earlier record without diagnostics gives no finding diff and names the
   *     earlier round as lacking them.
   * 12. Two observations of one identity at disjoint times are unmatched and keep
   *     both observations.
   * 13. Rechecking only the milder of two earlier episodes is unmatched.
   * 14. A real improvement is kept, but a carried error with deferred coverage
   *     prevents the round from counting as better.
   * 15. A finding at the same film second in a different occurrence gives two
   *     unmatched entries.
   * 16. A rebuilt round that covers both moments still needs the earlier round to
   *     have observed the rebuilt finding's interval.
   * 17. Equal ranks at the same checked sample leave the finding unchanged.
   * 18. A slower capture checks the same time bounds as a faster one but omits its
   *     failing sample. Carried, fixed and new classifications all need that
   *     sample, while a shared exact second and a same-grid interior sample
   *     remain comparable.
   *
   */
  test("classifies findings only over samples both rounds checked on the same clocks", async (): Promise<void> => {
    const memory: createCaptureMemory.IMemory = createCaptureMemory();
    const pixels: Uint8ClampedArray = new Uint8ClampedArray(32 * 18 * 4).fill(
      128,
    );
    async function capture(
      text: string,
      sample: ((seconds: number) => ISample) | null,
      scope: string = "shot",
      fps: number = SUBJECT.fps,
      shotSeconds?: (seconds: number) => number,
    ): Promise<IAutoMovieCaptureFindingDiff | undefined> {
      const plan: IAutoMovieCapturePlan = requireVideoValue(AutoMovieRenderCapture.plan({
        request: AutoMovieRenderCapture.parsePlanRequest(
          new URLSearchParams(text),
        ),
        subject: { ...SUBJECT, fps },
        cuts: [],
      }));
      const record: Extract<IAutoMovieCaptureRecord, { state: "complete" }> =
        await AutoMovieRenderCapture.run({
          plan,
          draw: async (
            cell: IAutoMovieCaptureCell,
          ): Promise<IAutoMovieCaptureDrawing> => ({
            picture: { width: 32, height: 18, pixels: pixels.slice() },
            labels: [],
            backend: "cpu",
            ...(sample === null
              ? {}
              : {
                  diagnostics: {
                    scope,
                    time: {
                      filmTime: cell.time.seconds,
                      ...(shotSeconds === undefined
                        ? {}
                        : {
                            shot: {
                              path: scope,
                              time: shotSeconds(cell.time.seconds),
                            },
                          }),
                    },
                    ...sample(cell.time.seconds),
                  },
                }),
          }),
          folder: await AutoMovieRenderCaptureFolder.open({
            storage: memory.storage,
            root: "out",
            round: plan.request.round,
            compare: plan.request.compare,
          }),
          revision: "r",
          match: "cell",
        }).then(requireVideoValue);
      return record.comparison?.findings;
    }
    function finding(
      key: string,
      rank?: number,
      confidence: "candidate" | "confirmed" = "confirmed",
      category: "error" | "warning" = "error",
    ): IAutoMovieInspectionDiagnostics.IFinding {
      return {
        check: "probe",
        key,
        code: `probe-${key}`,
        paths: [key],
        category,
        confidence,
        message: `probe ${key}`,
        witness: rank === undefined ? {} : { rank },
      };
    }
    function row(
      key: string,
      status: "checked" | "deferred" = "checked",
    ): IAutoMovieInspectionDiagnostics.ICoverage {
      return status === "checked"
        ? { check: "probe", key, required: true, success: true }
        : {
            check: "probe",
            key,
            required: true,
            success: false,
            type: status,
            reason: "budget",
          };
    }
    const fixed: (
      findings: IAutoMovieInspectionDiagnostics.IFinding[],
      coverage: IAutoMovieInspectionDiagnostics.ICoverage[],
    ) => (seconds: number) => ISample =
      (
        findings: IAutoMovieInspectionDiagnostics.IFinding[],
        coverage: IAutoMovieInspectionDiagnostics.ICoverage[],
      ): ((seconds: number) => ISample) =>
      (): ISample => ({ findings, coverage });
    function states(
      diff: IAutoMovieCaptureFindingDiff | undefined,
    ): [string, string[]] | null {
      return diff?.success === true
        ? [
            diff.outcome,
            diff.entries.map(
              (entry: IAutoMovieCaptureFindingDiff.IEntry): string =>
                `${entry.key}:${entry.state}${
                  entry.state === "carried"
                    ? `:${entry.change}`
                    : entry.state === "unmatched"
                      ? `:${entry.cause}`
                      : ""
                }`,
            ),
          ]
        : null;
    }

    // 1. A fixed error.
    await capture("at=1&round=f1", fixed([finding("a")], [row("a")]));
    assert.deepEqual(states(await capture("at=1&round=f2&compare=f1", fixed([], [row("a")]))),
      ["better", ["a:fixed"]],
    );

    // 2. A deeper rank.
    await capture("at=1&round=w1", fixed([finding("a", 0.02)], [row("a")]));
    assert.deepEqual(states(
        await capture(
          "at=1&round=w2&compare=w1",
          fixed([finding("a", 0.05)], [row("a")]),
        ),
      ),
      ["worse", ["a:carried:worse"]],
    );

    // 3. Confidence before rank.
    await capture(
      "at=1&round=c1",
      fixed([finding("a", 0.5, "candidate")], [row("a")]),
    );
    assert.deepEqual(states(
        await capture(
          "at=1&round=c2&compare=c1",
          fixed([finding("a", 0.1)], [row("a")]),
        ),
      ),
      ["worse", ["a:carried:worse"]],
    );

    // 4. An absent rank.
    await capture("at=1&round=n1", fixed([finding("a")], [row("a")]));
    assert.deepEqual(states(
        await capture(
          "at=1&round=n2&compare=n1",
          fixed([finding("a", 0.01)], [row("a")]),
        ),
      ),
      ["worse", ["a:carried:worse"]],
    );

    // 5. A deferred obligation.
    await capture("at=1&round=d1", fixed([finding("a")], [row("a")]));
    assert.deepEqual(states(
        await capture(
          "at=1&round=d2&compare=d1",
          fixed([], [row("a", "deferred")]),
        ),
      ),
      ["same", ["a:unmatched:deferred"]],
    );

    // 6. An unsampled second.
    await capture("at=1&round=s1", fixed([finding("a")], [row("a")]));
    assert.deepEqual(states(await capture("at=2&round=s2&compare=s1", fixed([], [row("a")]))),
      ["same", ["a:unmatched:not-sampled"]],
    );

    // 7. One fixed and one unmatched error.
    await capture(
      "at=1&round=m1",
      fixed([finding("a"), finding("b")], [row("a"), row("b")]),
    );
    assert.deepEqual(states(
        await capture(
          "at=1&round=m2&compare=m1",
          fixed([], [row("a"), row("b", "deferred")]),
        ),
      ),
      ["same", ["a:fixed", "b:unmatched:deferred"]],
    );

    // 8. A new error.
    await capture("at=1&round=e1", fixed([], [row("a")]));
    assert.deepEqual(states(
        await capture(
          "at=1&round=e2&compare=e1",
          fixed([finding("a")], [row("a")]),
        ),
      ),
      ["worse", ["a:new"]],
    );

    // 9. A new warning.
    await capture("at=1&round=v1", fixed([], [row("v")]));
    assert.deepEqual(states(
        await capture(
          "at=1&round=v2&compare=v1",
          fixed([finding("v", 0.1, "confirmed", "warning")], [row("v")]),
        ),
      ),
      ["same", ["v:new"]],
    );

    // 10. Two episodes of one identity.
    await capture(
      "at=1,2&round=p1",
      (seconds: number): ISample => ({
        findings: [finding("a", seconds === 1 ? 0.1 : 0.3)],
        coverage: [row("a")],
      }),
    );
    const split: IAutoMovieCaptureFindingDiff | undefined = await capture(
      "at=1,2&round=p2&compare=p1",
      fixed([finding("a", 0.2)], [row("a")]),
    );
    assert.deepEqual(split?.success === true
        ? split.entries.map(
            (entry: IAutoMovieCaptureFindingDiff.IEntry): unknown[] => [
              entry.state,
              entry.state === "carried" ? entry.change : null,
              entry.earlier?.finding.witness.rank,
              entry.earlier?.time.filmTime,
            ],
          )
        : null,
      [["carried", "better", 0.3, 2]],
    );

    // 11. An earlier record without diagnostics.
    await capture("at=1&round=o1", null);
    assert.deepEqual(await capture("at=1&round=o2&compare=o1", fixed([], [row("a")])),
      { success: false, lacking: ["earlier"] },
    );

    // 12. A lower rank at a different time is not a measured improvement.
    await capture("at=1&round=t1", fixed([finding("a", 0.3)], [row("a")]));
    const disjoint: IAutoMovieCaptureFindingDiff | undefined = await capture(
      "at=2&round=t2&compare=t1",
      fixed([finding("a", 0.1)], [row("a")]),
    );
    assert.deepEqual(states(disjoint),
      ["same", ["a:unmatched:not-sampled"]],
    );
    const unmatched: IAutoMovieCaptureFindingDiff.IEntry | undefined =
      disjoint?.success === true ? disjoint.entries[0] : undefined;
    assert.deepEqual([unmatched?.earlier?.time.filmTime, unmatched?.current?.time.filmTime],
      [1, 2],
    );

    // 13. A common sample cannot establish what happened at an omitted episode.
    const partial: IAutoMovieCaptureFindingDiff | undefined = await capture(
      "at=1&round=p3&compare=p1",
      fixed([finding("a", 0.05)], [row("a")]),
    );
    assert.deepEqual(states(partial),
      ["same", ["a:unmatched:not-sampled"]],
    );
    const omittedWorst: IAutoMovieCaptureFindingDiff.IEntry | undefined =
      partial?.success === true ? partial.entries[0] : undefined;
    assert.deepEqual(omittedWorst?.earlier?.time.filmTime,
      2,
    );

    // 14. Returning a finding in a deferred sample does not check its obligation.
    await capture(
      "at=1&round=q1",
      fixed([finding("a", 0.3), finding("b", 0.3)], [row("a"), row("b")]),
    );
    assert.deepEqual(states(
        await capture(
          "at=1&round=q2&compare=q1",
          fixed(
            [finding("a", 0.1), finding("b", 0.1)],
            [row("a"), row("b", "deferred")],
          ),
        ),
      ),
      ["same", ["a:carried:better", "b:unmatched:deferred"]],
    );

    // 15. Equal film seconds in different occurrences cannot establish coverage.
    assert.deepEqual(states(
        await capture(
          "at=1&round=t3&compare=t1",
          fixed([finding("a", 0.1)], [row("a")]),
          "another-shot",
        ),
      ),
      ["same", ["a:unmatched:not-sampled", "a:unmatched:not-sampled"]],
    );

    // 16. The old round must also cover the moments this round observed.
    assert.deepEqual(states(
        await capture(
          "at=1,2&round=t4&compare=t1",
          (seconds: number): ISample => ({
            findings: seconds === 2 ? [finding("a", 0.1)] : [],
            coverage: [row("a")],
          }),
        ),
      ),
      ["same", ["a:unmatched:not-sampled"]],
    );

    // 17. The same checked rank does not change the round.
    assert.deepEqual(states(
        await capture(
          "at=1&round=t5&compare=t1",
          fixed([finding("a", 0.3)], [row("a")]),
        ),
      ),
      ["same", ["a:carried:same"]],
    );

    // 18. Equal elapsed bounds can enclose different sampled frames.
    const dense: string = "at=0,0.1,0.2,0.3,0.4,0.5,0.6,0.7,0.8,0.9,1";
    const sparse: string = "at=0,0.5,1";
    function atTenth(seconds: number): ISample {
      return {
        findings: seconds === 0.1 ? [finding("a", 9)] : [],
        coverage: [row("a")],
      };
    }
    await capture(`${dense}&round=g1`, atTenth);
    const carriedAcrossGrids: IAutoMovieCaptureFindingDiff | undefined =
      await capture(
        `${sparse}&round=g2&compare=g1`,
        (seconds: number): ISample => ({
          findings: seconds === 0.5 ? [finding("a", 1)] : [],
          coverage: [row("a")],
        }),
        "shot",
        2,
      );
    const fixedAcrossGrids: IAutoMovieCaptureFindingDiff | undefined =
      await capture(
        `${sparse}&round=g3&compare=g1`,
        fixed([], [row("a")]),
        "shot",
        2,
      );
    const newAcrossGrids: IAutoMovieCaptureFindingDiff | undefined =
      await capture(`${dense}&round=g4&compare=g3`, atTenth);
    assert.deepEqual([carriedAcrossGrids, fixedAcrossGrids, newAcrossGrids].map(states),
      Array.from({ length: 3 }, (): [string, string[]] => [
        "same",
        ["a:unmatched:not-sampled"],
      ]),
    );
    assert.deepEqual(states(
        await capture(`${dense}&round=g5&compare=g1`, fixed([], [row("a")])),
      ),
      ["better", ["a:fixed"]],
    );
    await capture("at=0.5&round=g6", fixed([finding("a", 2)], [row("a")]));
    assert.deepEqual(states(
        await capture(
          "at=0.5&round=g7&compare=g6",
          fixed([], [row("a")]),
          "shot",
          2,
        ),
      ),
      ["better", ["a:fixed"]],
    );

    function shotTime(seconds: number): number {
      return seconds;
    }
    await capture(
      "at=1&round=k1",
      fixed([finding("a", 5)], [row("a")]),
      "shot",
      2,
      shotTime,
    );
    async function rebuilt(
      round: string,
      shotSeconds: (seconds: number) => number,
    ): Promise<IAutoMovieCaptureFindingDiff | undefined> {
      return capture(
        `at=0.5,1,1.5&round=${round}&compare=k1`,
        fixed([], [row("a")]),
        "shot",
        2,
        shotSeconds,
      );
    }
    assert.deepEqual([
        await rebuilt("k2", (seconds: number): number => seconds + 0.25),
        await rebuilt("k3", (seconds: number): number =>
          seconds === 1 ? 1.25 : seconds,
        ),
        await rebuilt("k4", shotTime),
      ].map(states),
      [
        ["same", ["a:unmatched:not-sampled"]],
        ["same", ["a:unmatched:not-sampled"]],
        ["better", ["a:fixed"]],
      ],
    );

    const unclockedPath: string = "out/rounds/k4/record.json";
    const unclocked: Extract<IAutoMovieCaptureRecord, { state: "complete" }> =
      JSON.parse(memory.text(unclockedPath));
    await memory.storage.writeFile(
      unclockedPath,
      JSON.stringify({
        ...unclocked,
        diagnostics: {
          ...unclocked.diagnostics,
          coverage: unclocked.diagnostics?.coverage.map((range) => ({
            ...range,
            sampledShotClock: undefined,
          })),
        },
      }),
    );
    async function atUnclocked(
      seconds: string,
      round: string,
    ): Promise<IAutoMovieCaptureFindingDiff | undefined> {
      return capture(
        `at=${seconds}&round=${round}&compare=k4`,
        fixed([finding("a", 5)], [row("a")]),
        "shot",
        2,
        shotTime,
      );
    }
    assert.deepEqual([await atUnclocked("1", "k5"), await atUnclocked("0.5", "k6")].map(states),
      [
        ["same", ["a:unmatched:not-sampled"]],
        ["worse", ["a:new"]],
      ],
    );

    const addressed: IAutoMovieInspectionDiagnostics.IFinding = {
      ...finding("a", 1),
      witness: {
        rank: 1,
        time: {
          filmTime: 1,
          outputFrame: 2,
          shot: { path: "shot", time: 1 },
        },
      },
    };
    function layered(seconds: number): ISample {
      return {
        findings: [seconds === 1 ? addressed : finding("a", 9)],
        coverage: [row("a")],
      };
    }
    await capture("at=0.5,1,1.5&round=l1", layered, "shot", 2);
    const filmOnly: IAutoMovieCaptureFindingDiff | undefined = await capture(
      "at=0.5,1,1.5&round=l2&compare=l1",
      fixed([], [row("a")]),
      "shot",
      2,
    );
    await capture("at=0.5,1,1.5&round=l3", layered, "shot", 2, shotTime);
    const sourceAligned: IAutoMovieCaptureFindingDiff | undefined = await capture(
      "at=0.5,1,1.5&round=l4&compare=l3",
      fixed([], [row("a")]),
      "shot",
      2,
      shotTime,
    );
    assert.deepEqual([filmOnly, sourceAligned].map(states),
      [
        ["same", ["a:unmatched:not-sampled"]],
        ["better", ["a:fixed"]],
      ],
    );
  });

  /** What one sample reports: its findings and the coverage of its obligations. */
  type ISample = Pick<IAutoMovieInspectionDiagnostics, "findings" | "coverage">;
});

describe("run order", (): void => {
  /** A subject of three seconds at 10 fps, drawn 64 by 36. */
  const SUBJECT: IAutoMovieCaptureSubject = {
    name: "duel",
    durationSeconds: 3,
    fps: 10,
    width: 64,
    height: 36,
    views: [],
    drawables: [
      { path: "hero/arm", min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 1, z: 1 } },
      {
        path: "hero/torso",
        min: { x: 1, y: 0, z: 0 },
        max: { x: 2, y: 1, z: 1 },
      },
    ],
    marks: [],
  };

  /**
   * A whole capture against an in-memory storage and a recording draw function
   * writes every planned file, in the order the folder states, and nothing
   * outside its root.
   *
   * Scenarios:
   *
   * 1. Two seconds through one view draw two cells in plan order; the storage sees:
   *    create and list the folder, the `running` record, both stills, the sheet,
   *    the `complete` record, and no other call.
   * 2. Every path touched lies under the root.
   * 3. The record lists the subject, the revision, the request as text, one drawn
   *    row per cell with its file, sheet position, backend, camera, the view text
   *    that repeats it and the pattern resolutions the draw stated, the sheet,
   *    and every file written including itself.
   * 4. Each row's hash is the hash of the still decoded from its file; the label the
   *    draw anchored at (40, 20) is stamped there, and the one anchored at (62,
   *    34), whose 7 by 9 box would leave the 64 by 36 still, is moved inside it
   *    to (57, 27).
   * 5. A second capture into the same root replaces the first's stills, leaving only
   *    its own files and the record.
   * 6. A folder opened for another round than the plan's is refused before anything
   *    is written.
   * 7. A capture without diagnostics omits the audit. A sweep groups repeated
   *    diagnostic samples in film order, retains the off-grid clock and makes no
   *    claim about the full delivery schedule.
   *
   */
  test("writes every still, sheet and record in order under the round's root", async (): Promise<void> => {
    const memory: createCaptureMemory.IMemory = createCaptureMemory();
    function plan(text: string): IAutoMovieCapturePlan {
      return requireVideoValue(AutoMovieRenderCapture.plan({
        request: AutoMovieRenderCapture.parsePlanRequest(
          new URLSearchParams(text),
        ),
        subject: SUBJECT,
        cuts: [],
      }));
    }
    const drawn: string[] = [];
    async function draw(
      cell: IAutoMovieCaptureCell,
    ): Promise<IAutoMovieCaptureDrawing> {
      drawn.push(cell.name);
      const pixels: Uint8ClampedArray = new Uint8ClampedArray(64 * 36 * 4);
      for (let offset: number = 0; offset < pixels.length; offset += 4)
        pixels.set([40 * (cell.index + 1), 200, 120, 255], offset);
      return {
        picture: { width: 64, height: 36, pixels },
        labels: [
          { text: "a", x: 40, y: 20 },
          { text: "b", x: 62, y: 34 },
        ],
        backend: "memory",
        resolved: [{ role: "parts", pattern: "hero", paths: ["hero"], count: 2 }],
        camera: "0,1,4:0,1,0",
        repeat: "0,1,4:0,1,0@ortho=0.01",
      };
    }
    async function capture(
      text: string,
      drawCell: typeof draw = draw,
    ): Promise<Extract<IAutoMovieCaptureRecord, { state: "complete" }>> {
      const planned: IAutoMovieCapturePlan = plan(text);
      return AutoMovieRenderCapture.run({
        plan: planned,
        draw: drawCell,
        folder: await AutoMovieRenderCaptureFolder.open({
          storage: memory.storage,
          root: "out/duel",
          round: planned.request.round,
          compare: planned.request.compare,
        }),
        revision: "abc123",
        match: "cell",
      }).then(requireVideoValue);
    }

    // 1. The order of calls.
    const record: Extract<IAutoMovieCaptureRecord, { state: "complete" }> =
      await capture("at=1,2&subject=duel");
    assert.deepEqual(drawn, [
      "t001.000-film-beauty",
      "t002.000-film-beauty",
    ]);
    assert.deepEqual(memory.log, [
      "mkdir out/duel",
      "readdir out/duel",
      "writeFile out/duel/record.json",
      "writeFile out/duel/t001.000-film-beauty.png",
      "writeFile out/duel/t002.000-film-beauty.png",
      "writeFile out/duel/sheet-001.png",
      "writeFile out/duel/record.json",
    ]);

    // 2. Nothing outside the root.
    assert.ok(memory.log.every((call: string): boolean =>
        /^\w+ out\/duel(\/|$)/u.test(call),
      ),
    );

    // 3. The record.
    assert.deepEqual([
        record.state,
        record.subject,
        record.revision,
        record.request,
        record.sheets,
        record.files,
        record.rows.map((row: IAutoMovieCaptureCellRecord): unknown[] => [
          row.name,
          row.success ? "drawn" : "failed",
          row.sheet,
          row.row,
          row.column,
          row.success
            ? [row.file, row.backend, row.camera, row.repeat, row.resolved]
            : null,
        ]),
      ],
      [
        "complete",
        { name: "duel", durationSeconds: 3, fps: 10, width: 64, height: 36 },
        "abc123",
        [
          ["subject", "duel"],
          ["at", "1,2"],
        ],
        ["sheet-001.png"],
        [
          "t001.000-film-beauty.png",
          "t002.000-film-beauty.png",
          "sheet-001.png",
          "record.json",
        ],
        [
          [
            "t001.000-film-beauty",
            "drawn",
            "sheet-001.png",
            0,
            0,
            [
              "t001.000-film-beauty.png",
              "memory",
              "0,1,4:0,1,0",
              "0,1,4:0,1,0@ortho=0.01",
              [{ role: "parts", pattern: "hero", paths: ["hero"], count: 2 }],
            ],
          ],
          [
            "t002.000-film-beauty",
            "drawn",
            "sheet-001.png",
            0,
            1,
            [
              "t002.000-film-beauty.png",
              "memory",
              "0,1,4:0,1,0",
              "0,1,4:0,1,0@ortho=0.01",
              [{ role: "parts", pattern: "hero", paths: ["hero"], count: 2 }],
            ],
          ],
        ],
      ],
    );
    assert.deepEqual(JSON.parse(memory.text("out/duel/record.json")),
      JSON.parse(JSON.stringify(record)),
    );

    // 4. Hashes and labels.
    for (const row of record.rows) {
      if (!row.success) continue;
      const still: IAutoMovieRasterImage =
        await AutoMovieRenderPicture.decodeRasterPng(
          memory.files.get(`out/duel/${row.file}`)!,
        );
      assert.deepEqual(row.hash,
        AutoMovieRenderPicture.hashRasterImage(still),
      );
      function at(x: number, y: number): number[] {
        return Array.from(
          still.pixels.subarray((y * 64 + x) * 4, (y * 64 + x) * 4 + 3),
        );
      }
      assert.deepEqual([at(40, 20), at(57, 27), at(56, 27)[1]],
        [[16, 16, 16], [16, 16, 16], 200],
      );
    }

    // 5. A second capture replaces the first.
    await capture("at=0.5");
    assert.deepEqual([...memory.files.keys()].sort((a: string, b: string): number =>
        a < b ? -1 : a > b ? 1 : 0,
      ),
      [
        "out/duel/record.json",
        "out/duel/sheet-001.png",
        "out/duel/t000.500-film-beauty.png",
      ],
    );

    // 6. A folder opened for another round.
    const before: number = memory.log.length;
    let refused: boolean = false;
    try {
      await AutoMovieRenderCapture.run({
        plan: plan("at=1&round=r2"),
        draw,
        folder: await AutoMovieRenderCaptureFolder.open({
          storage: memory.storage,
          root: "out/duel",
          round: null,
          compare: null,
        }),
        revision: "abc123",
        match: "cell",
      });
    } catch (error) {
      refused = error instanceof Error && error.message.includes("r2");
    }
    assert.ok(refused);
    assert.ok(memory.log
        .slice(before)
        .every((call: string): boolean => !call.startsWith("writeFile")),
    );

    // 7. A selection sweep returns to the same instants for each selection.
    assert.ok(!("diagnostics" in record),
    );
    const inspected: Extract<IAutoMovieCaptureRecord, { state: "complete" }> =
      await capture(
        "at=0.55,0.6&sweep=hero/*&margin=0",
        async (
          cell: IAutoMovieCaptureCell,
        ): Promise<IAutoMovieCaptureDrawing> => ({
          ...(await draw(cell)),
          diagnostics: {
            scope: "shot/duel",
            time: { filmTime: cell.time.seconds },
            findings: [],
            coverage: [
              {
                check: "collision",
                key: "hero/prop",
                required: true,
                success: true,
              },
            ],
          },
        }),
      );
    const audit: IAutoMovieInspectionDiagnostics.IAudit = inspected.diagnostics!;
    assert.deepEqual([
        inspected.rows.length,
        audit.observedOutputFrames,
        audit.coverage.map(
          (range: IAutoMovieInspectionDiagnostics.ICoverageRange): number =>
            range.samples,
        ),
      ],
      [8, 1, [1, 1]],
    );
    assert.ok(nclose(audit.coverage[0]!.first.filmTime, 0.55) &&
        audit.coverage[0]!.first.outputFrame === undefined &&
        nclose(audit.coverage[1]!.first.filmTime, 0.6) &&
        audit.coverage[1]!.first.outputFrame === 6 &&
        audit.expectedOutputFrames === undefined &&
        !audit.unresolvedRequiredCoverage,
    );
    assert.deepEqual(JSON.parse(memory.text("out/duel/record.json")).diagnostics,
      JSON.parse(JSON.stringify(audit)),
    );
  });
});

describe("failed cells", (): void => {
  /**
   * A cell the host cannot draw stays in the capture: its record row gives the
   * cause, the sheet shows a marked cell in its place, and the run goes on to the
   * next cell.
   *
   * Scenarios:
   *
   * 1. Of three cells, the second's draw throws and the third's returns 32 by 18
   *    pixels for a 64 by 36 subject; the first and the run's sheet and record
   *    are written, and the other two have no still.
   * 2. The rows are drawn, failed with the thrown message, and failed with a cause
   *    naming both rasters, in plan order and on their sheet positions.
   * 3. The sheet, three 64 by 36 cells with a two-line 15 px caption strip under
   *    each, since a caption with " not drawn" wraps at 15 characters, is 192 by
   *    51; its second and third cells are the marked colour (96, 16, 16) and its
   *    first is the drawn still.
   * 4. The record's file list holds only files that exist.
   *
   */
  test("records a failed cell and marks it on the sheet without stopping the run", async (): Promise<void> => {
    const memory: createCaptureMemory.IMemory = createCaptureMemory();
    const plan: IAutoMovieCapturePlan = requireVideoValue(AutoMovieRenderCapture.plan({
      request: AutoMovieRenderCapture.parsePlanRequest(
        new URLSearchParams("at=0.5,1,1.5"),
      ),
      subject: {
        name: "s",
        durationSeconds: 2,
        fps: 10,
        width: 64,
        height: 36,
        views: [],
        drawables: [],
        marks: [],
      },
      cuts: [],
    }));
    function fill(width: number, height: number): IAutoMovieRasterImage {
      const pixels: Uint8ClampedArray = new Uint8ClampedArray(width * height * 4);
      for (let offset: number = 0; offset < pixels.length; offset += 4)
        pixels.set([10, 220, 30, 255], offset);
      return { width, height, pixels };
    }
    async function draw(
      cell: IAutoMovieCaptureCell,
    ): Promise<IAutoMovieCaptureDrawing> {
      if (cell.index === 1) throw new Error("the lamp is missing");
      return {
        picture: cell.index === 2 ? fill(32, 18) : fill(64, 36),
        labels: [],
      };
    }

    // 1. The run continues past both failures.
    const record: Extract<IAutoMovieCaptureRecord, { state: "complete" }> =
      await AutoMovieRenderCapture.run({
        plan,
        draw,
        folder: await AutoMovieRenderCaptureFolder.open({
          storage: memory.storage,
          root: "out",
          round: null,
          compare: null,
        }),
        revision: "r",
        match: "cell",
      }).then(requireVideoValue);
    assert.deepEqual([...memory.files.keys()].sort((a: string, b: string): number =>
        a < b ? -1 : a > b ? 1 : 0,
      ),
      ["out/record.json", "out/sheet-001.png", "out/t000.500-film-beauty.png"],
    );

    // 2. Rows with causes.
    assert.deepEqual(record.rows.map((row: IAutoMovieCaptureCellRecord): unknown[] => [
        row.success ? "drawn" : "failed",
        !row.success ? row.cause : row.file,
        row.column,
        row.success ? row.backend : "no backend",
      ]),
      [
        ["drawn", "t000.500-film-beauty.png", 0, null],
        ["failed", "the lamp is missing", 1, "no backend"],
        [
          "failed",
          "the draw returned 32x18 pixels where the subject is 64x36",
          2,
          "no backend",
        ],
      ],
    );

    // 3. Marked cells on the sheet.
    const sheet: IAutoMovieRasterImage =
      await AutoMovieRenderPicture.decodeRasterPng(
        memory.files.get("out/sheet-001.png")!,
      );
    function at(x: number, y: number): number[] {
      return Array.from(
        sheet.pixels.subarray(
          (y * sheet.width + x) * 4,
          (y * sheet.width + x) * 4 + 3,
        ),
      );
    }
    assert.deepEqual([sheet.width, sheet.height, at(60, 30), at(124, 30), at(188, 30)],
      [192, 51, [10, 220, 30], [96, 16, 16], [96, 16, 16]],
    );

    // 4. The file list.
    assert.deepEqual(record.files, [
      "t000.500-film-beauty.png",
      "sheet-001.png",
      "record.json",
    ]);
  });
});

describe("graphics plate", (): void => {
  /**
   * The graphics plate is planned as a pass and written as an RGBA PNG that keeps
   * its straight alpha.
   *
   * Scenarios:
   *
   * 1. Planning the `beauty` and `graphics` passes lists a `graphics` output.
   * 2. A plate raster with one opaque red pixel and one fully transparent pixel,
   *    written with alpha, decodes with PNG colour type 6 and the same four
   *    channels per pixel.
   * 3. A capture of the `beauty` and `graphics` passes whose draw returns that
   *    raster writes the graphics still with colour type 6 and the raster's four
   *    channels, and the beauty still with colour type 2.
   *
   */
  test("writes a graphics plate with alpha beside an opaque beauty still", async (): Promise<void> => {
    const outputs: IAutoMovieGuidePassOutput[] = planGuidePassOutputs({
      frameDir: "frames",
      frameCount: 2,
      passes: ["beauty", "graphics"],
    });
    assert.ok(outputs.some(
        (output: IAutoMovieGuidePassOutput): boolean =>
          output.pass === "graphics",
      ),
    );

    const plate: IAutoMovieRasterImage = {
      width: 2,
      height: 1,
      pixels: new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 0, 0]),
    };
    const bytes: Uint8Array = await AutoMovieRenderPicture.encodeRasterPng(
      plate,
      {
        alpha: true,
      },
    );
    assert.deepEqual(bytes[25], 6);
    const decoded: IAutoMovieRasterImage =
      await AutoMovieRenderPicture.decodeRasterPng(bytes);
    assert.deepEqual(Array.from(decoded.pixels),
      [255, 0, 0, 255, 0, 0, 0, 0],
    );

    // 3. The capture writes the graphics still with its alpha and beauty without.
    const memory: createCaptureMemory.IMemory = createCaptureMemory();
    const subject: IAutoMovieCaptureSubject = {
      name: "plate",
      durationSeconds: 1,
      fps: 10,
      width: 2,
      height: 1,
      views: [],
      drawables: [],
      marks: [],
    };
    const plan: IAutoMovieCapturePlan = requireVideoValue(AutoMovieRenderCapture.plan({
      request: AutoMovieRenderCapture.parsePlanRequest(
        new URLSearchParams("at=0&passes=beauty,graphics"),
      ),
      subject,
      cuts: [],
    }));
    await AutoMovieRenderCapture.run({
      plan,
      draw: async (): Promise<IAutoMovieCaptureDrawing> => ({
        picture: { ...plate, pixels: plate.pixels.slice() },
        labels: [],
        backend: "cpu",
      }),
      folder: await AutoMovieRenderCaptureFolder.open({
        storage: memory.storage,
        root: "out",
        round: plan.request.round,
        compare: plan.request.compare,
      }),
      revision: "r",
      match: "cell",
    }).then(requireVideoValue);
    function still(pass: string): Uint8Array {
      return [...memory.files].find(([path]: [string, Uint8Array]): boolean =>
        path.endsWith(`-${pass}.png`),
      )![1];
    }
    assert.deepEqual([
        still("graphics")[25],
        Array.from(
          (await AutoMovieRenderPicture.decodeRasterPng(still("graphics")))
            .pixels,
        ),
        still("beauty")[25],
      ],
      [6, [255, 0, 0, 255, 0, 0, 0, 0], 2],
    );
  });
});

describe("video pairing", (): void => {
  /** A source of two seconds at 10 fps, drawn 16 by 9. */
  const SOURCE: IAutoMovieCaptureSubject = {
    name: "clip",
    durationSeconds: 2,
    fps: 10,
    width: 16,
    height: 9,
    views: [],
    drawables: [],
    marks: [],
  };

  /**
   * A video file is captured from its own frames through the injected process
   * runner, around its detected cuts, and paired second by second with the stills
   * its source drew, a missing second staying as an unmatched cell with its
   * cause.
   *
   * Scenarios:
   *
   * 1. A recording runner sees exactly two FFmpeg runs, the scene-cut detection and
   *    then one frame extraction, and nothing else is launched.
   * 2. A file whose report holds one cut at 1.0 s plans the frames within the window
   *    around it beside the even samples, records the cut with its score and
   *    threshold, and captions each still by frame and second.
   * 3. A file of the source's length, captured as a round compared against the
   *    source's round, pairs one cell per planned second side by side, because
   *    the file's stills come from FFmpeg and the source's from another backend.
   * 4. A file shorter than its stated duration leaves the missing frames as failed
   *    cells naming the frame, and the pairing reports those seconds unmatched
   *    with that cause.
   * 5. Two captures of the same file share a backend, so they pair as differences
   *    with no changed pixel.
   * 6. A file with no cut records zero cuts at the threshold used and plans no cut
   *    window.
   * 7. A request with views, passes or an inspection is refused before anything
   *    runs.
   * 8. A source with beauty and depth at the same second pairs file beauty side by
   *    side with source beauty in either pass order; its depth cell stays
   *    unmatched. A source with only depth gives no pair at that second.
   *
   */
  test("pairs file video frames with source stills by time and refuses an unpairable request", async (): Promise<void> => {
    const memory: createCaptureMemory.IMemory = createCaptureMemory();
    const calls: string[][] = [];

    // A runner that does what FFmpeg would: print the cuts, or write the selected frames the file holds.
    const runner: (
      report: string,
      held: number,
    ) => (args: readonly string[]) => Promise<void> =
      (
        report: string,
        held: number,
      ): ((args: readonly string[]) => Promise<void>) =>
      async (args: readonly string[]): Promise<void> => {
        calls.push([...args]);
        const filter: string = args[args.indexOf("-vf") + 1]!;
        if (filter.startsWith("scdet")) {
          await memory.storage.writeFile(filter.split("file=")[1]!, report);
          return;
        }
        const terms: string[] = /select='(.*)'/u.exec(filter)![1]!.split("+");
        const selected: number[] = [];
        for (let n: number = 0; n < held; n++)
          if (
            terms.some((term: string): boolean => {
              const values: number[] = term
                .replace(/[a-z()]/gu, "")
                .split(",")
                .slice(1)
                .map(Number);
              return term.startsWith("eq")
                ? n === values[0]
                : n >= values[0]! && n <= values[1]!;
            })
          )
            selected.push(n);
        const pattern: string = args.at(-1)!;
        for (const [k, n] of selected.entries())
          await memory.storage.writeFile(
            pattern.replace("%05d", String(k).padStart(5, "0")),
            await AutoMovieRenderPicture.encodeRasterPng(flat(n * 10)),
          );
      };
    function request(
      text: string,
    ): ReturnType<typeof AutoMovieRenderCapture.parsePlanRequest> {
      return AutoMovieRenderCapture.parsePlanRequest(new URLSearchParams(text));
    }
    function video(
      text: string,
      report: string,
      held: number,
    ): Promise<Extract<IAutoMovieCaptureRecord, { state: "complete" }>> {
      return AutoMovieRenderCapture.runVideo({
        file: "clip.mp4",
        subject: SOURCE,
        request: request(text),
        storage: memory.storage,
        root: "out",
        run: runner(report, held),
        revision: "r",
      }).then(requireVideoValue);
    }

    /** Write a round that draws the source in a different backend. */
    async function source(text: string): Promise<void> {
      const plan: IAutoMovieCapturePlan = requireVideoValue(AutoMovieRenderCapture.plan({
        request: request(text),
        subject: SOURCE,
        cuts: [],
      }));
      await AutoMovieRenderCapture.run({
        plan,
        folder: await AutoMovieRenderCaptureFolder.open({
          storage: memory.storage,
          root: "out",
          round: plan.request.round,
          compare: null,
        }),
        revision: "r",
        match: "cell",
        draw: async (
          cell: IAutoMovieCaptureCell,
        ): Promise<IAutoMovieCaptureDrawing> => ({
          picture: flat(cell.time.frame! * 10),
          labels: [],
          backend: "swiftshader",
        }),
      }).then(requireVideoValue);
    }
    await source("rate=2&round=source");

    // 1 and 2. Two runs, frames around the cut, the cut recorded.
    const cutReport: string =
      "frame:10 pts:10 pts_time:1\nlavfi.scd.score=37.5\nlavfi.scd.time=1\n";
    const full: Extract<IAutoMovieCaptureRecord, { state: "complete" }> =
      await video("rate=2&window=1&round=file&compare=source", cutReport, 20);
    assert.deepEqual(calls.map(
        (args: string[]): string => args[args.indexOf("-vf") + 1]!.split("=")[0]!,
      ),
      ["scdet", "select"],
    );
    assert.deepEqual(full.rows.map(
        (row: IAutoMovieCaptureCellRecord): number | null => row.time.frame,
      ),
      [0, 5, 9, 10, 11, 15],
    );
    assert.deepEqual(full.video, {
      file: "clip.mp4",
      threshold: 10,
      cuts: [{ seconds: 1, score: 37.5 }],
    });

    // 3. One side-by-side pair per planned second the source holds; the cut frames the source lacks are unmatched.
    assert.deepEqual(full.comparison!.entries.map(
        (entry: IAutoMovieCaptureCellComparison): string =>
          entry.state === "paired"
            ? `${entry.current} ${entry.mode}`
            : `${entry.current} unmatched`,
      ),
      [
        "t000.000-file-beauty side-by-side",
        "t000.500-file-beauty side-by-side",
        "t000.900-file-beauty unmatched",
        "t001.000-file-beauty side-by-side",
        "t001.100-file-beauty unmatched",
        "t001.500-file-beauty side-by-side",
      ],
    );

    // 4. A shorter file.
    const short: Extract<IAutoMovieCaptureRecord, { state: "complete" }> =
      await video("rate=2&round=short&compare=source", "", 12);
    assert.deepEqual(short.comparison!.entries.map(
        (entry: IAutoMovieCaptureCellComparison): string =>
          entry.state === "paired" ? entry.mode : entry.cause,
      ),
      [
        "side-by-side",
        "side-by-side",
        "side-by-side",
        "this capture did not draw it: clip.mp4 has no frame 15: ENOENT: no such file out/rounds/short/s00003.png",
      ],
    );

    // 5. File against file.
    const again: Extract<IAutoMovieCaptureRecord, { state: "complete" }> =
      await video("rate=2&window=1&round=again&compare=file", cutReport, 20);
    assert.ok(again.comparison!.entries.every(
        (entry: IAutoMovieCaptureCellComparison): boolean =>
          entry.state === "paired" &&
          entry.mode === "difference" &&
          entry.changed === 0,
      ),
    );

    // 6. No cut.
    assert.deepEqual([short.video, short.windows],
      [{ file: "clip.mp4", threshold: 10, cuts: [] }, []],
    );

    // 7. A request a file cannot honour.
    const before: number = calls.length;
    for (const text of [
      "views=front",
      "passes=clay,depth",
      "marks=curve/**",
      "at=0.05",
    ])
      await assert.rejects((): Promise<unknown> => video(text, "", 20), Error,
      );
    assert.deepEqual(calls.length,
      before,
    );

    // 8. File beauty can compare to source beauty, with or without another pass beside it.
    for (const [round, passes] of [
      ["beauty-first", "beauty,depth"],
      ["depth-first", "depth,beauty"],
    ]) {
      await source(`at=1&round=${round}&passes=${passes}`);
      const compared: Extract<IAutoMovieCaptureRecord, { state: "complete" }> =
        await video(`at=1&round=file-${round}&compare=${round}`, "", 20);
      assert.deepEqual(compared.comparison!.entries.map(pair),
        [
          ["side-by-side", "t001.000-file-beauty", "t001.000-film-beauty"],
          ["unmatched", null, "t001.000-film-depth"],
        ],
      );
    }
    await source("at=1&round=depth-only&passes=depth");
    const incompatible: Extract<IAutoMovieCaptureRecord, { state: "complete" }> =
      await video("at=1&round=file-depth-only&compare=depth-only", "", 20);
    assert.deepEqual(incompatible.comparison!.entries.map(pair),
      [
        ["unmatched", "t001.000-file-beauty", null],
        ["unmatched", null, "t001.000-film-depth"],
      ],
    );
  });

  /** A flat 16 by 9 picture of one shade. */
  function flat(shade: number): IAutoMovieRasterImage {
    const pixels: Uint8ClampedArray = new Uint8ClampedArray(16 * 9 * 4);
    for (let offset: number = 0; offset < pixels.length; offset += 4)
      pixels.set([shade, shade, shade, 255], offset);
    return { width: 16, height: 9, pixels };
  }

  /** The comparison mode and both cell names, leaving causes to the round test. */
  function pair(
    entry: IAutoMovieCaptureCellComparison,
  ): [string, string | null, string | null] {
    return [
      entry.state === "paired" ? entry.mode : entry.state,
      entry.current,
      entry.earlier,
    ];
  }
});
