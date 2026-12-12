import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanFormation, IAutoMovieVector3 } from "@automovie/interface";


import { capacity } from "./capacity";
import { count } from "./count";
import { create } from "./create";
import { local } from "./local";
import { place } from "./place";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import type { IPrepared } from "./IPrepared";
import { rear } from "./rear";

describe("human formation", (): void => {
  const formation: IAutoMovieMotionHumanFormation = {
    blocks: [
      {
        count: 3,
        layout: {
          kind: "line",
          ranks: 2,
          files: 2,
          spacing: { lateral: 2, depth: 3 },
        },
      },
      {
        count: 1,
        layout: { kind: "wedge", depth: 1, spacing: { lateral: 2, depth: 3 } },
        facing: 90,
        offset: { lateral: 3, depth: 4 },
      },
    ],
    frame: { kind: "fixed", at: { x: 10, y: 2, z: -1 }, heading: 0 },
  };

  test("counts authored members independently of the capacity of their layouts", (): void => {
    assert.equal(capacity(formation.blocks[0]!.layout), 4);
    assert.equal(
      capacity({ kind: "wedge", depth: 3, spacing: { lateral: 2, depth: 3 } }),
      9,
    );
    assert.equal(capacity({ kind: "arc", radius: 4, arcDegrees: 45 }), Infinity);
    assert.equal(count(formation), 4);
    assert.equal(requireMotionValue(create(formation)).formation, formation);

    const empty: ReturnType<typeof create> = create({ ...formation, blocks: [] });
    assert.ok(!empty.success);
    assert.equal(empty.value, null);
    assert.equal(empty.errors[0]!.kind, "parameter");
    assert.equal(empty.errors[0]!.axis, "blocks");
    const excess: ReturnType<typeof create> = create({ ...formation, blocks: [{ ...formation.blocks[0]!, count: 5 }] });
    assert.ok(!excess.success);
    assert.equal(excess.value, null);
    assert.equal(excess.errors[0]!.kind, "parameter");
    assert.equal(excess.errors[0]!.axis, "blocks[0].count");
    assert.deepEqual(excess.errors[0]!.feasible, { kind: "range", minimum: 1, maximum: 4, unit: "" });
  });

  test("reports block, rank and file without filling missing places in a short rank", (): void => {
    const lastInLine: IAutoMovieMotionHumanFormation.ILocal = requireMotionValue(local(formation, 2));
    assert.equal(lastInLine.block, 0);
    assert.equal(lastInLine.rank, 1);
    assert.equal(lastInLine.file, 0);
    assert.deepEqual(requireMotionValue(local(formation, 3)), {
      lateral: 3, depth: 4, facing: 90, block: 1, rank: 0, file: 0,
    });
    assert.equal(rear(formation, 0), 1);
    assert.equal(rear(formation, 1), 0);
    const prepared: IPrepared = requireMotionValue(create(formation));
    for (const index of [-1, 4]) {
      const rejected: ReturnType<typeof prepared.slot> = prepared.slot(index);
      assert.ok(!rejected.success);
      assert.equal(rejected.value, null);
      assert.equal(rejected.errors[0]!.axis, "slot");
      assert.equal(rejected.errors[0]!.value, index);
    }
  });

  test("rotates lateral and depth offsets with the frame and adds the block facing", (): void => {
    const origin: IAutoMovieMotionHumanFormation.IFrameResult = { at: { x: 10, y: 2, z: -1 }, heading: 90 };
    const placed: IAutoMovieVector3 = place(origin, { lateral: 3, depth: 4 });
    assert.ok(Math.hypot(placed.x - 6, placed.y - 2, placed.z - 2) < 1e-12);

    const at: IAutoMovieMotionHumanFormation.ISlot = requireMotionValue(requireMotionValue(create(formation)).slot(3))(7);
    assert.deepEqual(at, {
      at: { x: 7, y: 2, z: -5 }, heading: 90, block: 1, rank: 0, file: 0,
    });
  });

  test("includes the exact end time in a way sampled with uneven steps", (): void => {
    const path: ReturnType<IPrepared["path"]> = requireMotionValue(create(formation)).path(3);
    assert.deepEqual(requireMotionValue(path(2, 3, 0.75)), [
      { time: 2, x: 7, y: 2, z: -5 },
      { time: 2.75, x: 7, y: 2, z: -5 },
      { time: 3, x: 7, y: 2, z: -5 },
    ]);
    const backwards: ReturnType<typeof path> = path(3, 2);
    const stopped: ReturnType<typeof path> = path(2, 3, 0);
    assert.ok(!backwards.success && !stopped.success);
    assert.equal(backwards.value, null);
    assert.equal(stopped.value, null);
    assert.equal(backwards.errors[0]!.axis, "end");
    assert.equal(backwards.errors[0]!.value, 2);
    assert.equal(stopped.errors[0]!.axis, "step");
    assert.equal(stopped.errors[0]!.value, 0);
    const missing: ReturnType<IPrepared["path"]> = requireMotionValue(create(formation)).path(4);
    const invalid: ReturnType<typeof path> = missing(3, 2);
    const outside: ReturnType<typeof path> = missing(2, 3);
    assert.ok(!invalid.success && !outside.success);
    assert.equal(invalid.errors[0]!.axis, "end");
    assert.equal(outside.errors[0]!.axis, "slot");
    assert.equal(outside.errors[0]!.value, 4);
  });

  test("assigns by position only when requested and rejects an excess of members", (): void => {
    const two: IAutoMovieMotionHumanFormation = {
      ...formation,
      blocks: [{ ...formation.blocks[0]!, count: 2 }],
    };
    const prepared: IPrepared = requireMotionValue(create(two));
    // Two files spaced two metres apart are centred on the fixed origin.
    const members: IAutoMovieVector3[] = [{ x: 9, y: 100, z: -1 }, { x: 11, y: -100, z: -1 }];
    assert.deepEqual(requireMotionValue(prepared.assign(members, "order"))(0), [0, 1]);
    assert.deepEqual(requireMotionValue(prepared.assign(members, "nearest"))(0), [1, 0]);
    const excess: ReturnType<typeof prepared.assign> = prepared.assign([...members, members[0]!], "nearest");
    assert.ok(!excess.success);
    assert.equal(excess.value, null);
    assert.equal(excess.errors[0]!.axis, "members");
    assert.equal(excess.errors[0]!.value, 3);
  });

  test("places a guide frame at the guide's requested second on the ground plane", (): void => {
    const guided: IAutoMovieMotionHumanFormation = { ...formation, frame: { kind: "guide", subject: "guide" } };
    const missing: ReturnType<typeof create> = create(guided);
    assert.ok(!missing.success);
    assert.equal(missing.value, null);
    assert.equal(missing.errors[0]!.kind, "participant");
    assert.equal(missing.errors[0]!.axis, "frame");
    assert.equal(missing.errors[0]!.value, "guide");
    const read: IAutoMovieMotionHumanFormation.Reader = (subject: string, time: number): IAutoMovieMotionHumanActionContext.IRoot => {
      assert.equal(subject, "guide");
      assert.equal(time, 4);
      return { position: { x: 3, y: 12, z: 5 }, yaw: -30 };
    };
    const frame: IAutoMovieMotionHumanFormation.IFrameResult = requireMotionValue(create(guided, read)).frame(4);
    assert.deepEqual(frame, { at: { x: 3, y: 0, z: 5 }, heading: -30 });
  });
});
