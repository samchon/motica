import assert from "node:assert/strict";
import { test } from "vitest";
import { prepareFacing } from "./prepareFacing";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

const CONTEXT: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject"> = { offset: 2, subject: "walker" };

test("faces along the path unless backpedalling, which holds the walk's yaw", () => {
  assert.equal(requireMotionValue(prepareFacing(CONTEXT, { mode: "walk" }, 30)), undefined);
  assert.equal(requireMotionValue(prepareFacing(CONTEXT, { mode: "run", facing: "path" }, 30)), undefined);
  assert.deepEqual(requireMotionValue(prepareFacing(CONTEXT, { mode: "backpedal" }, 30)), { type: "yaw", yaw: 30 });
  assert.deepEqual(requireMotionValue(prepareFacing(CONTEXT, { mode: "backpedal", facing: "path" }, 30)), { type: "yaw", yaw: 30 });
});

test("keeps a fixed yaw as given", () => {
  assert.deepEqual(requireMotionValue(prepareFacing(CONTEXT, { mode: "walk", facing: { type: "yaw", yaw: -45 } }, 30)), {
    type: "yaw",
    yaw: -45,
  });
});

test("faces toward a world target's position", () => {
  assert.deepEqual(
    requireMotionValue(prepareFacing(
      CONTEXT,
      {
        mode: "walk",
        facing: {
          type: "world",
          transform: { position: { x: 1, y: 0, z: 4 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
        },
      },
      0,
    )),
    { type: "toward", toward: { x: 1, y: 0, z: 4 } },
  );
});

test("refuses any other target", () => {
  const result: ReturnType<typeof prepareFacing> = prepareFacing(CONTEXT, { mode: "walk", facing: { type: "root", entity: "guard" } }, 0);
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors.map(({ kind, axis, value, fix }) => [kind, axis, value, fix]), [
    ["parameter", "facing", "root", "use a fixed yaw or world point"],
  ]);
});
