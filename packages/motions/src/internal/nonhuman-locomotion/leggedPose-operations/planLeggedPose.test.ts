import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineEntity,
  AutoMovieEngineMotionCycle,
  AutoMovieEngineMotionTrajectoryPlanner,
} from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieJointSpherical,
  IAutoMovieMotionLegged,
  IAutoMovieMotionPose,
  IAutoMovieQuaternion,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ILeggedPoseProps } from "./ILeggedPoseProps";
import { planLeggedPose } from "./planLeggedPose";

type Link = "body" | "mount" | "hip" | "knee" | "hoof";

const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const BALL: IAutoMovieJointSpherical = {
  type: "spherical",
  axes: {
    flexion: { x: 1, y: 0, z: 0 },
    abduction: { x: 0, y: 0, z: 1 },
    twist: { x: 0, y: 1, z: 0 },
  },
  limit: { type: "free" },
};
const LEG: readonly Link[] = ["hip", "knee", "hoof"];
const SHANK: readonly Link[] = ["knee", "hoof"];
/** The sole's reach behind the hoof, which gives a two-link chain its bend, metres. */
const SOLE: number = 0.25;

describe("planLeggedPose", () => {
  test("lowers the body and its limb mount while retaining the planted sole", () => {
    const plan = planLeggedPose(fixture(entity(1, LEG)).props);
    assert.ok(!("success" in plan), "the support fixture must be admitted");
    assert.deepEqual([plan.start, plan.end], [0, 2]);
    const reader = AutoMovieEngineEntity.prepare(entity(1, LEG));
    // The leg's two links each span sqrt(65)/8 m, of which the cap admits 97%.
    // The hip starts 2 m above ground and the sole plants halfway along the path.
    const softReach: number = (0.97 * Math.sqrt(65)) / 4;
    const offGrid: number = 1.9375;
    const offGridPose: IAutoMovieMotionPose<Link> = plan.pose(offGrid);
    for (const [time, height] of [
      [offGrid, Math.sqrt(softReach ** 2 - (0.25 * (offGrid - 1)) ** 2) - 2],
      [0, Math.sqrt(softReach ** 2 - 0.25 ** 2) - 2],
      [1, -0.125],
      [2, Math.sqrt(softReach ** 2 - 0.25 ** 2) - 2],
    ] as const) {
      const pose: IAutoMovieMotionPose<Link> = plan.pose(time);
      assert.ok(Math.abs(pose.root.position.y - height) <= 1e-9, `root at ${time} s`);
      const sole = reader.pose(pose).effectors.foot!;
      assert.ok(
        Math.hypot(sole.position.x, sole.position.y, sole.position.z - 0.25) <= 1e-9,
        `position of the planted sole at ${time} s`,
      );
      const { x, y, z, w } = sole.rotation;
      assert.ok(
        2 * Math.atan2(Math.hypot(x, y, z), Math.abs(w)) <= 1e-9,
        `attitude of the planted sole at ${time} s`,
      );
    }
    assert.deepEqual(plan.pose(offGrid), offGridPose);
    assert.deepEqual(plan.pose(-0.25), plan.pose(0));
    assert.deepEqual(plan.pose(2.25), plan.pose(2));
  });

  test("plants the sole on a supplied lower ground at its rest attitude", () => {
    // test_motions_legged_footmarks scenario 2: an impressed ground 5 mm down
    // with no normal lowers the plant and keeps the level attitude.
    const { props } = fixture(entity(1, LEG));
    const plan = planLeggedPose({ ...props, ground: { height: (): number => -0.005 } });
    assert.ok(!("success" in plan), reason(plan));
    const reader = AutoMovieEngineEntity.prepare(entity(1, LEG));
    for (const time of [0, 1, 2]) {
      const sole = reader.pose(plan.pose(time)).effectors.foot!;
      assert.ok(
        Math.hypot(sole.position.x, sole.position.y + 0.005, sole.position.z - 0.25) <= 1e-9,
        `position of the planted sole at ${time} s`,
      );
      const { x, y, z, w } = sole.rotation;
      assert.ok(2 * Math.atan2(Math.hypot(x, y, z), Math.abs(w)) <= 1e-9, `attitude at ${time} s`);
    }
  });

  test("refuses an effector without a prepared stance", () => {
    const { props } = fixture(entity(1, LEG));
    const result = planLeggedPose({
      ...props,
      footfalls: { ...props.footfalls, stances: [] },
    });
    assert.ok("success" in result && result.success === false);
    assert.deepEqual([result.axis, result.value], ["trajectory", "foot"]);
    assert.equal(result.findings?.length, 1);
    assert.equal(result.findings[0]!.path, "$input.stances");
    assert.equal(result.findings[0]!.kind, "range");
    assert.equal(result.findings[0]!.value, 0);
    assert.equal(result.findings[0]!.fix, "Supply a stance window.");
  });

  test("keeps both timing findings on an overlapping stance with a reversed window", (): void => {
    const { props } = fixture(entity(1, LEG));
    const stance: typeof props.footfalls.stances[number] = props.footfalls.stances[0]!;
    const result: ReturnType<typeof planLeggedPose<"walk", "foot", Link>> = planLeggedPose({
      ...props,
      footfalls: {
        ...props.footfalls,
        stances: [stance, { ...stance, start: 1, end: 0.5 }],
      },
    });
    assert.ok("success" in result && !result.success);
    assert.deepEqual(result.findings?.map(({ path }) => path), [
      "$input.stances[1].end",
      "$input.stances[1].start",
    ]);
    assert.deepEqual(result.findings?.map(({ kind }) => kind), ["temporal", "temporal"]);
  });

  test("translates a height-capped carriage instead of reading its frames again", () => {
    // The 2 m hip lies beyond the leg's soft reach, so both keys of the
    // planted walk are capped. Each carried key reads the frames of the
    // limb's first joint and the link it hangs from once, at the uncapped
    // body, and the cap lowers them without another read.
    const { props, counts } = fixture(entity(1, LEG));
    const plan = planLeggedPose(props);
    assert.ok(!("success" in plan), reason(plan));
    assert.deepEqual(counts.reads("hip,mount"), [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0.5 },
    ]);
    assert.ok(plan.pose(0).root.position.y < 0);
    assert.ok(plan.pose(2).root.position.y < 0);
  });

  test("verifies an inexact chain's tip from its unchanged parent frame", () => {
    // The locked hip twist prevents the unrestricted closure. Flexion can hold
    // the sole on the sagittal course, so each key verifies the real tip.
    const free = fixture(entity(1.06, LEG, SOLE, ["twist"]));
    const plan = planLeggedPose(free.props);
    assert.ok(!("success" in plan), reason(plan));
    assert.ok(free.counts.spherical > 0);
    assert.deepEqual(free.counts.reads("hoof"), []);
    // A capped carriage holds translated frames, which only a full read verifies.
    const capped = fixture(entity(0.7, LEG, SOLE, ["twist"]));
    const lowered = planLeggedPose(capped.props);
    assert.ok(!("success" in lowered), reason(lowered));
    assert.ok(lowered.pose(0).root.position.y < 0);
    assert.equal(capped.counts.spherical, 0);
    assert.ok(capped.counts.reads("hoof").length > 0);
  });

  test("refuses a planted sole that the shank can reach only by tilting it", () => {
    // With the hip outside the driven chain, the prescribed flat sole puts
    // the hoof joint 59 mm inside the shank's only possible radius at entry.
    const { props } = fixture(entity(1.06, SHANK, SOLE));
    const result = planLeggedPose(props);
    assert.ok("success" in result && result.success === false);
    assert.equal(result.axis, "entity.effectors");
    assert.match(result.reason, /planted foot misses its attitude/);
  });

  test("prepares nothing more while the plan is sampled in any order", () => {
    for (const rig of [entity(1, LEG), entity(1.06, LEG, SOLE, ["twist"])]) {
      const { props, counts } = fixture(rig);
      const plan = planLeggedPose(props);
      assert.ok(!("success" in plan), reason(plan));
      const prepared: number = counts.prepared;
      const times: number[] = [0, 0.5, 1, 1.5, 2, 0.25, 1.75];
      const forward = times.map((t: number) => plan.pose(t));
      assert.deepEqual([...times].reverse().map((t: number) => plan.pose(t)).reverse(), forward);
      const shuffled: number[] = [1, 6, 3, 0, 5, 2, 4];
      assert.deepEqual(
        shuffled.map((i: number) => plan.pose(times[i]!)),
        shuffled.map((i: number) => forward[i]),
      );
      assert.equal(counts.prepared, prepared);
    }
  });
});

