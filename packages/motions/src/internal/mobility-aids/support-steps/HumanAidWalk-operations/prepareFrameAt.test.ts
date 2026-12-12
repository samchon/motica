
import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { LIFT } from "./LIFT";
import { prepareFrameAt } from "./prepareFrameAt";

describe("prepareFrameAt", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };
  const start = { position: { x: 0, y: 0, z: 0 }, rotation: identity };
  const end = { position: { x: 0, y: 0, z: 0.4 }, rotation: identity };

  test("holds detached stationary frames outside swings and peaks by LIFT at mid-swing", () => {
    const frameAt = prepareFrameAt(
      [{ start: 0.5, end: 1.5, from: start, to: end, pause: undefined }],
      start,
    );

    const before = frameAt(0.2);
    assert.ok(vclose(before.position, start.position, 1e-12));
    before.position.x = 99;
    assert.equal(frameAt(0.2).position.x, 0);

    const mid = frameAt(1.0);
    assert.ok(nclose(mid.position.z, 0.2, 1e-12));
    assert.ok(nclose(mid.position.y, LIFT, 1e-12));

    const after = frameAt(1.8);
    assert.ok(vclose(after.position, end.position, 1e-12));
  });
});
