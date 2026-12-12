import type { IAutoMovieDrawnPass } from "@automovie/interface";
import assert from "node:assert/strict";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { describe, test } from "vitest";

import type { AutoMovieCliRender } from "../../render/AutoMovieCliRender";
import { openRenderCheckpoint } from "./openRenderCheckpoint";

type Session = Awaited<ReturnType<AutoMovieCliRender.IRenderVideoInputHost["session"]>>;

describe("openRenderCheckpoint", () => {
  // The profile only enters the checkpoint signature, so any fixed record serves.
  const profile = { target: "film" } as Parameters<typeof openRenderCheckpoint>[2];

  test("retains drawn frames and replays them later without opening the draw session", async () => {
    await withRoot(async (root: string): Promise<void> => {
      const first = drawSession();
      const opened = await open(root, "1", first.open);
      const drawn: IAutoMovieDrawnPass[] = await opened.session.frame(0.25, ["beauty"], undefined, undefined, undefined);
      await opened.session.close();
      assert.deepEqual([first.opens, first.draws], [1, [0.25]]);
      assert.deepEqual(opened.receipt.retainedFrames, [1]);

      const second = drawSession();
      const reopened = await open(root, "1", second.open);
      const replayed: IAutoMovieDrawnPass[] = await reopened.session.frame(0.25, ["beauty"], undefined, undefined, undefined);
      assert.deepEqual(replayed, drawn);
      assert.deepEqual([second.opens, second.draws], [0, []]);
      assert.deepEqual([reopened.receipt.reusedFrames, reopened.receipt.retainedFrames], [[1], [1]]);
      // A missing frame opens the session once, then draws only that frame.
      await reopened.session.frame(0.5, ["beauty"], undefined, undefined, undefined);
      await reopened.session.close();
      assert.deepEqual([second.opens, second.draws, second.closed], [1, [0.5], 1]);
    });
  });

  test("opens the session once for frames asked for together and draws them in the order asked", async () => {
    await withRoot(async (root: string): Promise<void> => {
      const first = drawSession();
      const opened = await open(root, "1", first.open);
      await opened.session.frame(0, ["beauty"], undefined, undefined, undefined);
      await opened.session.close();

      // A resumed render asks for the kept frame 0 together with three it lacks.
      const second = drawSession();
      const reopened = await open(root, "1", second.open);
      await Promise.all(
        [0, 0.25, 0.5, 0.75].map((seconds: number) => reopened.session.frame(seconds, ["beauty"], undefined, undefined, undefined)),
      );
      await reopened.session.close();
      assert.deepEqual([second.opens, second.draws, second.closed], [1, [0.25, 0.5, 0.75], 1]);
      assert.deepEqual([reopened.receipt.reusedFrames, reopened.receipt.retainedFrames], [[0], [0, 1, 2, 3]]);
    });
  });

  test("refuses a foreign identity, a damaged frame and a time off the native clock", async () => {
    await withRoot(async (root: string): Promise<void> => {
      const opened = await open(root, "1", drawSession().open);
      await opened.session.frame(0, ["beauty"], undefined, undefined, undefined);
      await assert.rejects(opened.session.frame(0.1, ["beauty"], undefined, undefined, undefined), /outside the native clock/u);
      await opened.session.close();

      await assert.rejects(open(root, "2", drawSession().open), /Render checkpoint identity changed/u);
      await fs.appendFile(path.join(root, "retained", "frame-0.bin"), "corruption");
      const damaged = await open(root, "1", drawSession().open);
      await assert.rejects(damaged.session.frame(0, ["beauty"], undefined, undefined, undefined), /Render checkpoint digest mismatch/u);
      await damaged.session.close();
    });
  });

  test("refuses a malformed identity and a blank directory before touching the disk", async () => {
    await withRoot(async (root: string): Promise<void> => {
      const props = { root, subject: null, props: null } as AutoMovieCliRender.IRenderVideoInput;
      const unopened = (): Promise<Session> => assert.fail("the session must not open");
      await assert.rejects(
        openRenderCheckpoint(props, { directory: "retained", identity: "short", rendererIdentity: "fixture" }, profile, unopened),
        /needs the source SHA-256 and renderer identity/u,
      );
      await assert.rejects(
        openRenderCheckpoint(props, { directory: " ", identity: "1".repeat(64), rendererIdentity: "fixture" }, profile, unopened),
        /directory is blank/u,
      );
      assert.deepEqual(await fs.readdir(root), []);
    });
  });

  function open(root: string, digit: string, session: () => Promise<Session>) {
    return openRenderCheckpoint(
      { root, subject: null, props: null } as AutoMovieCliRender.IRenderVideoInput,
      { directory: "retained", identity: digit.repeat(64), rendererIdentity: "fixture" },
      profile,
      session,
    );
  }
});

/** A 2 by 2, 4 fps draw session that records its opens, draws and closes. */
function drawSession(): { open: () => Promise<Session>; opens: number; draws: number[]; closed: number } {
  const record = {
    opens: 0,
    draws: [] as number[],
    closed: 0,
    open: async (): Promise<Session> => {
      record.opens++;
      return {
        backend: "fixture",
        subject: { name: "test", durationSeconds: 1, fps: 4, width: 2, height: 2, views: [], marks: [], drawables: [] },
        frame: async (seconds: number) => {
          record.draws.push(seconds);
          return [
            {
              pass: "beauty",
              picture: { width: 2, height: 2, pixels: new Uint8ClampedArray(16).fill(seconds * 100) },
            },
          ];
        },
        speak: async (): Promise<void> => {},
        close: async (): Promise<void> => {
          record.closed++;
        },
      } as Session;
    },
  };
  return record;
}

async function withRoot(run: (root: string) => Promise<void>): Promise<void> {
  const root: string = await fs.mkdtemp(path.join(os.tmpdir(), "automovie-checkpoint-"));
  try {
    await run(root);
  } finally {
    await fs.rm(root, { recursive: true });
  }
}