interface ICounts {
  /** Readers bound by `links` and `prepareSphericalPath`. */
  prepared: number;
  /** Spherical path reads. */
  spherical: number;
  /** The root of each read by the links reader bound to these comma-joined links. */
  reads(only: string): readonly IAutoMovieVector3[];
}

/** The refusal's reason, for an assertion message. */
function reason(result: object): string {
  return "reason" in result ? String(result.reason) : "";
}

/**
 * A one-legged support rig whose thigh and shank each span `scale * sqrt(65)/8` m,
 * its foot driven by `chain` and its sole `sole` m behind the hoof. The hip can
 * lock selected axes while the other joints remain spherical.
 */
function entity(
  scale: number,
  chain: readonly Link[],
  sole: number = 0,
  locked?: IAutoMovieJointSpherical["locked"],
): IAutoMovieEntity<Link> {
  return {
    id: "support",
    profile: null,
    rig: {
      id: "support",
      bones: [
        { bone: "body", parent: null, rest: at(0, 0), joint: { type: "fixed" } },
        { bone: "mount", parent: "body", rest: at(0.5, 0), joint: { type: "fixed" } },
        { bone: "hip", parent: "mount", rest: at(1.5, 0), joint: { ...BALL, locked } },
        { bone: "knee", parent: "hip", rest: at(-scale, 0.125 * scale), joint: BALL },
        { bone: "hoof", parent: "knee", rest: at(-scale, -0.125 * scale), joint: BALL },
      ],
    },
    bodies: [],
    sites: [],
    slots: [],
    effectors: [
      {
        id: "foot",
        kind: "foot",
        side: "left",
        link: "hoof",
        chain: [...chain],
        contact: { position: { x: 0, y: 0, z: -sole }, rotation: IDENTITY },
      },
    ],
  };
}

