import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { printCaptureRetainedFrames } from "./printCaptureRetainedFrames";

describe("printCaptureRetainedFrames", () => {
  test("prints one JSON line without the PNG bytes and exits 0 when every frame opened", () => {
    let printed: string = "";
    const status: number = printCaptureRetainedFrames(
      (text: string): void => {
        printed += text;
      },
      {
        requested: 1,
        truncated: false,
        frames: [{
          success: true,
          value: {
            frame: 3,
            picture: {
              file: "a.png",
              fileSha256: "ff",
              bytes: Uint8Array.of(1, 2),
              inspection: "",
            },
          },
        }],
      },
    );
    assert.equal(status, 0);
    assert.equal(
      printed,
      '{"requested":1,"truncated":false,"frames":[{"success":true,"frame":3,"file":"a.png","fileSha256":"ff","inspection":""}]}\n',
    );
  });

  test("keeps an unavailable frame's reason and exits 1", () => {
    let printed: string = "";
    const status: number = printCaptureRetainedFrames(
      (text: string): void => {
        printed += text;
      },
      {
        requested: 2,
        truncated: true,
        frames: [{
          success: false,
          value: { frame: 9, picture: null },
          errors: [{
            domain: "inspection", kind: "retained-frame", severity: "error",
            path: "frames[9]", value: 9,
            expected: "a PNG", reason: "not retained", fix: "recapture the frame",
          }],
        }],
      },
    );
    assert.equal(status, 1);
    assert.equal(
      printed,
      '{"requested":2,"truncated":true,"frames":[{"success":false,"frame":9,"reason":"not retained"}]}\n',
    );
  });
});
