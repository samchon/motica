import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEnginePicture } from "@automovie/engine";
import type {
  IAutoMovieCaptureCell,
  IAutoMovieCaptureCellRecord,
  IAutoMovieCaptureCompleteRecord,
  IAutoMovieCaptureDrawing,
  IAutoMovieCapturePlan,
  IAutoMovieCaptureSubject,
  IAutoMovieInspectionCamera,
  IAutoMovieInspectionTrail,
  IAutoMoviePlaybackEvent,
  IAutoMovieRetainedWorldRootComparison as Root,
} from "@automovie/interface";

import { createCaptureMemory } from "../test/render/capture/createCaptureMemory";
import { createCaptureFolderPort } from "../capture-evidence/createCaptureFolderPort";
import type { ICaptureFolder } from "../capture-evidence/ICaptureFolder";
import { openCaptureFolder } from "../capture-evidence/openCaptureFolder";
import { compareWorldRoots } from "./compareWorldRoots";
import { parseCapturePlanRequest } from "./parseCapturePlanRequest";
import { planRenderCapture } from "./planRenderCapture";
import { run } from "./run";
import { requireVideoValue } from "../test/requireVideoValue";

type CompareResult = Awaited<ReturnType<typeof compareWorldRoots>>;

interface ICapture {
  readonly name: string;
  readonly second: number;
  readonly position: number;
  readonly role?: string;
  readonly frame?: string;
  readonly crop?: number;
  readonly cue?: IAutoMoviePlaybackEvent;
  readonly samples?: number;
  readonly withoutSeal?: boolean;
  readonly movedDuringCapture?: boolean;
}

type ICase = readonly [Root.IInput, Root.IRefusal];

function near(actual: number | undefined, expected: number): boolean {
  return actual !== undefined && Math.abs(actual - expected) <= 1e-12;
}

