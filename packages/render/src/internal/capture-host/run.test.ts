import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieCaptureCell,
  IAutoMovieCaptureCellComparison,
  IAutoMovieCaptureCellRecord,
  IAutoMovieCaptureCompleteRecord,
  IAutoMovieCaptureDrawing,
  IAutoMovieCapturePlan,
  IAutoMovieCaptureStorage,
  IAutoMovieCaptureSubject,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieRunCaptureProps,
} from "@automovie/interface";

import { createCaptureMemory } from "../test/render/capture/createCaptureMemory";
import { createCaptureFolderPort } from "../capture-evidence/createCaptureFolderPort";
import type { ICaptureFolder } from "../capture-evidence/ICaptureFolder";
import { openCaptureFolder } from "../capture-evidence/openCaptureFolder";
import { parseCapturePlanRequest } from "./parseCapturePlanRequest";
import { planRenderCapture } from "./planRenderCapture";
import { run } from "./run";
import { requireVideoValue } from "../test/requireVideoValue";

type Draw = (cell: IAutoMovieCaptureCell) => Promise<IAutoMovieCaptureDrawing>;

/** One capture: the subject, the request text and how each cell is drawn. */
interface IScene {
  subject: IAutoMovieCaptureSubject;
  request: string;
  draw: Draw;
}

/** What a resumed run drew, reused and left. */
interface IResumed {
  drawn: string[];
  reused: string[];
  files: [string, string][];
}

/** A slab poured at the foundation stage and a post raised at the frame stage. */
const SHED: IAutoMovieCaptureSubject = {
  name: "shed",
  durationSeconds: 2,
  fps: 10,
  width: 32,
  height: 18,
  views: [],
  drawables: [
    { path: "slab", min: { x: -1, y: 0, z: -1 }, max: { x: 1, y: 0.2, z: 1 } },
    { path: "post", min: { x: 0, y: 0.2, z: 0 }, max: { x: 0.1, y: 2, z: 0.1 } },
  ],
  marks: [],
  buildup: {
    stages: [
      { id: "foundation", label: "foundation" },
      { id: "frame", label: "frame" },
    ],
    parts: [
      { pattern: "slab", enters: "foundation", leaves: null },
      { pattern: "post", enters: "frame", leaves: null },
    ],
  },
};

/** A subject of four seconds at 10 fps, drawn 64 by 36. */
const DUEL: IAutoMovieCaptureSubject = {
  name: "duel",
  durationSeconds: 4,
  fps: 10,
  width: 64,
  height: 36,
  views: [],
  drawables: [],
  marks: [],
};

const ROOT: string = "out";

/** The cells of four stills at whole seconds, in plan order. */
const CELLS: [string, string, string, string] = [
  "t000.000-film-beauty",
  "t001.000-film-beauty",
  "t002.000-film-beauty",
  "t003.000-film-beauty",
];

/** The two cells on adjacent native frames, so their findings form one episode. */
const PAIR: [string, string] = ["t000.000-film-beauty", "t000.100-film-beauty"];

const COVERED: IAutoMovieInspectionDiagnostics.ICoverage[] = [
  { check: "collision", key: "hero/prop", required: true, success: true },
];

/** A flat shed picture whose grey level follows the cell's index. */
async function drawShed(cell: IAutoMovieCaptureCell): Promise<IAutoMovieCaptureDrawing> {
  return {
    picture: { width: 32, height: 18, pixels: new Uint8ClampedArray(32 * 18 * 4).fill(40 * (cell.index + 1)) },
    labels: [],
    backend: "cpu",
    camera: "0,0,4:0,0,0",
  };
}

/** A labelled duel picture, recording every cell drawn, with the given diagnostics. */
function drawDuel(
  drawn: string[],
  diagnose: (cell: IAutoMovieCaptureCell) => IAutoMovieInspectionDiagnostics,
): Draw {
  return async (cell: IAutoMovieCaptureCell): Promise<IAutoMovieCaptureDrawing> => {
    drawn.push(cell.name);
    const pixels: Uint8ClampedArray = new Uint8ClampedArray(64 * 36 * 4);
    for (let offset: number = 0; offset < pixels.length; offset += 4)
      pixels.set([40 * (cell.index + 1), 200, (offset / 4) % 251, 255], offset);
    return {
      picture: { width: 64, height: 36, pixels },
      labels: [{ text: cell.name.slice(0, 4), x: 4, y: 4 }],
      backend: "memory",
      camera: "0,1,4:0,1,0",
      diagnostics: diagnose(cell),
    };
  };
}