/** The pose props over a half-metre walk, with a prepared reader that counts its binds and reads. */
function fixture(rig: IAutoMovieEntity<Link>): {
  props: ILeggedPoseProps<"walk", "foot", Link>;
  counts: ICounts;
} {
  const reads = new Map<string, IAutoMovieVector3[]>();
  const counts: ICounts = {
    prepared: 0,
    spherical: 0,
    reads: (only: string): readonly IAutoMovieVector3[] => reads.get(only) ?? [],
  };
  const source: IAutoMovieEntity.IPrepared<Link, string> = AutoMovieEngineEntity.prepare(rig);
  const prepared: IAutoMovieEntity.IPrepared<Link, string> = {
    ...source,
    links: (only: readonly Link[]) => {
      ++counts.prepared;
      const key: string = only.join();
      const read = source.links!(only);
      return (pose: IAutoMovieMotionPose<Link>) => {
        reads.set(key, [...(reads.get(key) ?? []), { ...pose.root.position }]);
        return read(pose);
      };
    },
    prepareSphericalPath: (parent: Link, links: readonly Link[]) => {
      ++counts.prepared;
      const read = source.prepareSphericalPath?.(parent, links);
      return read === undefined
        ? undefined
        : (frame, rotations) => {
            ++counts.spherical;
            return read(frame, rotations);
          };
    },
  };
  const trajectory = AutoMovieEngineMotionTrajectoryPlanner.plan({
    start: { x: 0, z: 0, heading: 0 },
    legs: [{ kind: "straight", length: 0.5 }],
    cruise: 0.25,
    startSpeed: 0.25,
    endSpeed: 0.25,
  });
  assert.ok(trajectory.success);
  const cycle = AutoMovieEngineMotionCycle.prepareFromTime({
    name: "stride",
    start: 0,
    frequency: 0.25,
  });
  assert.ok(cycle.success);
  const footfalls: IAutoMovieMotionLegged.IPlan<"walk", "foot"> = {
    cycle: cycle.value,
    strides: [
      {
        index: 0,
        start: 0,
        end: 4,
        gait: "walk",
        lead: "left",
        footfalls: [{ effector: "foot", touchdown: 0, duty: 0.5 }],
        settled: 1,
        pairs: [],
      },
    ],
    stances: [{ effector: "foot", count: 1, stride: 0, start: 0, end: 2 }],
    instants: [],
  };
  return {
    counts,
    props: {
      reading: {
        table: {
          limbs: [{ effector: "foot", pair: "support", side: "left" }],
          order: ["walk"],
          gaits: {
            walk: {
              rows: [{ speed: 0.25, stride: 4, deviation: 0, stance: 2 }],
              phases: { foot: 0 },
              bob: 0.125,
              nod: { range: 0, timing: "bob" },
              fold: { support: 0 },
              lift: { support: 0 },
            },
          },
          reference: 1,
          hysteresis: 0,
          follow: { support: 0 },
        },
        pairs: ["support"],
        quadruped: false,
        scale: 1,
        tempo: 0,
        hip: 2,
        mass: undefined,
      },
      footfalls,
      trajectory: trajectory.value,
      entity: rig,
      prepared,
      neck: undefined,
      ground: undefined,
      withers: 1,
      lean: false,
      tail: undefined,
    },
  };
}

function at(y: number, z: number): IAutoMovieTransform {
  return {
    translation: { x: 0, y, z },
    rotation: IDENTITY,
    scale: { x: 1, y: 1, z: 1 },
  };
}
