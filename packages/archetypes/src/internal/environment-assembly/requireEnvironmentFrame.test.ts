import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieTransform } from "@automovie/interface";

import { environmentFrameError } from "./environmentFrameError";

const FRAME: IAutoMovieTransform = {
  translation: { x: 1, y: 2, z: 3 },
  rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
  scale: { x: 1, y: 1, z: 1 },
};

test("admits a rigid frame", (): void => {
  assert.equal(environmentFrameError(FRAME, "set.anchors.door"), undefined);
});

test("refuses a positive scale other than one, naming the path", (): void => {
  for (const scale of [{ x: 2, y: 1, z: 1 }, { x: 1, y: 0.5, z: 1 }])
    assert.match(environmentFrameError({ ...FRAME, scale }, "set.anchors.door")!, /^set\.anchors\.door\.scale: environment frames require unit scale$/);
});

test("refuses a malformed component at its own path first", (): void => {
  assert.match(
    environmentFrameError({ ...FRAME, scale: { x: 1, y: 1, z: -1 } }, "set.anchors.door")!,
    /^set\.anchors\.door\.scale\.z: /,
  );
  assert.match(
    environmentFrameError({ ...FRAME, rotation: { x: 0, y: 1, z: 0, w: 1 } }, "set.anchors.door")!,
    /^set\.anchors\.door\.rotation/,
  );
});