/** Four stills without findings. */
function four(drawn: string[]): IScene {
  return {
    subject: DUEL,
    request: "at=0,1,2,3&subject=duel",
    draw: drawDuel(drawn, (cell: IAutoMovieCaptureCell): IAutoMovieInspectionDiagnostics => ({
      scope: "shot/duel",
      time: { filmTime: cell.time.seconds },
      findings: [],
      coverage: COVERED,
    })),
  };
}

/**
 * Two adjacent stills seeing one finding, ranked `Infinity` with a `-0`
 * measurement on the first and 5 on the second.
 */
function pair(drawn: string[]): IScene {
  return {
    subject: DUEL,
    request: "at=0,0.1&subject=duel",
    draw: drawDuel(drawn, (cell: IAutoMovieCaptureCell): IAutoMovieInspectionDiagnostics => ({
      scope: "shot/duel",
      time: { filmTime: cell.time.seconds },
      findings: [
        {
          check: "collision",
          key: "hero/prop",
          code: "overlap",
          paths: ["hero", "prop"],
          category: "warning",
          confidence: "confirmed",
          message: `overlap at ${cell.name}`,
          witness: {
            rank: cell.index === 0 ? Infinity : 5,
            measurements: [{ name: "clearance", value: cell.index === 0 ? -0 : -0.25, unit: "m" }],
          },
        },
      ],
      coverage: COVERED,
    })),
  };
}

function planOf(scene: IScene): IAutoMovieCapturePlan {
  return requireVideoValue(planRenderCapture({
    request: parseCapturePlanRequest(new URLSearchParams(scene.request)),
    subject: scene.subject,
    cuts: [],
  }));
}

/** Plan the scene and run it into the root of the storage. */
async function capture(
  scene: IScene,
  storage: IAutoMovieCaptureStorage,
  resume?: IAutoMovieRunCaptureProps.IResume,
): Promise<IAutoMovieCaptureCompleteRecord> {
  const plan: IAutoMovieCapturePlan = planOf(scene);
  const folder: ICaptureFolder = await openCaptureFolder({
    storage,
    root: ROOT,
    round: plan.request.round,
    compare: plan.request.compare,
    ...(resume?.reuse === true ? { resume: true } : {}),
  });
  return run({
    plan,
    draw: scene.draw,
    folder: createCaptureFolderPort(folder),
    revision: "abc123",
    match: "cell",
    ...(resume === undefined ? {} : { resume }),
  }).then(requireVideoValue);
}

/** A journaled run of source `s1` killed while it writes the still `still`. */
async function interrupted(scene: IScene, still: string): Promise<createCaptureMemory.IMemory> {
  const memory: createCaptureMemory.IMemory = createCaptureMemory();
  const failing: IAutoMovieCaptureStorage = {
    ...memory.storage,
    writeFile: async (path: string, data: Uint8Array | string): Promise<void> => {
      if (path === `${ROOT}/${still}.png`) throw new Error("killed");
      await memory.storage.writeFile(path, data);
    },
  };
  await assert.rejects(capture(scene, failing, { source: "s1", reuse: false }), /killed/);
  return memory;
}

/** Resume the scene in the memory under the source. */
async function resume(
  memory: createCaptureMemory.IMemory,
  source: string,
  scene: (drawn: string[]) => IScene = four,
): Promise<IResumed> {
  const drawn: string[] = [];
  const reused: string[] = [];
  await capture(scene(drawn), memory.storage, {
    source,
    reuse: true,
    reused: (cell: IAutoMovieCaptureCell): void => {
      reused.push(cell.name);
    },
  });
  return { drawn, reused, files: snapshot(memory) };
}

