import {
  AutoMovieRenderCapture,
  AutoMovieRenderInspectionRequest,
} from "@automovie/render";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { describe, test } from "vitest";

import type { AutoMovieCliCaptureTypes } from "../../capture/AutoMovieCliCaptureTypes";
import { readCaptureRetainedFrames } from "./readCaptureRetainedFrames";

describe("readCaptureRetainedFrames", () => {
  const still: Buffer = Buffer.from("retained still bytes");
  const fileSha256: string = "a".repeat(64);

  function hash(bytes: Uint8Array): string {
    return createHash("sha256").update(bytes).digest("hex");
  }

  interface IRow {
    frame: number;
    file: string;
    fileSha256: string;
    view?: string;
    camera?: string;
  }

  function row(props: IRow): object {
    return {
      success: true,
      time: { seconds: props.frame / 10, frame: props.frame },
      view: props.view ?? "file",
      pass: "beauty",
      file: props.file,
      fileSha256: props.fileSha256,
      ...(props.camera === undefined ? {} : { camera: props.camera }),
    };
  }

  /** A complete decoded record whose clock addresses native frames 3 and 4. */
  function decoded(rows: readonly IRow[]): object {
    return {
      type: "complete",
      subject: { name: "clip" },
      rows: rows.map(row),
      video: {
        presentation: {
          success: true,
          fileSha256,
          streamIndex: 2,
          timeBase: [1, 1000],
          frames: [
            { frame: 3, ticks: 500 },
            { frame: 4, ticks: 800 },
          ],
        },
      },
    };
  }

  async function withRoot(
    run: (root: string) => Promise<void>,
  ): Promise<void> {
    const root: string = await fs.mkdtemp(
      path.join(os.tmpdir(), "automovie-retained-frames-"),
    );
    try {
      await fs.writeFile(path.join(root, "frame-3.png"), still);
      await fs.writeFile(path.join(root, "frame-4.png"), still);
      await run(root);
    } finally {
      await fs.rm(root, { recursive: true });
    }
  }

  async function write(root: string, record: object): Promise<string> {
    const bytes: Buffer = Buffer.from(JSON.stringify(record));
    await fs.writeFile(path.join(root, "record.json"), bytes);
    return hash(bytes);
  }

  function video(
    root: string,
    recordSha256: string,
  ): AutoMovieCliCaptureTypes.IReadRetainedFramesProps {
    return {
      root,
      record: "record.json",
      recordSha256,
      subject: "clip",
      source: { type: "video", fileSha256, streamIndex: 2 },
      view: "file",
      pass: "beauty",
      fromFrame: 3,
      endFrame: 5,
    };
  }

  test("refuses an empty range, an out-of-bounds limit and an unaddressable source before reading", async () => {
    const base: AutoMovieCliCaptureTypes.IReadRetainedFramesProps = video(
      path.join(os.tmpdir(), "automovie-retained-absent"),
      fileSha256,
    );
    const cases: readonly [
      Partial<AutoMovieCliCaptureTypes.IReadRetainedFramesProps>,
      RegExp,
    ][] = [
      [{ fromFrame: -1 }, /nonempty native frame range/u],
      [{ fromFrame: 3, endFrame: 3 }, /nonempty native frame range/u],
      [{ limit: 0 }, /limit from 1 through 256/u],
      [{ limit: 257 }, /limit from 1 through 256/u],
      [{ source: { type: "drawn", projectionKey: "" } }, /exact projection key/u],
      [
        { source: { type: "video", fileSha256, streamIndex: -1 } },
        /nonnegative stream index/u,
      ],
    ];
    for (const [change, reason] of cases)
      await assert.rejects(readCaptureRetainedFrames({ ...base, ...change }), reason);
  });

  test("returns verified decoded frames with their decoder timestamps and truncates at the limit", async () => {
    await withRoot(async (root: string): Promise<void> => {
      const record: object = decoded([
        { frame: 3, file: "frame-3.png", fileSha256: hash(still) },
        { frame: 4, file: "frame-4.png", fileSha256: "b".repeat(64) },
      ]);
      const recordSha256: string = await write(root, record);
      const before: Buffer = await fs.readFile(path.join(root, "record.json"));
      const lookup: AutoMovieCliCaptureTypes.IRetainedFrames =
        await readCaptureRetainedFrames({
          ...video(root, recordSha256),
          endFrame: 6,
          limit: 2,
        });
      assert.equal(lookup.requested, 3);
      assert.equal(lookup.truncated, true);
      assert.deepEqual(lookup.frames, [
        {
          success: true,
          value: {
            frame: 3,
            picture: {
              file: path.join(root, "frame-3.png"),
              fileSha256: hash(still),
              bytes: still,
              inspection: "",
              presentation: { ticks: 500, timeBase: [1, 1000] },
            },
          },
        },
        unavailable(4, "The stored PNG does not match its byte digest."),
      ]);
      assert.deepEqual(
        await fs.readFile(path.join(root, "record.json")),
        before,
      );
    });
  });

  test("reports each frame that cannot be addressed or read exactly", async () => {
    await withRoot(async (root: string): Promise<void> => {
      const cases: readonly [readonly IRow[], number, string][] = [
        [
          [{ frame: 3, file: "frame-3.png", fileSha256: hash(still), view: "film" }],
          3,
          "No still matched the view, pass and source.",
        ],
        [
          [
            { frame: 3, file: "frame-3.png", fileSha256: hash(still) },
            { frame: 3, file: "frame-4.png", fileSha256: hash(still) },
          ],
          3,
          "More than one still matched the requested frame.",
        ],
        [
          [{ frame: 3, file: "../frame-3.png", fileSha256: hash(still) }],
          3,
          "The still does not have a local PNG name and byte digest.",
        ],
        [
          [{ frame: 3, file: "absent.png", fileSha256: hash(still) }],
          3,
          "The stored PNG could not be read (ENOENT).",
        ],
        [
          [{ frame: 5, file: "frame-3.png", fileSha256: hash(still) }],
          5,
          "The selected frame has no exact decoder timestamp.",
        ],
      ];
      for (const [rows, frame, reason] of cases) {
        const recordSha256: string = await write(root, decoded(rows));
        const lookup: AutoMovieCliCaptureTypes.IRetainedFrames =
          await readCaptureRetainedFrames({
            ...video(root, recordSha256),
            fromFrame: frame,
            endFrame: frame + 1,
          });
        assert.deepEqual(lookup.frames, [unavailable(frame, reason)]);
      }
    });
  });

  test("refuses a changed record, another subject or stream, an incomplete record, a record that is not JSON and a drawn query of a decoded record", async () => {
    await withRoot(async (root: string): Promise<void> => {
      const rows: readonly IRow[] = [
        { frame: 3, file: "frame-3.png", fileSha256: hash(still) },
      ];
      const recordSha256: string = await write(root, decoded(rows));
      const props: AutoMovieCliCaptureTypes.IReadRetainedFramesProps = video(
        root,
        recordSha256,
      );
      const cases: readonly [
        AutoMovieCliCaptureTypes.IReadRetainedFramesProps,
        RegExp,
      ][] = [
        [{ ...props, recordSha256: "0".repeat(64) }, /expected SHA-256/u],
        [{ ...props, subject: "other" }, /complete subject other/u],
        [
          { ...props, source: { type: "video", fileSha256, streamIndex: 1 } },
          /expected file and stream/u,
        ],
        [
          { ...props, source: { type: "drawn", projectionKey: "camera" } },
          /cannot qualify as a drawn camera projection/u,
        ],
      ];
      for (const [request, reason] of cases)
        await assert.rejects(readCaptureRetainedFrames(request), reason);
      const running: string = await write(root, {
        ...decoded(rows),
        type: "running",
      });
      await assert.rejects(
        readCaptureRetainedFrames({ ...props, recordSha256: running }),
        /complete subject clip/u,
      );
      // The expected digest of bytes that are not JSON names the record.
      const text: Buffer = Buffer.from("not json");
      await fs.writeFile(path.join(root, "record.json"), text);
      await assert.rejects(
        readCaptureRetainedFrames({ ...props, recordSha256: hash(text) }),
        (error: unknown): boolean =>
          error instanceof Error &&
          error.message === `${path.join(root, "record.json")} is not JSON` &&
          error.cause instanceof SyntaxError,
      );
    });
  });

  test("selects drawn stills by projection key and names the inspection that changed their pixels", async () => {
    await withRoot(async (root: string): Promise<void> => {
      const render: AutoMovieCliCaptureTypes.IRetainedRender = {
        AutoMovieRenderCapture,
        AutoMovieRenderInspectionRequest,
        AutoMovieRenderInspectionCamera: {
          recordedProjectionKey: (camera: string | null): string | null =>
            camera,
        },
      };
      function drawn(query: string | null): object {
        return {
          type: "complete",
          subject: { name: "hero" },
          ...(query === null
            ? {}
            : {
                request: AutoMovieRenderCapture.formatPlanRequest(
                  AutoMovieRenderCapture.parsePlanRequest(
                    new URLSearchParams(query),
                  ),
                ),
              }),
          rows: [
            { frame: 3, file: "frame-3.png", fileSha256: hash(still), camera: "near" },
            { frame: 3, file: "frame-4.png", fileSha256: hash(still), camera: "far" },
          ].map((value: IRow): object => row({ ...value, view: "film" })),
        };
      }
      async function lookup(
        query: string | null,
      ): Promise<AutoMovieCliCaptureTypes.IRetainedFrames> {
        return readCaptureRetainedFrames({
          root,
          record: "record.json",
          recordSha256: await write(root, drawn(query)),
          subject: "hero",
          source: { type: "drawn", projectionKey: "near" },
          view: "film",
          pass: "beauty",
          fromFrame: 3,
          endFrame: 4,
          render,
        });
      }
      const expected = (inspection: string): AutoMovieCliCaptureTypes.RetainedFrame => ({
        success: true,
        value: {
          frame: 3,
          picture: {
            file: path.join(root, "frame-3.png"),
            fileSha256: hash(still),
            bytes: still,
            inspection,
          },
        },
      });
      assert.deepEqual((await lookup("subject=hero")).frames, [expected("")]);
      assert.deepEqual((await lookup("subject=hero&label=hero")).frames, [
        expected("label=hero"),
      ]);
      await assert.rejects(lookup(null), /does not record the request/u);
    });
  });
});

function unavailable(frame: number, reason: string): AutoMovieCliCaptureTypes.IUnavailableFrame {
  return {
    success: false,
    value: { frame, picture: null },
    errors: [{
      domain: "inspection", kind: "retained-frame", severity: "error",
      path: `frames[${frame}]`, value: frame,
      expected: "One checked PNG at the requested frame address",
      reason,
      fix: "Select the recorded view, pass and source or capture this frame again",
    }],
  };
}