function text(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

function sha256(bytes: Uint8Array): string {
  return AutoMovieEnginePicture.digestAutoMovieBytes(bytes).slice("sha256:".length);
}

/** The played contact of one entry at a film and a shot second. */
function event(entry: number, globalTime: number, shotTime: number): IAutoMoviePlaybackEvent {
  return {
    id: "contact",
    entry,
    shot: "played-shot",
    shotTime,
    globalTime,
    time: shotTime,
    kind: "attach",
    source: "scriptedCue",
    actor: "actor",
    target: "actor",
    object: null,
    point: null,
    actionIndex: 0,
    reaction: null,
  };
}

/**
 * Capture one still of the `hero` root at `position` metres along x, sealed
 * by a source manifest, and give the retained comparison input of that cell.
 */
async function capture(props: ICapture): Promise<Root.IInput> {
  const memory: createCaptureMemory.IMemory = createCaptureMemory();
  const cue: IAutoMoviePlaybackEvent | undefined = props.cue;
  const subject: IAutoMovieCaptureSubject = {
    name: "played-root",
    fps: 24,
    durationSeconds: 3,
    width: 64,
    height: 36,
    views: [],
    drawables: [],
    marks: [],
    ...(cue === undefined ? {} : { playedCues: [event(0, 0.25, 0.125), cue] }),
  };
  const plan: IAutoMovieCapturePlan = requireVideoValue(planRenderCapture({
    request: parseCapturePlanRequest(
      new URLSearchParams(
        cue === undefined ? `at=${props.second}&trail=hero` : `cue=${cue.id}&entry=${cue.entry}&trail=hero`,
      ),
    ),
    subject,
    cuts: [],
  }));
  const authored: Uint8Array = text(props.name);
  const beforeSha256: string = sha256(authored);
  const source: Root.ISource = {
    role: props.role ?? "runner",
    entity: "actor",
    rootPath: "hero",
    worldFrameSha256: sha256(
      text(props.frame ?? "world origin at stage centre: positive x right, y up, z depth, metres"),
    ),
    manifestSha256: sha256(text(JSON.stringify([["scene.ts", beforeSha256]]))),
  };
  const folder: ICaptureFolder = await openCaptureFolder({ storage: memory.storage, root: "out", round: null, compare: null });
  const result: IAutoMovieCaptureCompleteRecord = await run({
    plan,
    draw: async (cell: IAutoMovieCaptureCell): Promise<IAutoMovieCaptureDrawing> => {
      const second: number = cell.time.seconds;
      const played: boolean = cue?.globalTime === second;
      const sample: IAutoMovieInspectionTrail.ISample = {
        time: {
          filmTime: second,
          ...(cell.time.frame === null ? {} : { outputFrame: cell.time.frame }),
          ...(cue !== undefined && played ? { shot: { path: cue.shot, time: cue.shotTime } } : {}),
        },
        entry: cue !== undefined && played ? cue.entry : null,
        projection: { status: "unprojectable" },
      };
      const camera: IAutoMovieInspectionCamera = {
        view: "film",
        projection: "perspective",
        position: { x: 0, y: 0, z: 5 },
        target: { x: 0, y: 0, z: 0 },
        up: { x: 0, y: 1, z: 0 },
        fovDeg: 90,
        metresPerPixel: null,
        near: 0.1,
        far: 100,
        projectionIdentity: {
          width: subject.width,
          height: subject.height,
          worldToView: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -5, 1],
          viewToClip: [1, 0, 0, 0, 0, 1, 0, 0, props.crop ?? 0, 0, -1, -1, 0, 0, -0.2, 0],
          layers: 1,
        },
      };
      return {
        picture: {
          width: subject.width,
          height: subject.height,
          pixels: new Uint8ClampedArray(subject.width * subject.height * 4).fill(127),
        },
        labels: [],
        backend: "fixture",
        camera: JSON.stringify(camera),
        motionTrails: Array.from(
          { length: props.samples ?? 1 },
          (): IAutoMovieInspectionTrail => ({
            path: "hero",
            stationary: true,
            times: [second],
            positions: [props.position, 1, -2],
            motion: { samples: [sample] },
          }),
        ),
      };
    },
    folder: createCaptureFolderPort(folder),
    revision: props.name,
    match: "cell",
    ...(props.withoutSeal === true ? {} : { section: { worldRoot: source } }),
  }).then(requireVideoValue);
  const record: Uint8Array = memory.files.get("out/record.json") ?? new Uint8Array(0);
  const manifest: Root.IManifest = {
    version: 1,
    recordSha256: sha256(record),
    source,
    inputs: [
      {
        file: "scene.ts",
        beforeSha256,
        afterSha256: sha256(props.movedDuringCapture === true ? text("changed source") : authored),
      },
    ],
  };
  const sealed: Uint8Array = text(JSON.stringify(manifest));
  const row: IAutoMovieCaptureCellRecord | undefined = result.rows.find(
    (candidate: IAutoMovieCaptureCellRecord): boolean => candidate.time.seconds === props.second,
  );
  assert.ok(row !== undefined, `no cell at ${props.second} s`);
  return {
    record,
    manifest: sealed,
    manifestSha256: sha256(sealed),
    cellIndex: row.index,
    readSource: async (file: string): Promise<Uint8Array | null> => (file === "scene.ts" ? authored : null),
    readStill: async (file: string): Promise<Uint8Array | null> => memory.files.get(`out/${file}`) ?? null,
  };
}

/** Two independent native rounds at second 1, the root at x = 2 and x = 5, the later cropped. */
async function nativeRounds(): Promise<Root.IProps> {
  return {
    earlier: await capture({ name: "earlier", second: 1, position: 2 }),
    current: await capture({ name: "current", second: 1, position: 5, crop: 0.2 }),
    match: { type: "native-time" },
  };
}

