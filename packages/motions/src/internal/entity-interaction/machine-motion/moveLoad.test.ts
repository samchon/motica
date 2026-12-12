import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieEntity, IAutoMovieTransform } from "@automovie/interface";

import { fixtureEntities } from "../../test/motions/fixtureEntities";
import type { AutoMovieMotionMachine } from "../../../entity/AutoMovieMotionMachine";
import { moveLoad } from "./moveLoad";

describe("moveLoad", () => {
  test("cues grip at the approach end and release at the last carry end on both plans", () => {
    const { machine, load } = run(props());
    for (const plan of [machine, load])
      assert.deepEqual(plan.instants, [
        { name: "grip", time: 2 },
        { name: "release", time: 5 },
      ]);
    assert.equal(load.start, 2);
    assert.equal(load.end, 5);
  });

  test("holds the load until grip, carries it rigidly on the holder and holds it where released, in any read order", () => {
    const { load } = run(props());
    for (const [t, x, y] of [
      [6, 2.25, 0.75],
      [1, 0.25, 0.75],
      [3, 0.25, 2.75],
      [4, 2.25, 2.75],
      [5, 2.25, 0.75],
      [2, 0.25, 0.75],
      [3, 0.25, 2.75],
    ] as const) {
      const { position } = load.pose(t).root;
      assert.ok(
        Math.abs(position.x - x) < 1e-9 && Math.abs(position.y - y) < 1e-9 && Math.abs(position.z) < 1e-9,
        `${t} s: ${position.x}, ${position.y}, ${position.z}`,
      );
    }
  });

  test("retreats the empty machine after release", () => {
    const { machine } = run(props());
    assert.ok(Math.abs(machine.pose(6).travels.trolley!) < 1e-9);
    assert.ok(Math.abs(machine.pose(6).travels.hoist!) < 1e-9);
  });

  test("refuses a drive that jumps between phases and keeps the payload at its entry", () => {
    const disconnected = moveLoad({ ...props(), retreat: { end: 6, moves: [{ link: "hoist", from: 2, to: 0 }] } });
    assert.equal(disconnected.success, false);
    if (!disconnected.success) {
      assert.equal(disconnected.errors[0]?.path, "$input.tracks[4].profile");
      assert.deepEqual(disconnected.value.load.pose(5).root, props().loadPlacement);
      assert.deepEqual(disconnected.value.load.instants, []);
    }
  });
});

type Machine = "base" | "hoist" | "trolley";

/** A gantry gripping a load 0.75 m up, lifting it 2 m, traversing 2 m and lowering it back. */
function props(): AutoMovieMotionMachine.IHandling<Machine, "root"> {
  return {
    entity: GANTRY,
    placement: fixtureEntities.ORIGIN,
    load: LOAD,
    loadPlacement: { ...fixtureEntities.ORIGIN, position: { x: 0.25, y: 0.75, z: 0 } },
    holder: "hoist",
    start: 1,
    approach: { end: 2, moves: [{ link: "hoist", from: 0, to: 1 }] },
    carry: [
      { end: 3, moves: [{ link: "hoist", from: 1, to: 3 }] },
      { end: 4, moves: [{ link: "trolley", from: 0, to: 2 }] },
      { end: 5, moves: [{ link: "hoist", from: 3, to: 1 }] },
    ],
    retreat: {
      end: 6,
      moves: [
        { link: "hoist", from: 1, to: 0 },
        { link: "trolley", from: 2, to: 0 },
      ],
    },
  };
}

/** The admitted machine and load plans. */
function run(input: AutoMovieMotionMachine.IHandling<Machine, "root">) {
  const result = moveLoad(input);
  if (!result.success) throw new Error(result.errors.map(({ reason }) => reason).join("\n"));
  return result.value;
}

/** A rest frame with an identity orientation and scale. */
function rest(x: number, y: number, z: number): IAutoMovieTransform {
  return { translation: { x, y, z }, rotation: fixtureEntities.ORIGIN.rotation, scale: { x: 1, y: 1, z: 1 } };
}

const GANTRY: IAutoMovieEntity<Machine> = {
  id: "gantry",
  profile: null,
  rig: {
    id: "gantry",
    bones: [
      { bone: "base", parent: null, rest: rest(0, 0, 0), joint: { type: "fixed" } },
      {
        bone: "trolley",
        parent: "base",
        rest: rest(0, 0, 0),
        joint: { type: "prismatic", axis: { x: 1, y: 0, z: 0 }, limit: { type: "range", min: 0, max: 2 } },
      },
      {
        bone: "hoist",
        parent: "trolley",
        rest: rest(0, 0, 0),
        joint: { type: "prismatic", axis: { x: 0, y: 1, z: 0 }, limit: { type: "range", min: 0, max: 3 } },
      },
    ],
  },
  bodies: [],
  sites: [],
  slots: [],
  effectors: [],
};

const LOAD: IAutoMovieEntity<"root"> = {
  id: "load",
  profile: null,
  rig: { id: "load", bones: [{ bone: "root", parent: null, rest: rest(0, 0, 0), joint: { type: "fixed" } }] },
  bodies: [],
  sites: [],
  slots: [],
  effectors: [],
};
