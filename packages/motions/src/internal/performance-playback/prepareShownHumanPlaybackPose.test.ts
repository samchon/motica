import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEnginePhysicsCache } from "@automovie/engine";
import type {
  IAutoMoviePhysicalProfile,
  IAutoMoviePose,
  IAutoMovieRigidTransform,
} from "@automovie/interface";


import type { IHumanSimulationReading } from "../simulation-playback/IHumanSimulationReading";
import { prepareShownHumanPlaybackPose } from "./prepareShownHumanPlaybackPose";

test("shows a simulation prefix through its last sample before returning to authored motion", () => {
  const samples: number[] = [];
  const window: IHumanSimulationReading = {
    ...windowOf(1, 2, false, (local) => samples.push(local), () => {}),
    record: null,
  };
  const later = windowOf(4, 5, false, () => {}, () => {});
  const base: IAutoMoviePose = {
    skeleton: "hips",
    root: {
      translation: NEUTRAL.position,
      rotation: NEUTRAL.rotation,
      scale: { x: 1, y: 1, z: 1 },
    },
    joints: [],
  };
  for (const windows of [[window], [window, later]]) {
    const read = prepareShownHumanPlaybackPose(windows, "actor")!;
    assert.strictEqual(read(0.5, base), base);
    assert.deepEqual(read(2, base).root?.translation, { x: 1, y: 1, z: 1 });
    assert.strictEqual(read(2.1, base), base);
  }
  assert.deepEqual(samples, [1, 1]);
});

test("composes nested bakes in authored order across exact boundaries and seeks", () => {
  const nested = 128;
  // Coprime stride gives a bake order unrelated to either boundary order.
  const ranks = Array.from(
    { length: nested },
    (_, ordinal) => (37 * ordinal) % nested,
  );
  const bounds = [
    ...ranks.map((rank) => ({ start: 1 + rank, end: 257 - rank, held: false })),
    { start: 257, end: 258, held: false },
    { start: 260, end: 263, held: true },
  ];
  const endReads = bounds.map(() => 0);
  type ISample = [ordinal: number, localSecond: number];
  const samples: ISample[] = [];
  const windows = bounds.map((bound, ordinal) =>
    windowOf(
      bound.start,
      bound.end,
      bound.held,
      (local) => samples.push([ordinal, local]),
      () => {
        endReads[ordinal] = endReads[ordinal]! + 1;
      },
    ),
  );
  const base: IAutoMoviePose = {
    skeleton: "hips",
    root: {
      translation: NEUTRAL.position,
      rotation: NEUTRAL.rotation,
      scale: { x: 1, y: 1, z: 1 },
    },
    joints: [],
  };
  assert.equal(prepareShownHumanPlaybackPose(windows, "other"), undefined);
  const read = prepareShownHumanPlaybackPose(windows, "actor")!;
  assert.deepEqual(endReads, bounds.map(() => 1));
  assert.deepEqual(samples, []);

  // The largest active nested rank decreases at its exact end second.
  const queries: readonly [
    second: number,
    nestedRank: number,
    extra?: ISample,
  ][] = [
    [128, 127],
    [259, -1],
    [130, 126],
    [260, -1, [129, 0]],
    [1, 0],
    [257, -1, [128, 0]],
    [258, -1],
    [129.5, 127],
    [0, -1],
    [265, -1, [129, 3]],
    [128, 127],
  ];
  for (const [second, nestedRank, extra] of queries) {
    const expected: ISample[] = ranks.flatMap((rank, ordinal): ISample[] =>
      rank <= nestedRank ? [[ordinal, second - 1 - rank]] : [],
    );
    if (extra !== undefined) expected.push(extra);
    const pose = read(second, base);

    assert.deepEqual(samples.splice(0), expected, `window reads at ${second} s`);
    if (expected.length === 0) assert.strictEqual(pose, base);
    else
      assert.deepEqual(pose.root?.translation, {
        x: bounds[expected.at(-1)![0]]!.start,
        y: expected.reduce((sum, [, local]) => sum + local, 0),
        z: expected.length,
      });
  }
  assert.deepEqual(endReads, bounds.map(() => 1));
});

const NEUTRAL: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};
const PROFILE: IAutoMoviePhysicalProfile = {
  id: "hips",
  mass: 1,
  centerOfMass: NEUTRAL.position,
  joints: [],
  materials: [
    { id: "solid", friction: 0, restitution: 0, compliance: 0, damping: 0 },
  ],
  segments: [
    {
      bone: "hips",
      mass: 1,
      neutral: NEUTRAL,
      centerOfMass: NEUTRAL.position,
      inertia: { x: 0.1, y: 0.1, z: 0.1 },
      inertiaRotation: NEUTRAL.rotation,
      shapes: [
        {
          id: "hips",
          material: "solid",
          transform: NEUTRAL,
          kind: "sphere",
          radius: 0.5,
        },
      ],
    },
  ],
  provenance: "A rigid sphere used only to identify the recorded segment.",
};

function windowOf(
  start: number,
  end: number,
  last: boolean,
  sample: (local: number) => void,
  readEnd: () => void,
): IHumanSimulationReading {
  const duration = end - start;
  const rate = 120;
  const steps = duration * rate;
  return {
    start,
    record: {
      window: { start, end, subjects: ["actor"] },
      mode: { kind: "simulated" },
      simulation: {
        input: {
          duration,
          rate,
          gravity: { x: 0, y: -9.81, z: 0 },
          floor: 0,
          floorBounds: {
            min: { x: -1, z: -1 },
            max: { x: 1, z: 1 },
            thickness: 1,
          },
          bodies: [],
          impulses: [],
          checkpointEvery: steps,
          yieldEvery: steps,
          maximumSteps: steps,
          maximumSegments: 1,
        },
        cache: new AutoMovieEnginePhysicsCache(`${start}-${end}`, rate, duration),
        recomputedSteps: 0,
        tracking: [],
        trackingAt: () => [],
      },
    },
    get end(): number {
      readEnd();
      return end;
    },
    last,
    owned: () => () => "dynamic",
    performers: [
      {
        subject: "actor",
        profile: PROFILE,
        frame: (local) => {
          sample(local);
          return {
            hips: {
              position: { x: start, y: local, z: 0 },
              rotation: NEUTRAL.rotation,
              velocity: NEUTRAL.position,
              angularVelocity: NEUTRAL.position,
            },
          };
        },
        read: (base, frame) => {
          const root = base.root!;
          const offset = frame.hips!.position;
          return {
            ...base,
            root: {
              ...root,
              translation: {
                x: offset.x,
                y: root.translation.y + offset.y,
                z: root.translation.z + 1,
              },
            },
          };
        },
      },
    ],
  };
}