describe("compareWorldRoots", (): void => {
  test("keeps the world displacement of two native rounds whose camera crops differ", async (): Promise<void> => {
    const result: CompareResult = await compareWorldRoots(await nativeRounds());
    assert.ok(result.success && result.value !== null);
    const compared = result.value;
    assert.deepEqual(
      [compared.basis, compared.projection, compared.earlier.time.frame, compared.current.time.frame],
      ["world-metres", "different", 24, 24],
    );
    assert.notEqual(compared.earlier.recordSha256, compared.current.recordSha256);
    assert.notEqual(compared.earlier.source.manifestSha256, compared.current.source.manifestSha256);
    // 5 m − 2 m along x.
    assert.ok(
      near(compared.displacement.x, 3) &&
        near(compared.displacement.y, 0) &&
        near(compared.displacement.z, 0) &&
        near(compared.distance, 3),
    );
  });

  test("pairs the chosen occurrences of a played cue on their own clocks and refuses another entry", async (): Promise<void> => {
    const firstCue: IAutoMoviePlaybackEvent = event(1, 1.125, 0.375);
    const nextCue: IAutoMoviePlaybackEvent = event(2, 1.517, 0.625);
    const named: Root.IProps = {
      earlier: await capture({ name: "first-cue", second: firstCue.globalTime, position: 2, cue: firstCue }),
      current: await capture({ name: "next-cue", second: nextCue.globalTime, position: 4, cue: nextCue }),
      match: { type: "played-cue", earlier: firstCue, current: nextCue },
    };
    const result: CompareResult = await compareWorldRoots(named);
    assert.ok(result.success && result.value !== null);
    const changed = result.value;
    assert.deepEqual([changed.earlier.cue?.entry, changed.current.cue?.entry, changed.current.time.frame], [1, 2, null]);
    assert.ok(
      near(changed.earlier.cue?.shotTime, 0.375) &&
        near(changed.current.cue?.shotTime, 0.625) &&
        near(changed.current.time.seconds, 1.517) &&
        near(changed.distance, 2),
    );
    refused(
      await compareWorldRoots({
        ...named,
        match: { type: "played-cue", earlier: firstCue, current: { ...nextCue, entry: 0 } },
      }),
      { type: "incomparable", side: "current", reason: "cue" },
    );
  });

  test("tells absent records, manifests, stills and sources from changed ones, and refuses what cannot compare", async (): Promise<void> => {
    const native: Root.IProps = await nativeRounds();
    const { current } = native;
    const changedBytes: Uint8Array = text("changed");
    const cases: ICase[] = [
      [{ ...current, record: null }, { type: "missing", side: "current", reason: "record" }],
      [{ ...current, record: changedBytes }, { type: "stale", side: "current", reason: "record" }],
      [{ ...current, manifest: null }, { type: "missing", side: "current", reason: "manifest" }],
      [{ ...current, manifest: changedBytes }, { type: "stale", side: "current", reason: "manifest" }],
      [
        { ...current, readStill: async (): Promise<null> => null },
        { type: "missing", side: "current", reason: "still" },
      ],
      [
        { ...current, readStill: async (): Promise<Uint8Array> => changedBytes },
        { type: "stale", side: "current", reason: "still" },
      ],
      [
        { ...current, readSource: async (): Promise<null> => null },
        { type: "missing", side: "current", reason: "source" },
      ],
      [
        { ...current, readSource: async (): Promise<Uint8Array> => changedBytes },
        { type: "stale", side: "current", reason: "source" },
      ],
      [
        await capture({ name: "source-moved", second: 1, position: 5, movedDuringCapture: true }),
        { type: "stale", side: "current", reason: "source" },
      ],
      [
        await capture({ name: "wrong-role", second: 1, position: 5, role: "observer" }),
        { type: "incomparable", reason: "role" },
      ],
      [
        await capture({ name: "wrong-frame", second: 1, position: 5, frame: "separate-world" }),
        { type: "incomparable", reason: "world-frame" },
      ],
      [
        await capture({ name: "off-grid", second: 1.0000004, position: 5 }),
        { type: "incomparable", side: "current", reason: "clock" },
      ],
      [
        await capture({ name: "absent", second: 1, position: 5, samples: 0 }),
        { type: "missing", side: "current", reason: "sample" },
      ],
      [
        await capture({ name: "ambiguous", second: 1, position: 5, samples: 2 }),
        { type: "incomparable", side: "current", reason: "sample" },
      ],
      [
        await capture({ name: "unsealed", second: 1, position: 5, withoutSeal: true }),
        { type: "unsupported", side: "current", reason: "source" },
      ],
    ];
    for (const [input, expected] of cases) refused(await compareWorldRoots({ ...native, current: input }), expected);
  });

  test("pairs a phase of two intervals and refuses another phase or an empty interval", async (): Promise<void> => {
    // Second 1 is half of [0, 2] s and half of [0.5, 1.5] s, but a quarter of [0, 4] s.
    const native: Root.IProps = await nativeRounds();
    const phased: CompareResult = await compareWorldRoots({
      ...native,
      match: { type: "phase", earlier: { from: 0, to: 2 }, current: { from: 0.5, to: 1.5 } },
    });
    assert.ok(phased.success && phased.value !== null);
    assert.ok(near(phased.value.phase?.earlier, 0.5) && near(phased.value.phase?.current, 0.5));
    for (const current of [
      { from: 0, to: 4 },
      { from: 1, to: 1 },
    ])
      refused(
        await compareWorldRoots({ ...native, match: { type: "phase", earlier: { from: 0, to: 2 }, current } }),
        { type: "incomparable", reason: "phase" },
      );
  });
});

/** Check the exact comparison refusal with its canonical envelope. */
function refused(result: CompareResult, detail: Root.IRefusal): void {
  assert.ok(!result.success && result.value === null);
  assert.equal(result.errors[0]?.kind, "retained-root");
  assert.deepEqual(result.errors[0]?.detail, detail);
}
