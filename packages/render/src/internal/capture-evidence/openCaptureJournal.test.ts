import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEnginePicture } from "@automovie/engine";
import type {
  IAutoMovieCaptureCell,
  IAutoMovieCaptureDrawing,
  IAutoMovieCaptureFolder,
  IAutoMovieCapturePlan,
  IAutoMovieCaptureSubject,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieRunCaptureProps,
} from "@automovie/interface";

import { createCaptureMemory } from "../test/render/capture/createCaptureMemory";
import { parseCapturePlanRequest } from "../capture-host/parseCapturePlanRequest";
import { planRenderCapture } from "../capture-host/planRenderCapture";
import { encodeRasterPng } from "../raster-processing/encodeRasterPng";
import type { CaptureJournalDrawnRow } from "./CaptureJournalDrawnRow";
import { createCaptureFolderPort } from "./createCaptureFolderPort";
import type { ICaptureJournal } from "./ICaptureJournal";
import type { ICaptureJournalReuse } from "./ICaptureJournalReuse";
import { openCaptureJournal } from "./openCaptureJournal";
import { openCaptureFolder } from "./openCaptureFolder";
import { requireVideoValue } from "../test/requireVideoValue";

/** A two-second subject at 10 fps, drawn 2 by 1. */
const SUBJECT: IAutoMovieCaptureSubject = {
  name: "duel",
  durationSeconds: 2,
  fps: 10,
  width: 2,
  height: 1,
  views: [],
  drawables: [],
  marks: [],
};

/** Stills at 0 and 1 seconds. */
const PLAN: IAutoMovieCapturePlan = requireVideoValue(planRenderCapture({
  request: parseCapturePlanRequest(new URLSearchParams("at=0,1&subject=duel")),
  subject: SUBJECT,
  cuts: [],
}));

/** Diagnostics carrying the numbers JSON cannot spell. */
const DIAGNOSTICS: IAutoMovieInspectionDiagnostics = {
  scope: "shot/duel",
  time: { filmTime: 0 },
  findings: [
    {
      check: "collision",
      key: "hero/prop",
      code: "overlap",
      paths: ["hero", "prop"],
      category: "warning",
      confidence: "confirmed",
      message: "overlap",
      witness: { rank: Infinity, measurements: [{ name: "clearance", value: -0, unit: "m" }] },
    },
  ],
  coverage: [],
};

interface IHarness {
  folder: IAutoMovieCaptureFolder;
  memory: createCaptureMemory.IMemory;
}

/** A capture folder over fresh memory, every journal entry and still claimed. */
async function harness(memory: createCaptureMemory.IMemory = createCaptureMemory()): Promise<IHarness> {
  const folder: IAutoMovieCaptureFolder = createCaptureFolderPort(
    await openCaptureFolder({ storage: memory.storage, root: "out", round: null, compare: null, resume: true }),
  );
  await folder.claim(PLAN.cells.flatMap((cell: IAutoMovieCaptureCell): string[] => [`${cell.name}.png`, `${cell.name}.resume.json`]));
  return { folder, memory };
}

function props(folder: IAutoMovieCaptureFolder, revision: string = "abc"): IAutoMovieRunCaptureProps {
  const draw = async (): Promise<IAutoMovieCaptureDrawing> => ({ picture: { width: 1, height: 1, pixels: new Uint8ClampedArray(4) }, labels: [] });
  return { plan: PLAN, draw, folder, revision, match: "cell" };
}

/** Write a cell's still and return the drawn row that describes it. */
async function still(folder: IAutoMovieCaptureFolder, cell: IAutoMovieCaptureCell): Promise<CaptureJournalDrawnRow> {
  const bytes: Uint8Array = await encodeRasterPng({ width: 2, height: 1, pixels: Uint8ClampedArray.from([1, 2, 3, 255, 4, 5, 6, 255]) });
  await folder.write(`${cell.name}.png`, bytes);
  return {
    index: cell.index,
    name: cell.name,
    selection: cell.selection,
    time: cell.time,
    view: cell.view,
    pass: cell.pass,
    label: null,
    sheet: "sheet-001.png",
    row: 0,
    column: cell.index,
    success: true,
    file: `${cell.name}.png`,
    hash: "hash",
    fileSha256: AutoMovieEnginePicture.digestAutoMovieBytes(bytes).slice("sha256:".length),
    backend: "memory",
    camera: null,
    repeat: null,
    resolved: null,
  };
}

function cells(): [IAutoMovieCaptureCell, IAutoMovieCaptureCell] {
  const [first, second] = PLAN.cells;
  assert.ok(first !== undefined && second !== undefined);
  return [first, second];
}

