import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieExpression,
  IAutoMovieMotion,
  IAutoMovieSkeleton,
  IAutoMovieTransform,
} from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderViewerFrame } from "../../scene/IAutoMovieRenderViewerFrame";
import { createPlayer } from "./createPlayer";
import type { IPlayer } from "./IPlayer";
import { readPlayerExpression } from "./readPlayerExpression";
import { setPlayerMotion } from "./setPlayerMotion";
import { updatePlayer } from "./updatePlayer";

const SKELETON: IAutoMovieSkeleton = {
  id: "rig",
  bones: [
    {
      bone: "hips",
      parent: null,
      constraint: null,
      rest: { translation: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
    },
  ],
};

const HAPPY: IAutoMovieExpression = { preset: "happy", intensity: 1, blendshapes: null };

/** An unrotated, unscaled root `x` metres along the x axis. */
function root(x: number): IAutoMovieTransform {
  return { translation: { x, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } };
}

/** A two-second motion moving the root linearly from `from` to `to` metres. */
function motion(id: string, from: number, to: number): IAutoMovieMotion {
  return {
    id,
    skeleton: "rig",
    duration: 2,
    loop: "none",
    keyframes: [
      { time: 0, pose: { skeleton: "rig", root: root(from), joints: [] }, expression: HAPPY, easing: "linear", bezier: null },
      { time: 2, pose: { skeleton: "rig", root: root(to), joints: [] }, expression: HAPPY, easing: "linear", bezier: null },
    ],
  };
}

interface IFixture {
  player: IPlayer;
  object: THREE.Group;
  frames: IAutoMovieRenderViewerFrame[];
}

function fixture(): IFixture {
  const object: THREE.Group = new THREE.Group();
  const hips: THREE.Bone = new THREE.Bone();
  object.add(hips);
  const frames: IAutoMovieRenderViewerFrame[] = [];
  const player: IPlayer = createPlayer(
    {
      object,
      bones: new Map<AutoMovieHumanoidBone, THREE.Object3D>([["hips", hips]]),
      parts: new Map(),
      afterAutoMovieFrame: (frame: IAutoMovieRenderViewerFrame): void => {
        frames.push(frame);
      },
    },
    SKELETON,
    motion("walk", 0, 2),
    undefined,
    false,
    undefined,
  );
  return { player, object, frames };
}

describe("updatePlayer", (): void => {
  test("places the sampled pose and reports each frame with the seconds since the last, never negative", (): void => {
    const { player, object, frames } = fixture();
    for (const t of [0, 1, 0.5]) updatePlayer(player, t);
    assert.deepEqual(
      frames.map((frame: IAutoMovieRenderViewerFrame): [number, number, number | undefined] => [
        frame.seconds,
        frame.deltaSeconds,
        frame.pose.root?.translation.x,
      ]),
      [
        [0, 0, 0],
        [1, 1, 1],
        [0.5, 0, 0.5],
      ],
    );
    assert.equal(object.position.x, 0.5);
    assert.deepEqual(frames[2]?.expression, HAPPY);
  });

  test("adds the target's expression joints to the sampled pose before placing it", (): void => {
    const skeleton: IAutoMovieSkeleton = {
      id: "rig",
      bones: [
        SKELETON.bones[0]!,
        {
          bone: "jaw",
          parent: "hips",
          constraint: { flexion: { min: 0, max: 30 }, abduction: null, twist: null },
          rest: root(0),
        },
      ],
    };
    const speaking: IAutoMovieExpression = {
      preset: "neutral",
      intensity: 0,
      blendshapes: [{ channel: "jawOpen", weight: 0.5 }],
    };
    const object: THREE.Group = new THREE.Group();
    const hips: THREE.Bone = new THREE.Bone();
    const jaw: THREE.Bone = new THREE.Bone();
    object.add(hips);
    hips.add(jaw);
    const frames: IAutoMovieRenderViewerFrame[] = [];
    const clip: IAutoMovieMotion = motion("speak", 0, 0);
    const player: IPlayer = createPlayer(
      {
        object,
        bones: new Map<AutoMovieHumanoidBone, THREE.Object3D>([
          ["hips", hips],
          ["jaw", jaw],
        ]),
        parts: new Map(),
        expressionJoints: [{ channel: "jawOpen", joint: "jaw", flexion: 24, abduction: 0, twist: 0 }],
        afterAutoMovieFrame: (frame: IAutoMovieRenderViewerFrame): void => {
          frames.push(frame);
        },
      },
      skeleton,
      {
        ...clip,
        keyframes: clip.keyframes.map((key) => ({ ...key, expression: speaking })),
      },
      undefined,
      true,
      undefined,
    );
    updatePlayer(player, 1);
    const opened = frames[0]!.pose.joints.find((joint) => joint.bone === "jaw");
    assert.ok(Math.abs((opened?.flexion ?? 0) - 12) <= 1e-12);
    // The jaw turns 12 degrees about its flexion axis, X.
    assert.ok(Math.abs(2 * Math.atan2(Math.abs(jaw.quaternion.x), jaw.quaternion.w) - (12 * Math.PI) / 180) <= 1e-9);
    assert.deepEqual(frames[0]!.expression, speaking);
  });
});

describe("readPlayerExpression", (): void => {
  test("gives no expression before the first update and the sampled one after", (): void => {
    const { player } = fixture();
    assert.equal(readPlayerExpression(player), null);
    updatePlayer(player, 1);
    assert.deepEqual(readPlayerExpression(player), HAPPY);
  });
});

describe("setPlayerMotion", (): void => {
  test("samples the new motion from the next update on, keeping the update clock", (): void => {
    const { player, object, frames } = fixture();
    updatePlayer(player, 1);
    setPlayerMotion(player, motion("run", 4, 6));
    assert.equal(object.position.x, 1);
    updatePlayer(player, 1.5);
    // 1.5 s of 2 s from 4 m to 6 m.
    assert.deepEqual([object.position.x, frames[1]?.deltaSeconds], [5.5, 0.5]);
  });
});

describe("the player's read cursor", (): void => {
  /** A three-keyframe motion, so a read after the first second lands in segment 1. */
  function threeKeys(id: string): IAutoMovieMotion {
    const [first, last] = motion(id, 0, 2).keyframes;
    return { ...motion(id, 0, 2), keyframes: [first!, { ...first!, time: 1, pose: { skeleton: "rig", root: root(1), joints: [] } }, last!] };
  }

  test("starts fresh, follows frame-ordered reads and restarts with a new clip", (): void => {
    const { player } = fixture();
    assert.equal(player.cursor.segment, 0);
    setPlayerMotion(player, threeKeys("three"));
    updatePlayer(player, 1.5);
    assert.equal(player.cursor.segment, 1);
    setPlayerMotion(player, threeKeys("again"));
    assert.equal(player.cursor.segment, 0);
  });

  test("reads the same pose whatever segment the cursor holds", (): void => {
    const { player, object } = fixture();
    setPlayerMotion(player, threeKeys("three"));
    updatePlayer(player, 0.5);
    updatePlayer(player, 1.5);
    updatePlayer(player, 0.5);
    assert.equal(object.position.x, 0.5);
  });

  test("preserves bit-exact poses across monotone, reversed, shuffled and repeated reads on long clips", (): void => {
    const keyCount: number = 64;
    const dense: IAutoMovieMotion = {
      id: "dense-64",
      skeleton: "rig",
      duration: keyCount - 1,
      loop: "none",
      keyframes: Array.from(
        { length: keyCount },
        (_: unknown, index: number) => ({
          time: index,
          pose: { skeleton: "rig", root: root(index * 0.5), joints: [] },
          expression: HAPPY,
          easing: "linear" as const,
          bezier: null,
        }),
      ),
    };
    const queryTimes: number[] = [];
    for (let i: number = 0; i < keyCount - 1; ++i)
      for (const offset of [0, 0.25, 0.5, 0.75]) queryTimes.push(i + offset);
    queryTimes.push(keyCount - 1);

    // Reference: fresh player without carried cursor state (reset to 0 before each read).
    const reference: IFixture = fixture();
    setPlayerMotion(reference.player, dense);
    const expected: number[] = queryTimes.map((t: number): number => {
      reference.player.cursor.segment = 0;
      updatePlayer(reference.player, t);
      return reference.object.position.x;
    });

    // Forward monotone, reversed, repeated and deterministic shuffled orders must match bit-exact.
    const carried: IFixture = fixture();
    setPlayerMotion(carried.player, dense);
    for (let i: number = 0; i < queryTimes.length; ++i) {
      updatePlayer(carried.player, queryTimes[i]!);
      assert.ok(Object.is(carried.object.position.x, expected[i]));
    }
    assert.equal(carried.player.cursor.segment, keyCount - 2);
    for (let i: number = queryTimes.length - 1; i >= 0; --i) {
      updatePlayer(carried.player, queryTimes[i]!);
      assert.ok(Object.is(carried.object.position.x, expected[i]));
    }
    for (let step: number = 0; step < queryTimes.length; ++step) {
      const idx: number = (step * 37 + 11) % queryTimes.length;
      updatePlayer(carried.player, queryTimes[idx]!);
      assert.ok(Object.is(carried.object.position.x, expected[idx]));
    }
    // Repeated reads at the exact same interior second leave the cursor and pose unchanged.
    updatePlayer(carried.player, 12.25);
    const seg: number = carried.player.cursor.segment;
    for (let r: number = 0; r < 5; ++r) {
      updatePlayer(carried.player, 12.25);
      assert.equal(carried.player.cursor.segment, seg);
      assert.ok(Object.is(carried.object.position.x, 12.25 * 0.5));
    }
  });
});
