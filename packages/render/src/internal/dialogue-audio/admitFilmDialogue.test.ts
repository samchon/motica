import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieFilmSound } from "@automovie/interface";

import { createDialogueReceiptFixture } from "../test/engine/createDialogueReceiptFixture";
import { requireVideoValue } from "../test/requireVideoValue";
import { admitFilmDialogue } from "./admitFilmDialogue";

describe("admitFilmDialogue", (): void => {
  /** Half a second of a 1 kHz tone at the mix rate. */
  const speech: Float32Array = Float32Array.from(
    { length: 24_000 },
    (_: unknown, index: number): number => 0.25 * Math.sin((2 * Math.PI * 1000 * index) / 48_000),
  );
  const fixture = createDialogueReceiptFixture({ line: "l1", text: "hello", samples: speech, sampleRate: 48_000 });
  const files: Map<string, Uint8Array> = new Map([
    ["l1.pcm", fixture.pcm],
    ["l1.json", fixture.receiptBytes],
  ]);

  function line(startFrame: number, speaker?: string): IAutoMovieFilmSound.ILine {
    return {
      id: "l1",
      text: "hello",
      language: "en",
      ...(speaker === undefined ? {} : { speaker }),
      startFrame,
      pcm: "l1.pcm",
      receipt: "l1.json",
    };
  }

  /** Admit lines on a 48-frame 24 fps film, counting the host reads. */
  async function admit(lines: IAutoMovieFilmSound.ILine[], reads: string[] = []) {
    return admitFilmDialogue({
      sound: { lines, cues: [], speakers: [] },
      frameRate: { numerator: 24, denominator: 1 },
      totalFrames: 48,
      read: async (path: string): Promise<Uint8Array> => {
        reads.push(path);
        const bytes: Uint8Array | undefined = files.get(path);
        if (bytes === undefined) throw new Error(`no ${path}`);
        return bytes;
      },
    });
  }

  test("places each admitted line over its decoded speech span", async (): Promise<void> => {
    const [admitted] = requireVideoValue(await admit([line(6, "ann")]));
    assert.deepEqual(admitted?.line, { id: "l1", text: "hello", language: "en", speaker: "ann", startFrame: 6, endFrame: 18 });
    assert.equal(admitted?.receipt.line, "l1");
    assert.equal(admitted?.samples.length, speech.length);
  });

  test("refuses a repeated id before reading any file", async (): Promise<void> => {
    const reads: string[] = [];
    const refused = await admit([line(0), line(12)], reads);
    assert.equal(refused.success, false);
    assert.equal(refused.errors[0]?.reason, 'Film sound declares line id "l1" more than once.');
    assert.equal(refused.errors[0]?.path, "$input.sound.lines[1].id");
    assert.deepEqual(reads, []);
  });

  test("refuses speech past the film's last frame and an unreadable asset", async (): Promise<void> => {
    const overrun = await admit([line(44)]);
    assert.equal(overrun.success, false);
    assert.equal(overrun.errors[0]?.reason, 'Film sound line "l1" speaks until frame 56, past the film\'s last frame 48.');
    const unreadable = await admit([{ ...line(0), pcm: "missing.pcm" }]);
    assert.equal(unreadable.success, false);
    const error: unknown = unreadable.errors[0]?.value;
    assert.ok(error instanceof Error);
    assert.equal(error.message, 'Film sound cannot read "missing.pcm".');
    assert.ok(error.cause instanceof Error);
    assert.equal(error.cause.message, "no missing.pcm");
    assert.equal(unreadable.value, null);
    const prefix = await admit([line(0), { ...line(12), id: "l2", pcm: "missing.pcm" }]);
    assert.equal(prefix.success, false);
    assert.deepEqual(prefix.value?.map(({ line: admitted }) => admitted.id), ["l1"]);
    assert.equal(prefix.errors[0]?.path, "$input.sound.lines[1].pcm");
  });
});
