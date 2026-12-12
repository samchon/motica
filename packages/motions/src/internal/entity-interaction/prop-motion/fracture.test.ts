import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineGeometry, AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionPose,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieMotionProp } from "../../../entity/AutoMovieMotionProp";
import { fracture } from "./fracture";

describe("fracture", () => {
  test("splits the hull at the bisector of two ordered sites into closed shards of their volumes", () => {
    const { at } = admitted(fracture(props()));
    const placed = at(4.25)!;
    assert.deepEqual(placed.shards.map(({ site }) => site), [0, 1]);
    for (const [i, volume] of [5 / 8, 3 / 8].entries()) {
      const topology = AutoMovieEngineGeometry.inspectMeshTopology(placed.shards[i]!.mesh);
      assert.ok(topology.watertight, `shard ${i} watertight`);
      assert.equal(topology.degenerate, 0);
      assert.ok(Math.abs(topology.volume - volume) < 1e-9, `shard ${i} volume`);
    }
  });

  test("replaces the moving source at its cue and holds the cue pose, reading the source once", () => {
    const reads = { poses: 0 };
    const { instant, at } = admitted(fracture(props(reads)));
    assert.deepEqual(instant, { name: "fracture", time: 4.25 });
    assert.equal(reads.poses, 1);
    assert.equal(at(4.25 - 1e-9), null);
    const cue = at(4.25)!;
    for (const t of [8, 4.25, 5, 4.25])
      assert.equal(at(t), cue, `t=${t}`);
    near(cue.frame.position, { x: 5.5, y: 2, z: -4 });
    assert.deepStrictEqual(cue.frame.rotation, QUARTER);
    assert.equal(reads.poses, 1);

    // A quarter turn about +Y maps the split along local +X onto world -Z.
    const place = AutoMovieEngineRigidTransform.preparePoint(cue.frame);
    for (const [i, expected] of [
      { min: { x: 5.5, y: 2, z: -5 }, max: { x: 6.5, y: 3, z: -4.375 } },
      { min: { x: 5.5, y: 2, z: -4.375 }, max: { x: 6.5, y: 3, z: -4 } },
    ].entries()) {
      const { min, max } = bounds(cue.shards[i]!.mesh.positions, place);
      near(min, expected.min);
      near(max, expected.max);
    }
  });

  test("refuses a cue outside the source, a linked source and a hull or sites it cannot split", () => {
    const base = props();
    const { corners, sites } = base.geometry;
    const linked: Source = {
      ...base.source,
      entity: {
        ...ENTITY,
        rig: { ...ENTITY.rig, bones: [...ENTITY.rig.bones, { ...ENTITY.rig.bones[0]!, bone: "panel", parent: "body" }] },
      },
    };
    for (const [label, change, type, axis] of [
      ["before the source", { time: 2.999 }, "time", "time"],
      ["after the source", { time: 5.001 }, "time", "time"],
      ["a linked source", { source: linked }, "entity", "source.entity.rig"],
      ["one site", { geometry: { corners, sites: [sites[0]!] } }, "geometry", "geometry.sites"],
      ["a flat hull", { geometry: { corners: corners.filter(({ z }) => z === 0), sites } }, "mesh", "$input.corners"],
      ["repeated sites", { geometry: { corners, sites: [sites[0]!, sites[0]!] } }, "mesh", "$input.sites[1]"],
      ["an outside site", { geometry: { corners, sites: [sites[0]!, { x: 2, y: 0.5, z: 0.5 }] } }, "mesh", "$input.sites[1]"],
    ] as const) {
      const refused = fracture({ ...base, ...change });
      assert.equal(refused.success, false, label);
      if (refused.success) continue;
      assert.equal(refused.value, null, label);
      const finding = refused.errors[0]!;
      assert.equal(finding.domain === "geometry" ? finding.kind : finding.cause, type, label);
      assert.equal(finding.domain === "geometry" ? finding.path : finding.axis, axis, label);
    }
  });
});

type Link = "body" | "panel";
type Source = AutoMovieMotionProp.IFracture<Link>["source"];

const QUARTER: IAutoMovieQuaternion = { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 };

/** A single fixed root link. */
const ENTITY: IAutoMovieEntity<Link> = {
  id: "block",
  profile: null,
  rig: {
    id: "block",
    bones: [
      {
        bone: "body",
        parent: null,
        joint: { type: "fixed" },
        rest: { translation: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
      },
    ],
  },
  bodies: [],
  sites: [],
  slots: [],
  effectors: [],
};

/**
 * A quarter-turned unit cube sliding along +X at 2 m/s from (3, 2, -4) over
 * 3 s to 5 s, split by two sites at 4.25 s. The source counts its pose reads.
 */
function props(reads: { poses: number } = { poses: 0 }): AutoMovieMotionProp.IFracture<Link> {
  const corners: IAutoMovieVector3[] = [];
  for (let i: number = 0; i < 8; ++i) corners.push({ x: i & 1, y: (i >> 1) & 1, z: (i >> 2) & 1 });
  const source = {
    entity: ENTITY,
    start: 3,
    end: 5,
    cycles: [],
    instants: [],
    pose: (t: number): IAutoMovieMotionPose<Link> => {
      ++reads.poses;
      return { root: { position: { x: 3 + 2 * (t - 3), y: 2, z: -4 }, rotation: QUARTER }, links: {}, travels: {} };
    },
    rate: (): null => null,
  } satisfies IAutoMovieMotionEntityPlan<Link>;
  return {
    source: source as Source,
    time: 4.25,
    geometry: { corners, sites: [{ x: 5 / 8, y: 1 / 2, z: 1 / 2 }, { x: 1 / 8, y: 1 / 2, z: 1 / 2 }] },
  };
}

/** The plan of an admitted fracture. */
function admitted(result: ReturnType<typeof fracture>): AutoMovieMotionProp.IFracturePlan {
  if (!result.success) throw new Error(result.errors[0]!.fix);
  assert.ok(result.value !== null);
  return result.value;
}

/** World-axis bounds of placed packed vertices. */
function bounds(
  vertices: readonly number[],
  place: (p: IAutoMovieVector3) => IAutoMovieVector3,
): { min: IAutoMovieVector3; max: IAutoMovieVector3 } {
  const min: IAutoMovieVector3 = { x: Infinity, y: Infinity, z: Infinity };
  const max: IAutoMovieVector3 = { x: -Infinity, y: -Infinity, z: -Infinity };
  for (let i: number = 0; i < vertices.length; i += 3) {
    const p: IAutoMovieVector3 = place({ x: vertices[i]!, y: vertices[i + 1]!, z: vertices[i + 2]! });
    for (const axis of ["x", "y", "z"] as const) {
      min[axis] = Math.min(min[axis], p[axis]);
      max[axis] = Math.max(max[axis], p[axis]);
    }
  }
  return { min, max };
}

/** Assert two points agree within 1e-9 on every axis. */
function near(a: IAutoMovieVector3, b: IAutoMovieVector3): void {
  for (const axis of ["x", "y", "z"] as const)
    assert.ok(Math.abs(a[axis] - b[axis]) < 1e-9, `${axis}: ${a[axis]} vs ${b[axis]}`);
}
