import assert from "node:assert/strict";
import { describe, test } from "vitest";
import * as THREE from "three";

import { SceneTrack } from "@automovie/gallery";
import type { IScenePlaybackProp } from "./IScenePlaybackProp";
import { bindScenePropTargets } from "./bindScenePropTargets";
import { poseSceneProps } from "./poseSceneProps";

/** The prop group's entries: its frame, a lid it draws and a hinge it does not. */
const ORDER: string[] = ["frame", "part:lid", "part:hinge"];

/** Two frames at 1 fps of the prop. The frame moves 2 m along x; the lid rises 0.2 m. */
const TRACK: SceneTrack.ITrack = {
  fps: 1,
  frames: 2,
  orders: [ORDER],
  values: Int16Array.from([
    ...[0, 0, 0, 0, 0, 0, 32767],
    ...[0, 500, 0, 0, 0, 0, 32767],
    ...[7, 7, 7, 0, 0, 0, 32767],
    ...[2000, 0, 0, 0, 0, 0, 32767],
    ...[0, 700, 0, 0, 0, 0, 32767],
    ...[7, 7, 7, 0, 0, 0, 32767],
  ]),
};

function workspace(): SceneTrack.ITransform {
  return { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
}

describe("poseSceneProps", () => {
  test("places the frame, then sets the lights, then places the drawn parts", () => {
    const frame: THREE.Object3D = new THREE.Object3D();
    const lid: THREE.Object3D = new THREE.Object3D();
    const seen: { seconds: number; frame: number; lid: number }[] = [];
    const prop: IScenePlaybackProp = {
      bindings: bindScenePropTargets(
        ORDER,
        0,
        frame,
        new Map([["lid", lid]]),
      ),
      lights: [
        (seconds: number): number =>
          seen.push({ seconds, frame: frame.position.x, lid: lid.position.y }),
      ],
    };
    const reader: SceneTrack.IReader = SceneTrack.prepare(TRACK);

    reader.seek(0.5);
    poseSceneProps(reader, [prop], 0.5, workspace());
    assert.deepEqual(frame.position.toArray(), [1, 0, 0]);
    assert.deepEqual(lid.position.toArray(), [0, 0.6, 0]);
    assert.deepEqual(lid.quaternion.toArray(), [0, 0, 0, 1]);

    reader.seek(1);
    poseSceneProps(reader, [prop], 1, workspace());
    assert.deepEqual(frame.position.toArray(), [2, 0, 0]);
    assert.deepEqual(lid.position.toArray(), [0, 0.7, 0]);

    // Each light saw its own second's frame and the previous second's lid.
    assert.deepEqual(seen, [
      { seconds: 0.5, frame: 1, lid: 0 },
      { seconds: 1, frame: 2, lid: 0.6 },
    ]);
  });

  test("decodes only the bound rows, whatever the track's other entries", () => {
    const rows: { count: number } = { count: 0 };
    const real: SceneTrack.IReader = SceneTrack.prepare(TRACK);
    const reader: SceneTrack.IReader = {
      width: real.width,
      offsets: real.offsets,
      seek: real.seek,
      read(offset: number, into: SceneTrack.ITransform): void {
        rows.count++;
        real.read(offset, into);
      },
    };
    const prop: IScenePlaybackProp = {
      bindings: bindScenePropTargets(
        ORDER,
        0,
        new THREE.Object3D(),
        new Map([["lid", new THREE.Object3D()]]),
      ),
      lights: [],
    };
    const into: SceneTrack.ITransform = workspace();
    for (const seconds of [0, 1, 0.25, 0.25, 0.75]) {
      reader.seek(seconds);
      poseSceneProps(reader, [prop], seconds, into);
    }
    // Two of the group's three rows per seek: the undrawn hinge never decodes.
    assert.equal(rows.count, 10);
  });
});