describe("openCaptureJournal", (): void => {
  test("names one journal entry per planned cell", async (): Promise<void> => {
    const { folder } = await harness();
    assert.deepEqual(openCaptureJournal(props(folder), { source: "s", reuse: true }).names, [
      "t000.000-film-beauty.resume.json",
      "t001.000-film-beauty.resume.json",
    ]);
  });

  test("reuses a recorded cell with its still, row and diagnostics, restoring -0 and Infinity", async (): Promise<void> => {
    const { folder } = await harness();
    const [first] = cells();
    const reused: IAutoMovieCaptureCell[] = [];
    const journal: ICaptureJournal = openCaptureJournal(props(folder), {
      source: "s",
      reuse: true,
      reused: (cell: IAutoMovieCaptureCell): void => {
        reused.push(cell);
      },
    });
    const row: CaptureJournalDrawnRow = await still(folder, first);
    await journal.record(first, row, DIAGNOSTICS);
    const back: ICaptureJournalReuse | null = await journal.reuse(first);
    assert.ok(back !== null);
    assert.deepEqual([back.row, back.diagnostics], [row, DIAGNOSTICS]);
    assert.ok(Object.is(back.diagnostics?.findings[0]?.witness?.measurements?.[0]?.value, -0));
    assert.deepEqual([back.picture.width, back.picture.height, [...back.picture.pixels]], [2, 1, [1, 2, 3, 255, 4, 5, 6, 255]]);
    assert.deepEqual(reused, [first]);
    // A row without diagnostics reads back without them.
    await journal.record(first, row, undefined);
    assert.equal((await journal.reuse(first))?.diagnostics, undefined);
  });

  test("reuses nothing when asked not to, or for a cell never recorded", async (): Promise<void> => {
    const { folder } = await harness();
    const [first, second] = cells();
    const row: CaptureJournalDrawnRow = await still(folder, first);
    await openCaptureJournal(props(folder), { source: "s", reuse: true }).record(first, row, undefined);
    assert.equal(await openCaptureJournal(props(folder), { source: "s", reuse: false }).reuse(first), null);
    assert.equal(await openCaptureJournal(props(folder), { source: "s", reuse: true }).reuse(second), null);
  });

  test("refuses an entry of another source, revision or cell", async (): Promise<void> => {
    const { folder } = await harness();
    const [first, second] = cells();
    const row: CaptureJournalDrawnRow = await still(folder, first);
    await openCaptureJournal(props(folder), { source: "s", reuse: true }).record(first, row, undefined);
    assert.equal(await openCaptureJournal(props(folder), { source: "t", reuse: true }).reuse(first), null);
    assert.equal(await openCaptureJournal(props(folder, "def"), { source: "s", reuse: true }).reuse(first), null);
    // The second cell's entry holding the first cell's row.
    await openCaptureJournal(props(folder), { source: "s", reuse: true }).record(second, row, undefined);
    assert.equal(await openCaptureJournal(props(folder), { source: "s", reuse: true }).reuse(second), null);
  });

  test("refuses a broken seal, a still that changed and text that is not JSON", async (): Promise<void> => {
    const { folder, memory } = await harness();
    const [first] = cells();
    const journal: ICaptureJournal = openCaptureJournal(props(folder), { source: "s", reuse: true });
    const row: CaptureJournalDrawnRow = await still(folder, first);
    await journal.record(first, row, undefined);
    const entry: string = "out/t000.000-film-beauty.resume.json";
    const sealed: string = new TextDecoder().decode(memory.files.get(entry));
    await folder.write(`${first.name}.resume.json`, sealed.replace('"hash":"hash"', '"hash":"other"'));
    assert.equal(await journal.reuse(first), null);
    await journal.record(first, row, undefined);
    await folder.write(`${first.name}.png`, Uint8Array.from([1]));
    assert.equal(await journal.reuse(first), null);
    await folder.write(`${first.name}.resume.json`, "{");
    assert.equal(await journal.reuse(first), null);
  });

  test("clears every cell's entry and leaves the stills", async (): Promise<void> => {
    const { folder, memory } = await harness();
    const [first] = cells();
    const journal: ICaptureJournal = openCaptureJournal(props(folder), { source: "s", reuse: true });
    await journal.record(first, await still(folder, first), undefined);
    await journal.clear();
    // The folder's own running record stays too.
    assert.deepEqual([...memory.files.keys()].sort(), ["out/record.json", "out/t000.000-film-beauty.png"]);
  });
});
