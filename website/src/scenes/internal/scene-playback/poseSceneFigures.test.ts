import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { SceneTrack } from "@automovie/gallery";
import type { IScenePlaybackFigure } from "./IScenePlaybackFigure";
import type { IScenePose } from "./IScenePose";
import { poseSceneFigures } from "./poseSceneFigures";

/**
 * Two frames at 1 fps of one two-bone figure, then one prop group of three
 * entries the figures must never decode.
 */
const TRACK: SceneTrack.ITrack = {
  fps: 1,
  frames: 2,
  orders: [["hips", "head"], ["frame", "part:lid", "part:hinge"]],
  values: Int16Array.from([
    ...[0, 1000, 0, 0, 0, 0, 32767],
    ...[0, 1600, 0, 0, 0, 0, 32767],
    ...[9, 9, 9, 0, 0, 0, 32767],
    ...[9, 9, 9, 0, 0, 0, 32767],
    ...[9, 9, 9, 0, 0, 0, 32767],
    ...[2000, 1000, 0, 0, 0, 0, 32767],
    ...[2000, 1800, 0, 0, 0, 0, 32767],
    ...[9, 9, 9, 0, 0, 0, 32767],
    ...[9, 9, 9, 0, 0, 0, 32767],
    ...[9, 9, 9, 0, 0, 0, 32767],
  ]),
};

/** A real reader that counts the rows it decodes. */
function counting(reader: SceneTrack.IReader, rows: { count: number }): SceneTrack.IReader {
  return {
    width: reader.width,
    offsets: reader.offsets,
    seek: reader.seek,
    read(offset: number, into: SceneTrack.ITransform): void {
      rows.count++;
      reader.read(offset, into);
    },
  };
}

function slot(bone: string): SceneTrack.IPlacement {
  return { bone, position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
}

describe("poseSceneFigures", () => {
  test("rewrites the bound pose slots in place and draws the same pose object", () => {
    const hips: SceneTrack.IPlacement = slot("hips");
    const head: SceneTrack.IPlacement = slot("head");
    const posed: SceneTrack.IPlacement[] = [hips, head];
    const drawn: IScenePose[] = [];
    const figure: IScenePlaybackFigure = {
      offset: 0,
      pose: { posed },
      drawing: { setPose: (pose: IScenePose): number => drawn.push(pose) },
    };
    const rows: { count: number } = { count: 0 };
    const reader: SceneTrack.IReader = counting(SceneTrack.prepare(TRACK), rows);

    reader.seek(0.5);
    poseSceneFigures(reader, [figure]);
    assert.deepEqual(hips.position, { x: 1, y: 1, z: 0 });
    assert.deepEqual(head.position, { x: 1, y: 1.7, z: 0 });

    reader.seek(1);
    poseSceneFigures(reader, [figure]);
    assert.deepEqual(hips.position, { x: 2, y: 1, z: 0 });
    assert.deepEqual(head.position, { x: 2, y: 1.8, z: 0 });

    // The same slots and pose each seek, and only the figure's two rows.
    assert.equal(figure.pose.posed[0], hips);
    assert.equal(figure.pose.posed[1], head);
    assert.deepEqual(drawn, [figure.pose, figure.pose]);
    assert.equal(drawn[0], figure.pose);
    assert.equal(rows.count, 4);
  });
});