/** Every file of the memory with its bytes, in path order. */
function snapshot(memory: createCaptureMemory.IMemory): [string, string][] {
  return [...memory.files.entries()]
    .map(([path, bytes]: [string, Uint8Array]): [string, string] => [path, bytes.join(",")])
    .sort((a: [string, string], b: [string, string]): number => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

/** A stored file's bytes; it fails when the file is missing. */
function fileOf(memory: createCaptureMemory.IMemory, path: string): Uint8Array {
  const bytes: Uint8Array | undefined = memory.files.get(path);
  if (bytes === undefined) assert.fail(`${path} is missing`);
  return bytes;
}

/** The folder an uninterrupted, unjournaled run of four stills leaves. */
async function reference(): Promise<[string, string][]> {
  const memory: createCaptureMemory.IMemory = createCaptureMemory();
  await capture(four([]), memory.storage);
  return snapshot(memory);
}

describe("run", (): void => {
  test("records one row per stage, each carrying its stage id", async (): Promise<void> => {
    const record: IAutoMovieCaptureCompleteRecord = await capture(
      { subject: SHED, request: "at=1&stages=plain&round=before", draw: drawShed },
      createCaptureMemory().storage,
    );
    assert.deepEqual(
      record.rows.map((row: IAutoMovieCaptureCellRecord): [string, string | undefined] => [row.name, row.stage]),
      [
        ["t001.000-film-beauty-stage-foundation", "foundation"],
        ["t001.000-film-beauty-stage-frame", "frame"],
      ],
    );
  });

  test("pairs each stage's cell with the same stage's cell of the compared round", async (): Promise<void> => {
    // The stage alone tells the two cells of a round apart.
    const memory: createCaptureMemory.IMemory = createCaptureMemory();
    await capture({ subject: SHED, request: "at=1&stages=plain&round=before", draw: drawShed }, memory.storage);
    const after: IAutoMovieCaptureCompleteRecord = await capture(
      { subject: SHED, request: "at=1&stages=plain&round=after&compare=before", draw: drawShed },
      memory.storage,
    );
    assert.deepEqual(
      after.comparison?.entries.map((entry: IAutoMovieCaptureCellComparison): [string, string | null, string | null] => [
        entry.state,
        entry.current,
        entry.earlier,
      ]),
      [
        ["paired", "t001.000-film-beauty-stage-foundation", "t001.000-film-beauty-stage-foundation"],
        ["paired", "t001.000-film-beauty-stage-frame", "t001.000-film-beauty-stage-frame"],
      ],
    );
  });

  test("leaves the same bytes journaled or not, with no journal entry in a complete folder", async (): Promise<void> => {
    const journaled: createCaptureMemory.IMemory = createCaptureMemory();
    await capture(four([]), journaled.storage, { source: "s1", reuse: false });
    const expected: [string, string][] = await reference();
    assert.deepEqual(snapshot(journaled), expected);
    assert.deepEqual(
      expected.map(([path]: [string, string]): string => path),
      [`${ROOT}/record.json`, `${ROOT}/sheet-001.png`, ...CELLS.map((name: string): string => `${ROOT}/${name}.png`)],
    );
  });

  test("asks for two cells ahead of the still it writes, and writes in plan order", async (): Promise<void> => {
    const memory: createCaptureMemory.IMemory = createCaptureMemory();
    const events: string[] = [];
    const storage: IAutoMovieCaptureStorage = {
      ...memory.storage,
      writeFile: async (path: string, data: Uint8Array | string): Promise<void> => {
        await memory.storage.writeFile(path, data);
        if (path.endsWith(".png")) events.push(`write ${path.slice(ROOT.length + 1, -".png".length)}`);
      },
    };
    const inner: Draw = four([]).draw;
    const gates: Map<string, () => void> = new Map();
    const draw: Draw = async (cell: IAutoMovieCaptureCell): Promise<IAutoMovieCaptureDrawing> => {
      events.push(`draw ${cell.name}`);
      await new Promise<void>((resolve: () => void): void => {
        gates.set(cell.name, resolve);
      });
      return inner(cell);
    };
    /**
     * Let the run go as far as its draws allow.
     *
     * The memory storage only resolves promises, and the PNG encode and the
     * hashes are synchronous on Node, so the run's work up to its next draw
     * is microtasks, which all run before one macrotask turn ends.
     */
    async function settle(): Promise<void> {
      await new Promise<void>((resolve: () => void): void => {
        setImmediate(resolve);
      });
    }

    const running: Promise<IAutoMovieCaptureCompleteRecord> = capture({ ...four([]), draw }, storage);
    await settle();
    assert.deepEqual(events, CELLS.slice(0, 3).map((name: string): string => `draw ${name}`));
    gates.get(CELLS[0])!();
    await settle();
    assert.deepEqual(events.slice(3), [`write ${CELLS[0]}`, `draw ${CELLS[3]}`]);
    for (const name of CELLS.slice(1)) gates.get(name)!();
    await running;
    assert.deepEqual(events.slice(5), [...CELLS.slice(1).map((name: string): string => `write ${name}`), "write sheet-001"]);
    assert.deepEqual(snapshot(memory), await reference());
  });

  test("asks for no draw once a write fails, and settles the draws in flight before it rejects", async (): Promise<void> => {
    const memory: createCaptureMemory.IMemory = createCaptureMemory();
    const storage: IAutoMovieCaptureStorage = {
      ...memory.storage,
      writeFile: async (path: string, data: Uint8Array | string): Promise<void> => {
        if (path === `${ROOT}/${CELLS[0]}.png`) throw new Error("full");
        await memory.storage.writeFile(path, data);
      },
    };
    const events: string[] = [];
    const inner: Draw = four([]).draw;
    const draw: Draw = async (cell: IAutoMovieCaptureCell): Promise<IAutoMovieCaptureDrawing> => {
      events.push(`draw ${cell.name}`);
      const drawing: IAutoMovieCaptureDrawing = await inner(cell);
      // The run reaches the failed write in microtasks, so a later cell that
      // waits one macrotask turn is still drawing when the write fails.
      if (cell.index !== 0)
        await new Promise<void>((resolve: () => void): void => {
          setImmediate(resolve);
        });
      events.push(`settled ${cell.name}`);
      return drawing;
    };
    await assert.rejects(capture({ ...four([]), draw }, storage), /full/);
    events.push("rejected");
    // A draw asked after the failure would be asked within this turn.
    await new Promise<void>((resolve: () => void): void => {
      setImmediate(resolve);
    });
    assert.deepEqual(
      events.filter((event: string): boolean => event.startsWith("draw ")),
      CELLS.slice(0, 3).map((name: string): string => `draw ${name}`),
    );
    assert.deepEqual(events.slice(-3), [`settled ${CELLS[1]}`, `settled ${CELLS[2]}`, "rejected"]);
  });

  test("resumes a killed run by drawing only the stills it did not prove", async (): Promise<void> => {
    const killed: createCaptureMemory.IMemory = await interrupted(four([]), CELLS[2]);
    assert.deepEqual(
      [killed.files.has(`${ROOT}/${CELLS[1]}.resume.json`), killed.files.has(`${ROOT}/${CELLS[2]}.resume.json`)],
      [true, false],
    );
    assert.deepEqual(await resume(killed, "s1"), {
      drawn: CELLS.slice(2),
      reused: CELLS.slice(0, 2),
      files: await reference(),
    });
  });

  test("draws every cell again under another source digest", async (): Promise<void> => {
    assert.deepEqual(await resume(await interrupted(four([]), CELLS[2]), "s2"), {
      drawn: CELLS,
      reused: [],
      files: await reference(),
    });
  });

  test("draws again a missing still, an altered still and a truncated entry", async (): Promise<void> => {
    const expected: [string, string][] = await reference();
    const missing: createCaptureMemory.IMemory = await interrupted(four([]), CELLS[2]);
    missing.files.delete(`${ROOT}/${CELLS[0]}.png`);
    assert.deepEqual(await resume(missing, "s1"), {
      drawn: [CELLS[0], ...CELLS.slice(2)],
      reused: [CELLS[1]],
      files: expected,
    });

    const altered: createCaptureMemory.IMemory = await interrupted(four([]), CELLS[2]);
    const still: Uint8Array = fileOf(altered, `${ROOT}/${CELLS[1]}.png`);
    still.set([(still[still.length - 20] ?? 0) ^ 1], still.length - 20);
    assert.deepEqual(await resume(altered, "s1"), { drawn: CELLS.slice(1), reused: CELLS.slice(0, 1), files: expected });

    const truncated: createCaptureMemory.IMemory = await interrupted(four([]), CELLS[2]);
    const entry: string = `${ROOT}/${CELLS[0]}.resume.json`;
    truncated.files.set(entry, fileOf(truncated, entry).subarray(0, 40));
    assert.deepEqual(await resume(truncated, "s1"), {
      drawn: [CELLS[0], ...CELLS.slice(2)],
      reused: [CELLS[1]],
      files: expected,
    });
  });

  test("keeps an Infinity witness the worst across a resume, as plain JSON could not", async (): Promise<void> => {
    // Plain JSON reads Infinity back as null, which ranks below 5.
    const whole: createCaptureMemory.IMemory = createCaptureMemory();
    await capture(pair([]), whole.storage);
    const audit: IAutoMovieInspectionDiagnostics.IAudit = JSON.parse(whole.text(`${ROOT}/record.json`)).diagnostics;
    assert.deepEqual([audit.episodes.length, audit.episodes[0]?.worst.finding.message], [1, `overlap at ${PAIR[0]}`]);
    assert.deepEqual(await resume(await interrupted(pair([]), PAIR[1]), "s1", pair), {
      drawn: [PAIR[1]],
      reused: [PAIR[0]],
      files: snapshot(whole),
    });
  });
});
