import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeEquineGait, AutoMovieArchetypeQuadrupedLocomotion } from "@automovie/archetypes";
import { AutoMovieEngineMotionTrajectoryPlanner, AutoMovieEngineEntity, AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type { IAutoMovieMotionCycle, IAutoMovieMotionLegged, IAutoMovieMotionTrajectory, IAutoMovieGaitTable, IAutoMovieMotionEntityPlan, IAutoMovieArticulatedRig, IAutoMovieEntity, IAutoMovieJointSpherical, IAutoMovieQuaternion, IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";
import { plan as leggedPlan } from "./plan";
import { move as leggedMove } from "./move";
import type { ILeggedRefusal } from "../ILeggedRefusal";
import type { ILeggedPlanAdmitted } from "../ILeggedPlanAdmitted";

/** Assert a condition, naming the check. */
function predicate(title: string, condition: boolean): void {
  assert.ok(condition, title);
}

/** Assert deep equality, naming the check. */
function equals<T>(title: string, actual: T, expected: T): void {
  assert.deepEqual(actual, expected, title);
}

/**
 * Each gait lands its feet in its Hildebrand order and stands each for its duty
 * factor.
 *
 * Scenarios:
 *
 * 1. On a straight at a measured row's speed, at the table's reference height, a
 *    walk lands in the lateral sequence left hind, left fore, right hind, right
 *    fore (read cyclically), and a stride lasts the row's stride time.
 * 2. A trot lands each diagonal pair together.
 * 3. A canter on the left lead lands right hind, then left hind with right fore,
 *    then left fore; a gallop lands the hinds in turn, then the right fore,
 *    then the left fore (a transverse gallop).
 * 4. Each foot's stance over its stride is the row's stance over its stride time,
 *    and the published cycle's footfalls are the table's phases.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the footfall order of walk, trot, canter and gallop, the stride time and the duty factor checked at measured rows.
 * @evidence contracts/development/testing.md#behavioral-verification Plans real footfalls on the horse's table over real planned trajectories and reads the stances, strides and published cycle the law returns.
 * @evidence contracts/development/testing.md#independent-expectations Expected times are the table's own rows: stride time 0.904 s and fore stance 0.54 s at a 1.5 m/s walk, the published phases (walk 0, 0.5, 0.75, 0.25; trot diagonals equal; canter 0, 0.73, 0.73, 0.41; gallop 0, 0.78, 0.71, 0.42), and the FEI and transverse-gallop orders.
 */
describe("legged footfalls", () => {
  test("each gait lands its feet in its Hildebrand order and stands each for its duty", () => {
    const walk: IAutoMovieMotionLegged.IPlan = steady(1.5, "walk");
    const middle: IAutoMovieMotionLegged.IStride = walk.strides[6]!;
    predicate(
      "a walk stride lasts the row's stride time",
      nclose(middle.end - middle.start, 0.904, 1e-9),
    );
    equals(
      "a walk lands in lateral sequence",
      rotate(order(walk, middle), "leftHind"),
      ["leftHind", "leftFore", "rightHind", "rightFore"],
    );
    const fore: IAutoMovieMotionLegged.IStance = stanceOf(
      walk,
      "leftFore",
      middle,
    );
    predicate(
      "a walk's fore stands for the row's stance",
      nclose(fore.end - fore.start, 0.54, 1e-9),
    );
    equals(
      "the published footfalls are the table's walk phases",
      walk.cycle
        .footfalls((middle.start + middle.end) / 2)
        .map((f: IAutoMovieMotionCycle.IFootfall): [string, number] => [
          f.effector,
          round(f.touchdown),
        ]),
      [
        ["leftFore", 0],
        ["rightFore", 0.5],
        ["leftHind", 0.75],
        ["rightHind", 0.25],
      ],
    );

    const trot: IAutoMovieMotionLegged.IPlan = steady(3, "trot");
    const stride: IAutoMovieMotionLegged.IStride = trot.strides[6]!;
    predicate(
      "a trot lands each diagonal together",
      nclose(
        stanceOf(trot, "leftFore", stride).start,
        stanceOf(trot, "rightHind", stride).start,
        1e-9,
      ) &&
        nclose(
          stanceOf(trot, "rightFore", stride).start,
          stanceOf(trot, "leftHind", stride).start,
          1e-9,
        ),
    );

    const canter: IAutoMovieMotionLegged.IPlan = steady(5, "canter");
    const leftLead: IAutoMovieMotionLegged.IStride = canter.strides[6]!;
    equals(
      "a straight canters on the left lead",
      leftLead.lead,
      "left",
    );
    equals(
      "a left-lead canter lands trailing hind, diagonal, leading fore",
      order(canter, leftLead),
      ["rightHind", "leftHind", "rightFore", "leftFore"],
    );
    predicate(
      "a canter's middle beat lands its diagonal together",
      nclose(
        stanceOf(canter, "leftHind", leftLead).start,
        stanceOf(canter, "rightFore", leftLead).start,
        1e-9,
      ),
    );

    const gallop: IAutoMovieMotionLegged.IPlan = steady(8, "gallop");
    equals(
      "a gallop is transverse",
      order(gallop, gallop.strides[6]!),
      ["rightHind", "leftHind", "rightFore", "leftFore"],
    );
  });


  /* The horse's table read at its reference height. */
  const BODY: IAutoMovieMotionLegged.IBody = {
    withers: AutoMovieArchetypeEquineGait.REFERENCE,
    hip: 0.85,
    mass: 400,
  };

  /* A long straight at a constant speed in one commanded gait. */
  function steady(
    speed: number,
    gait: AutoMovieArchetypeEquineGait.Gait,
  ): IAutoMovieMotionLegged.IPlan {
    const result: IAutoMovieMotionTrajectory.IResult =
      AutoMovieEngineMotionTrajectoryPlanner.plan({
        start: { x: 0, z: 0, heading: 0 },
        legs: [{ kind: "straight", length: speed * 20 }],
        cruise: speed,
        startSpeed: speed,
        endSpeed: speed,
      });
    if (!result.success) throw new Error(result.errors[0]!.reason);
    const planned:
      | ILeggedPlanAdmitted
      | ILeggedRefusal = leggedPlan({
        table: AutoMovieArchetypeEquineGait.TABLE,
        body: BODY,
        trajectory: result.value,
        cues: [{ start: -1, end: 1_000, gait }],
      });
    if (!planned.success) throw new Error(`${planned.axis}: ${planned.reason}`);
    return planned.value;
  }

  /* The stance a foot lands in a stride. */
  function stanceOf(
    plan: IAutoMovieMotionLegged.IPlan,
    effector: string,
    stride: IAutoMovieMotionLegged.IStride,
  ): IAutoMovieMotionLegged.IStance {
    return plan.stances.find(
      (stance: IAutoMovieMotionLegged.IStance): boolean =>
        stance.effector === effector && stance.stride === stride.index,
    )!;
  }

  /* The feet in the order they land within a stride, ties in limb order. */
  function order(
    plan: IAutoMovieMotionLegged.IPlan,
    stride: IAutoMovieMotionLegged.IStride,
  ): string[] {
    return plan.stances
      .filter(
        (stance: IAutoMovieMotionLegged.IStance): boolean =>
          stance.stride === stride.index,
      )
      .sort(
        (
          a: IAutoMovieMotionLegged.IStance,
          b: IAutoMovieMotionLegged.IStance,
        ): number =>
          round(a.start) - round(b.start) ||
          TIE.indexOf(a.effector) - TIE.indexOf(b.effector),
      )
      .map((stance: IAutoMovieMotionLegged.IStance): string => stance.effector);
  }

  /* A cyclic footfall order read from a given foot. */
  function rotate(sequence: readonly string[], from: string): string[] {
    const k: number = sequence.indexOf(from);
    return [...sequence.slice(k), ...sequence.slice(0, k)];
  }

  /* Hinds before fores where two land together, as gait diagrams list a diagonal beat. */
  const TIE: readonly string[] = [
    "leftHind",
    "rightHind",
    "leftFore",
    "rightFore",
  ];

  function round(value: number): number {
    return Math.round(value * 1e9) / 1e9;
  }
});

/**
 * A legged plan obeys dynamic similarity, mirror symmetry, time shift and
 * determinism.
 *
 * Scenarios:
 *
 * 1. Froude: a horse four times as tall on a trajectory four times as long, at twice
 *    the speed with the same rates, lands every foot at twice the seconds, its
 *    walk-to-trot change included.
 * 2. Mirror: a canter on a trajectory that turns left takes the left lead, and on the
 *    mirrored trajectory the right lead, each foot landing when its mirror did.
 * 3. Time shift: the same trajectory begun later shifts every cue by as much.
 * 4. Determinism: two plans are equal, and the stride clock reads the same at
 *    shuffled seconds as in order.
 * 5. Individual tempo: two seeds give distinct cadences within the measured spread
 *    at the same canter speed, and an authored tempo takes precedence.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the four relations and the trajectories that exercise them.
 * @evidence contracts/development/testing.md#behavioral-verification Plans real footfalls on the horse's table over planned trajectories of legs and compares the returned cues, stances and stride clock.
 * @evidence contracts/development/testing.md#independent-expectations Dynamic similarity scales speeds by the square root of the height ratio and times by the same factor (2 for a fourfold height); a mirrored trajectory swaps left and right limbs at equal seconds; a trajectory delayed by 2.5 s delays every cue by 2.5 s.
 */
describe("legged metamorphic", () => {
  test("each gait lands its feet in its Hildebrand order and stands each for its duty factor", () => {
    // 1. Froude scaling: 4x height, 4x length, 2x speed.
    const small: IAutoMovieMotionLegged.IPlan = plan(
      trajectory({ length: 40, cruise: 3, rate: 1 }),
      1,
    );
    const tall: IAutoMovieMotionLegged.IPlan = plan(
      trajectory({ length: 160, cruise: 6, rate: 1 }),
      4,
    );
    predicate(
      "the small horse changes from walk to trot",
      small.instants.some(
        (i: IAutoMovieMotionEntityPlan.IInstant): boolean =>
          i.name === "gait:walk-trot",
      ),
    );
    equals(
      "the tall horse gives the same cues",
      tall.instants.map(
        (i: IAutoMovieMotionEntityPlan.IInstant): string => i.name,
      ),
      small.instants.map(
        (i: IAutoMovieMotionEntityPlan.IInstant): string => i.name,
      ),
    );
    predicate(
      "the tall horse's cues come at twice the seconds",
      tall.instants.every(
        (i: IAutoMovieMotionEntityPlan.IInstant, k: number): boolean =>
          nclose(i.time, 2 * small.instants[k]!.time, 1e-7),
      ),
    );

    // 2. Mirror.
    const left: IAutoMovieMotionLegged.IPlan = plan(curve(180), 1, "canter");
    const right: IAutoMovieMotionLegged.IPlan = plan(curve(-180), 1, "canter");
    predicate(
      "a left turn canters on the left lead and a right turn on the right",
      left.strides.every(
        (s: IAutoMovieMotionLegged.IStride): boolean => s.lead === "left",
      ) &&
        right.strides.every(
          (s: IAutoMovieMotionLegged.IStride): boolean => s.lead === "right",
        ),
    );
    const swapped: Record<string, string> = {
      leftFore: "rightFore",
      rightFore: "leftFore",
      leftHind: "rightHind",
      rightHind: "leftHind",
    };
    predicate(
      "each foot lands when its mirror did",
      left.stances.every((stance: IAutoMovieMotionLegged.IStance): boolean => {
        const mirror: IAutoMovieMotionLegged.IStance | undefined =
          right.stances.find(
            (other: IAutoMovieMotionLegged.IStance): boolean =>
              other.effector === swapped[stance.effector] &&
              other.count === stance.count,
          );
        return (
          mirror !== undefined &&
          nclose(mirror.start, stance.start, 1e-9) &&
          (mirror.end === stance.end || nclose(mirror.end, stance.end, 1e-9))
        );
      }),
    );

    // 3. Time shift.
    const later: IAutoMovieMotionLegged.IPlan = plan(
      trajectory({ length: 40, cruise: 3, rate: 1, time: 2.5 }),
      1,
    );
    predicate(
      "a later trajectory gives every cue 2.5 s later",
      later.instants.length === small.instants.length &&
        later.instants.every(
          (i: IAutoMovieMotionEntityPlan.IInstant, k: number): boolean =>
            i.name === small.instants[k]!.name &&
            nclose(i.time, small.instants[k]!.time + 2.5, 1e-9),
        ),
    );

    // 4. Determinism.
    const again: IAutoMovieMotionLegged.IPlan = plan(
      trajectory({ length: 40, cruise: 3, rate: 1 }),
      1,
    );
    equals(
      "the same props give the same plan",
      JSON.stringify([again.strides, again.stances, again.instants]),
      JSON.stringify([small.strides, small.stances, small.instants]),
    );
    const seconds: number[] = Array.from(
      { length: 200 },
      (_: unknown, k: number): number => k * 0.07,
    );
    const ordered: number[] = seconds.map((s: number): number =>
      small.cycle.turns(s),
    );
    const shuffled: number[] = [...seconds]
      .reverse()
      .map((s: number): number => again.cycle.turns(s))
      .reverse();
    equals(
      "the clock reads the same in any order",
      shuffled,
      ordered,
    );

    // 5. A stable seed draws one individual tempo within the canter's spread.
    const row: IAutoMovieGaitTable.IRow =
      AutoMovieArchetypeEquineGait.TABLE.gaits.canter!.rows.find(
        (sample: IAutoMovieGaitTable.IRow): boolean => sample.speed === 5,
      )!;
    const track: IAutoMovieMotionTrajectory.IPlan = curve(180);
    const at: number = track.knots[0]!;
    const first: IAutoMovieMotionLegged.IPlan = plan(track, 1, "canter", {
      seed: "rowan",
    });
    const second: IAutoMovieMotionLegged.IPlan = plan(track, 1, "canter", {
      seed: "juniper",
    });
    predicate(
      "the two individuals canter at different cadences at the same speed",
      !nclose(first.cycle.period(at), second.cycle.period(at), 1e-8),
    );
    predicate(
      "each cadence stays within the measured canter row",
      [first, second].every(
        (individual: IAutoMovieMotionLegged.IPlan): boolean =>
          Math.abs(individual.cycle.period(at) - row.stride) <=
          row.deviation + 1e-12,
      ),
    );
    const replay: IAutoMovieMotionLegged.IPlan = plan(curve(-180), 1, "canter", {
      seed: "rowan",
    });
    predicate(
      "the same individual keeps its cadence on another trajectory",
      nclose(replay.cycle.period(at), first.cycle.period(at), 1e-12),
    );
    const explicit: IAutoMovieMotionLegged.IPlan = plan(track, 1, "canter", {
      seed: "rowan",
      tempo: 0,
    });
    predicate(
      "an explicit central tempo takes precedence over the seed",
      nclose(explicit.cycle.period(at), row.stride, 1e-12),
    );
  });


  /* A straight from a stand to a cruise and back to a stand. */
  function trajectory(props: {
    length: number;
    cruise: number;
    rate: number;
    time?: number;
  }): IAutoMovieMotionTrajectory.IPlan {
    const result: IAutoMovieMotionTrajectory.IResult =
      AutoMovieEngineMotionTrajectoryPlanner.plan({
        start: { x: 0, z: 0, heading: 0 },
        legs: [{ kind: "straight", length: props.length }],
        cruise: props.cruise,
        acceleration: props.rate,
        deceleration: props.rate,
        ...(props.time === undefined ? {} : { time: props.time }),
      });
    if (!result.success) throw new Error(result.errors[0]!.reason);
    return result.value;
  }

  /* A constant 5 m/s run: a straight, a half circle of 15 m and a straight. */
  function curve(angle: number): IAutoMovieMotionTrajectory.IPlan {
    const result: IAutoMovieMotionTrajectory.IResult =
      AutoMovieEngineMotionTrajectoryPlanner.plan({
        start: { x: 0, z: 0, heading: 0 },
        legs: [
          { kind: "straight", length: 10 },
          { kind: "turn", radius: 15, angle },
          { kind: "straight", length: 10 },
        ],
        cruise: 5,
        startSpeed: 5,
        endSpeed: 5,
      });
    if (!result.success) throw new Error(result.errors[0]!.reason);
    return result.value;
  }

  /* The horse at a multiple of its table's reference height. */
  function plan(
    trajectory: IAutoMovieMotionTrajectory.IPlan,
    height: number,
    gait?: AutoMovieArchetypeEquineGait.Gait,
    individual?: { seed: string; tempo?: number },
  ): IAutoMovieMotionLegged.IPlan {
    const planned:
      | ILeggedPlanAdmitted
      | ILeggedRefusal = leggedPlan({
      table: AutoMovieArchetypeEquineGait.TABLE,
      body: {
        withers: AutoMovieArchetypeEquineGait.REFERENCE * height,
        hip: 0.85 * height,
        mass: 400,
        tempo: individual?.tempo,
      },
      trajectory,
      seed: individual?.seed,
      ...(gait === undefined ? {} : { cues: [{ start: -1, end: 1_000, gait }] }),
    });
    if (!planned.success) throw new Error(`${planned.axis}: ${planned.reason}`);
    return planned.value;
  }
});

/**
 * Move a six-legged rig with authored pair names through an alternating tripod.
 *
 * Scenarios:
 *
 * 1. The three feet in each tripod bear on alternating half-strides.
 * 2. A joint-limited knee keeps its sole planted just after touchdown and in
 *    shuffled reads across the stance.
 * 3. A named pair supplies its own contact duty, and an impossible duty or an
 *    empty limb table refuses.
 *
 * @see https://pubmed.ncbi.nlm.nih.gov/5321575/ Wilson, Insect walking (1966).
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the articulated rig, distinct pairs, gait and displayed contacts.
 * @evidence contracts/development/testing.md#behavioral-verification Plans and moves a typed in-memory rig through the public commands, then reads its posed effectors. A constrained knee also reads its prepared track out of order.
 * @evidence contracts/development/testing.md#independent-expectations Wilson's alternating tripod fixes the three supports in each half-turn, a planted contact has one world position, and each authored duration divided by the stride gives its duty.
 */
describe("legged named pairs", () => {
  type Pair = "front" | "middle" | "rear";
  type Foot = `${"left" | "right"}-${Pair}`;
  type Link = "chassis" | Foot | `${Foot}-mount` | `${Foot}-knee`;

  const LIMBS: readonly IAutoMovieGaitTable.ILimb<Foot, Pair>[] = [
    { effector: "left-front", pair: "front", side: "left" },
    { effector: "right-front", pair: "front", side: "right" },
    { effector: "left-middle", pair: "middle", side: "left" },
    { effector: "right-middle", pair: "middle", side: "right" },
    { effector: "left-rear", pair: "rear", side: "left" },
    { effector: "right-rear", pair: "rear", side: "right" },
  ];
  const FIRST_TRIPOD: readonly Foot[] = [
    "left-front",
    "right-middle",
    "left-rear",
  ];
  const ROTATION: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
  const BALL: IAutoMovieJointSpherical = {
    type: "spherical",
    axes: {
      flexion: { x: 1, y: 0, z: 0 },
      abduction: { x: 0, y: 0, z: 1 },
      twist: { x: 0, y: 1, z: 0 },
    },
    limit: { type: "free" },
  };

  test("move a six-legged rig with authored pair names through an alternating tripod", () => {
    const path = AutoMovieEngineMotionTrajectoryPlanner.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 1 }],
      cruise: 0.25,
      startSpeed: 0.25,
      endSpeed: 0.25,
    });
    if (!path.success) throw new Error(path.errors[0]!.reason);

    const gait: IAutoMovieGaitTable.IGait<Foot, Pair> = {
      rows: [{ speed: 0.25, stride: 1, deviation: 0, stance: 0.5 }],
      phases: {
        "left-front": 0,
        "right-front": 0.5,
        "left-middle": 0.5,
        "right-middle": 0,
        "left-rear": 0,
        "right-rear": 0.5,
      },
      bob: 0,
      nod: { range: 0, timing: "bob" },
      fold: { front: 0, middle: 0, rear: 0 },
      lift: { front: 0.1, middle: 0.12, rear: 0.1 },
    };
    const table: IAutoMovieGaitTable<"tripod", Foot, Pair> = {
      limbs: LIMBS,
      order: ["tripod"],
      gaits: { tripod: gait },
      reference: 0.46,
      scaling: "absolute",
      hysteresis: 0,
      follow: { front: 0, middle: 0, rear: 0 },
    };
    const props: IAutoMovieMotionLegged.IMove<"tripod", Foot, Link, Pair> = {
      table,
      body: { withers: 0.46, hip: 0.46 },
      trajectory: path.value,
      entity: fixture(),
    };
    const moved = leggedMove(props);
    if (!moved.success) throw new Error(moved.reason);
    const rig: IAutoMovieEntity.IPrepared<Link> = AutoMovieEngineEntity.prepare(
      props.entity,
    );
    const tolerance: number = AutoMovieEngineFilmTolerance.REFINEMENT;

    for (const [start, planted] of [
      [1, FIRST_TRIPOD],
      [
        1.5,
        LIMBS.map(({ effector }): Foot => effector).filter(
          (foot: Foot): boolean => !FIRST_TRIPOD.includes(foot),
        ),
      ],
    ] as const) {
      for (const time of [start, start + 0.125, start + 0.25, start + 0.375])
        equals(
          `the three support feet at ${time}`,
          moved.footfalls.stances
            .filter(({ start, end }): boolean => start <= time && time < end)
            .map(({ effector }): Foot => effector)
            .sort((a, b): number => (a < b ? -1 : a > b ? 1 : 0)),
          [...planted].sort((a, b): number => (a < b ? -1 : a > b ? 1 : 0)),
        );
      const first = rig.pose(moved.plan.pose(start + 0.125));
      const last = rig.pose(moved.plan.pose(start + 0.375));
      for (const foot of planted) {
        const a: IAutoMovieVector3 = first.effectors[foot]!.position;
        const b: IAutoMovieVector3 = last.effectors[foot]!.position;
        predicate(
          `${foot} stays on the floor`,
          Math.abs(a.y) < tolerance,
        );
        predicate(
          `${foot} stays at its plant while the chassis advances`,
          Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < tolerance,
        );
      }
      const middle = rig.pose(moved.plan.pose(start + 0.25));
      const lifted: Foot = start === 1 ? "left-middle" : "right-middle";
      predicate(
        `${lifted} clears the ground in the same displayed pose`,
        middle.effectors[lifted]!.position.y > 0.04,
      );
    }

    const constrained: IAutoMovieEntity<Link> = fixture("right-middle-knee");
    const fitted = leggedMove({ ...props, entity: constrained });
    if (!fitted.success) throw new Error(fitted.reason);
    const posed = AutoMovieEngineEntity.prepare(constrained);
    const sole = (time: number): IAutoMovieVector3 =>
      posed.pose(fitted.plan.pose(time)).effectors["right-middle"]!.position;
    const planted: IAutoMovieVector3 = sole(1.25);
    for (const time of [1.437, 1.02, 1.25, 1.111]) {
      const point: IAutoMovieVector3 = sole(time);
      predicate(
        `the constrained sole stays planted in a shuffled read at ${time}`,
        Math.abs(point.y) <= AutoMovieEngineFilmTolerance.RIGID &&
          vclose(point, planted, AutoMovieEngineFilmTolerance.SLIP),
      );
    }
    predicate(
      "the fitted midpoint replays after out-of-order reads",
      vclose(sole(1.25), planted, tolerance),
    );

    const wait = (seconds: number): ReturnType<typeof leggedPlan> =>
      leggedPlan({
        ...props,
        table: {
          ...table,
          gaits: {
            tripod: {
              ...gait,
              rows: [{ ...gait.rows[0]!, stances: { middle: seconds } }],
            },
          },
        },
      });
    const planned = wait(0.625);
    if (!planned.success) throw new Error(planned.reason);
    for (const footfall of planned.value.strides[1]!.footfalls)
      equals(
        `the authored contact duty for ${footfall.effector}`,
        footfall.duty,
        footfall.effector.endsWith("-middle") ? 0.625 : 0.5,
      );
    const refused = wait(1);
    predicate(
      "a named pair's stance must leave time to swing",
      !refused.success &&
        refused.axis === "table.gaits.tripod.rows[0].stances.middle",
    );
    const empty = leggedPlan({
      ...props,
      table: { ...table, limbs: [] },
    });
    predicate(
      "a table without planting effectors refuses",
      !empty.success && empty.axis === "table.limbs",
    );
  });


  function fixture(constrained?: Link): IAutoMovieEntity<Link> {
    const bones: IAutoMovieArticulatedRig.IBone<Link>[] = [
      {
        bone: "chassis",
        parent: null,
        rest: at(0, 0, 0),
        joint: { type: "fixed" },
      },
    ];
    const effectors: IAutoMovieEntity<Link>["effectors"] = [];
    for (const { effector, pair, side } of LIMBS) {
      const mount: Link = `${effector}-mount`;
      const knee: Link = `${effector}-knee`;
      const x: number = side === "left" ? 0.18 : -0.18;
      const z: number = pair === "front" ? 0.28 : pair === "rear" ? -0.28 : 0;
      bones.push(
        { bone: mount, parent: "chassis", rest: at(x, 0.46, z), joint: BALL },
        {
          bone: knee,
          parent: mount,
          rest: at(0, -0.24, 0.14),
          joint: knee === constrained
            ? {
                ...BALL,
                limit: { type: "cone", swing: 120, twist: { min: -90, max: 90 } },
              }
            : BALL,
        },
        { bone: effector, parent: knee, rest: at(0, -0.22, -0.14), joint: BALL },
      );
      effectors.push({
        id: effector,
        kind: "foot",
        side,
        link: effector,
        chain: [mount, knee, effector],
        contact: { position: { x: 0, y: 0, z: 0 }, rotation: ROTATION },
      });
    }
    return {
      id: "tripod",
      profile: null,
      rig: { id: "tripod", bones },
      bodies: [],
      sites: [],
      slots: [],
      effectors,
    };
  }

  function at(x: number, y: number, z: number): IAutoMovieTransform {
    return {
      translation: { x, y, z },
      rotation: ROTATION,
      scale: { x: 1, y: 1, z: 1 },
    };
  }
});

/**
 * A horse backs in its rein-back: a rearward diagonal two-beat without
 * suspension.
 *
 * Scenarios:
 *
 * 1. Walked 6 m forward, halted for a second and backed 2 m, a horse takes the
 *    rein-back on the backed leg, and the plan cues the change.
 * 2. In each rein-back stride each diagonal pair lands together.
 * 3. Through the rein-back at least two hooves are always down: it has no
 *    suspension.
 * 4. A table naming a backward gait that is not one of its explicit gaits is
 *    refused on `table.backward`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the backed leg's gait, its diagonal footfalls, its lack of suspension and the table admission's refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Plans real footfalls on the horse's table over a planned trajectory with a reversed leg, and admits a table through the real admission.
 * @evidence contracts/development/testing.md#independent-expectations The FEI Dressage Judging Manual (2024) defines the rein-back as a rearward diagonal movement in a two-beat rhythm without a moment of suspension.
 */
describe("legged rein back", () => {
  test("a horse backs in its rein-back: a rearward diagonal two-beat without", () => {
    const trajectory: IAutoMovieMotionTrajectory.IResult =
      AutoMovieEngineMotionTrajectoryPlanner.plan({
        start: { x: 0, z: 0, heading: 0 },
        legs: [
          { kind: "straight", length: 6, pause: 1 },
          { kind: "straight", length: 2, reverse: true },
        ],
        cruise: 0.6,
        acceleration: 0.5,
        deceleration: 0.5,
        speeds: [0, 0],
      });
    if (!trajectory.success) throw new Error(trajectory.errors[0]!.reason);
    const planned:
      | ILeggedPlanAdmitted
      | ILeggedRefusal = leggedPlan({
        table: AutoMovieArchetypeEquineGait.TABLE,
        body: {
          withers: AutoMovieArchetypeEquineGait.REFERENCE,
          hip: 0.85,
          mass: 400,
        },
        trajectory: trajectory.value,
      });
    if (!planned.success) throw new Error(`${planned.axis}: ${planned.reason}`);
    const plan: IAutoMovieMotionLegged.IPlan = planned.value;
    const backing: IAutoMovieMotionLegged.IStride[] = plan.strides.filter(
      (s: IAutoMovieMotionLegged.IStride): boolean =>
        trajectory.value.at(s.start).reverse,
    );
    predicate(
      "the backed leg takes the rein-back",
      backing.length > 0 &&
        backing.every(
          (s: IAutoMovieMotionLegged.IStride): boolean => s.gait === "reinBack",
        ),
    );
    predicate(
      "the plan cues the change to the rein-back",
      plan.instants.some(
        (i: IAutoMovieMotionEntityPlan.IInstant): boolean =>
          i.name === "gait:walk-reinBack",
      ),
    );
    const landing: (effector: string, stride: number) => number | undefined = (
      effector: string,
      stride: number,
    ): number | undefined =>
      plan.stances.find(
        (s: IAutoMovieMotionLegged.IStance): boolean =>
          s.effector === effector && s.stride === stride,
      )?.start;
    predicate(
      "each rein-back diagonal lands together",
      backing
        .filter((s: IAutoMovieMotionLegged.IStride): boolean => s.settled === 1)
        .every((s: IAutoMovieMotionLegged.IStride): boolean => {
          const a: number | undefined = landing("leftFore", s.index);
          const b: number | undefined = landing("rightHind", s.index);
          const c: number | undefined = landing("rightFore", s.index);
          const d: number | undefined = landing("leftHind", s.index);
          return (
            (a === undefined || (b !== undefined && nclose(a, b, 1e-9))) &&
            (c === undefined || (d !== undefined && nclose(c, d, 1e-9)))
          );
        }),
    );
    const from: number = backing[0]!.start;
    const to: number = Math.min(
      backing[backing.length - 1]!.end,
      trajectory.value.end,
    );
    let grounded: boolean = true;
    for (let t: number = from; t < to; t += 0.002) {
      const down: number = plan.stances.filter(
        (s: IAutoMovieMotionLegged.IStance): boolean =>
          s.start <= t && t <= s.end,
      ).length;
      if (down < 2) grounded = false;
    }
    predicate("the rein-back has no suspension", grounded);

    const refused = AutoMovieArchetypeQuadrupedLocomotion.admit({
      ...AutoMovieArchetypeEquineGait.TABLE,
      backward: "walk",
    });
    assert.ok(!refused.success && refused.errors[0]?.axis === "table.backward");
  });
});

/**
 * A ridden horse gives a rider the cues to time to: its stride frequencies in
 * the measured bands, its diagonals in trot, its lead on a circle, and the
 * commanded changes of a formation.
 *
 * Scenarios:
 *
 * 1. A 1.6 m horse strides at 0.8 to 1.1 Hz walking at 1.8 m/s, at 1.36 to 2.0 Hz
 *    trotting at 3.6 m/s, near 1.9 Hz cantering at 7 m/s, and faster galloping
 *    than cantering at the same speed.
 * 2. In trot each `leftDiagonalOn` cue is the left fore's and the right hind's
 *    landing, and each `rightDiagonalOn` the right fore's and left hind's.
 * 3. A canter on a right-hand circle takes the right lead.
 * 4. Six horses from 1.45 to 1.70 m given the same cue change from walk to trot at
 *    the cue's second, and each marks the change there.
 * 5. A 1.6 m horse rides every Cavalry Training rate in its named gait (walk 1.8,
 *    trot 3.6, canter 5.4, gallop 6.7 and the charge at 8 m/s), its gallop
 *    striding faster than its canter.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the frequency bands, the diagonal and lead cues and the commanded formation change checked.
 * @evidence contracts/development/testing.md#behavioral-verification Plans real footfalls on the horse's table over planned trajectories and reads the strides, stances and cues the law returns.
 * @evidence contracts/development/testing.md#independent-expectations The bands are the measured equine stride frequencies (walk 0.8-1.1 Hz, trot 1.36-2.0 Hz, canter about 1.9 Hz at 7 m/s); a trot's diagonal is named for its fore; a horse canters on the inside lead of a circle; the cavalry rates are the drill book's walk, trot, canter, gallop and charge speeds.
 */
describe("legged rider cues", () => {
  test("a horse backs in its rein-back: a rearward diagonal two-beat without suspension", () => {
    const body: IAutoMovieMotionLegged.IBody = {
      withers: 1.6,
      hip: 0.98,
      mass: 550,
    };
    const frequency: (
      speed: number,
      gait: AutoMovieArchetypeEquineGait.Gait,
    ) => number = (
      speed: number,
      gait: AutoMovieArchetypeEquineGait.Gait,
    ): number => {
      const steady: IAutoMovieMotionLegged.IPlan = plan(line(speed), body, gait);
      const stride: IAutoMovieMotionLegged.IStride = steady.strides[4]!;
      return 1 / (stride.end - stride.start);
    };
    const walk: number = frequency(1.8, "walk");
    const trot: number = frequency(3.6, "trot");
    const canter: number = frequency(7, "canter");
    predicate(
      `a 1.8 m/s walk strides at ${walk} Hz`,
      walk >= 0.8 && walk <= 1.1,
    );
    predicate(
      `a 3.6 m/s trot strides at ${trot} Hz`,
      trot >= 1.36 && trot <= 2.0,
    );
    predicate(
      `a 7 m/s canter strides at ${canter} Hz, near 1.9`,
      Math.abs(canter - 1.9) <= 0.2,
    );
    predicate(
      "a gallop strides faster than a canter at the same speed",
      frequency(7, "gallop") > canter,
    );

    const cavalry: [AutoMovieArchetypeEquineGait.Gait, number][] = [
      ["walk", 1.8],
      ["trot", 3.6],
      ["canter", 5.4],
      ["gallop", 6.7],
      ["gallop", 8],
    ];
    const rates: number[] = cavalry.map(
      ([gait, speed]: [AutoMovieArchetypeEquineGait.Gait, number]): number =>
        frequency(speed, gait),
    );
    predicate(
      "the cavalry gallop strides faster than its canter",
      rates[3]! > rates[2]!,
    );
    const trotting: IAutoMovieMotionLegged.IPlan = plan(line(3.6), body, "trot");
    const landings: (effector: string) => number[] = (
      effector: string,
    ): number[] =>
      trotting.stances
        .filter(
          (s: IAutoMovieMotionLegged.IStance): boolean =>
            s.effector === effector && s.start > 0,
        )
        .map((s: IAutoMovieMotionLegged.IStance): number => s.start);
    const cues: (prefix: string) => number[] = (prefix: string): number[] =>
      trotting.instants
        .filter((i: IAutoMovieMotionEntityPlan.IInstant): boolean =>
          i.name.startsWith(prefix),
        )
        .map((i: IAutoMovieMotionEntityPlan.IInstant): number => i.time);
    const matches: (a: number[], b: number[]) => boolean = (
      a: number[],
      b: number[],
    ): boolean =>
      a.length > 0 &&
      a.every((t: number): boolean =>
        b.some((u: number): boolean => nclose(t, u, 1e-9)),
      );
    predicate(
      "each left diagonal cue is the left fore's and right hind's landing",
      matches(cues("leftDiagonalOn"), landings("leftFore")) &&
        matches(cues("leftDiagonalOn"), landings("rightHind")),
    );
    predicate(
      "each right diagonal cue is the right fore's and left hind's landing",
      matches(cues("rightDiagonalOn"), landings("rightFore")) &&
        matches(cues("rightDiagonalOn"), landings("leftHind")),
    );

    const circle: IAutoMovieMotionLegged.IPlan = plan(
      trajectory({
        start: { x: 0, z: 0, heading: 0 },
        legs: [{ kind: "turn", radius: 10, angle: -360 }],
        cruise: 5,
        startSpeed: 5,
        endSpeed: 5,
      }),
      body,
      "canter",
    );
    predicate(
      "a right-hand circle canters on the right lead",
      circle.strides.every(
        (s: IAutoMovieMotionLegged.IStride): boolean => s.lead === "right",
      ),
    );

    for (const withers of [1.45, 1.5, 1.55, 1.6, 1.65, 1.7]) {
      const ridden: IAutoMovieMotionLegged.IPlan = plan(
        trajectory({
          start: { x: 0, z: 0, heading: 0 },
          legs: [{ kind: "straight", length: 60 }],
          cruise: 3.6,
          acceleration: 0.5,
          deceleration: 0.5,
        }),
        { withers, hip: withers * 0.61, mass: 550 },
        undefined,
        [
          { start: -1, end: 5, gait: "walk" },
          { start: 5, end: 1_000, gait: "trot" },
        ],
      );
      const change: IAutoMovieMotionLegged.IStride = ridden.strides.find(
        (s: IAutoMovieMotionLegged.IStride): boolean => s.gait === "trot",
      )!;
      const before: IAutoMovieMotionLegged.IStride =
        ridden.strides[change.index - 1]!;
      equals(
        `a ${withers} m horse trots on at the cue's second`,
        [before.end, change.start],
        [5, 5],
      );
      predicate(
        `a ${withers} m horse marks its change at the cue's second`,
        ridden.instants.some(
          (i: IAutoMovieMotionEntityPlan.IInstant): boolean =>
            i.name === "gait:walk-trot" && i.time === 5,
        ),
      );
    }
  });


  function trajectory(
    props: IAutoMovieMotionTrajectory.ITrajectory,
  ): IAutoMovieMotionTrajectory.IPlan {
    const result: IAutoMovieMotionTrajectory.IResult =
      AutoMovieEngineMotionTrajectoryPlanner.plan(props);
    if (!result.success) throw new Error(result.errors[0]!.reason);
    return result.value;
  }

  /* A long straight at a constant speed. */
  function line(speed: number): IAutoMovieMotionTrajectory.IPlan {
    return trajectory({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: speed * 20 }],
      cruise: speed,
      startSpeed: speed,
      endSpeed: speed,
    });
  }

  function plan(
    trajectory: IAutoMovieMotionTrajectory.IPlan,
    body: IAutoMovieMotionLegged.IBody,
    gait?: AutoMovieArchetypeEquineGait.Gait,
    cues?: IAutoMovieMotionLegged.ICue<AutoMovieArchetypeEquineGait.Gait>[],
  ): IAutoMovieMotionLegged.IPlan {
    const planned:
      | ILeggedPlanAdmitted
      | ILeggedRefusal = leggedPlan({
      table: AutoMovieArchetypeEquineGait.TABLE,
      body,
      trajectory,
      cues: cues ?? (gait === undefined ? [] : [{ start: -1, end: 1_000, gait }]),
    });
    if (!planned.success) throw new Error(`${planned.axis}: ${planned.reason}`);
    return planned.value;
  }
});

/**
 * Gait and lead changes keep every foot's rhythm, a departure starts square
 * with a fore, and a halt ends square.
 *
 * Scenarios:
 *
 * 1. From a stand to a gallop and back: the speed calls walk, trot, canter and
 *    gallop in turn, and back down; every foot lifts after it lands and lands
 *    again only after it lifts, and the stride clock never runs back or jumps.
 * 2. The departure starts with all four feet down, the first to lift a fore.
 * 3. At the halt every foot lands and stays down.
 * 4. A canter on a figure of eight changes lead once, on the straight between the
 *    turns, in a suspension: every foot of the new lead lands after a moment
 *    with no foot down.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the gait ladder, the square departure and halt, and the flying change checked.
 * @evidence contracts/development/testing.md#behavioral-verification Plans real footfalls on the horse's table over planned trajectories and checks every stance, the stride clock and the lead-change cue the law returns.
 * @evidence contracts/development/testing.md#independent-expectations The gait order follows the table's change points; dressage horses move off from the halt with a forelimb (Argue and Clayton 1993); a correct flying change swaps all four limbs within one suspension.
 */
describe("legged transitions", () => {
  test("gait and lead changes keep every foot's rhythm, a departure starts square", () => {
    const ladder: IAutoMovieMotionLegged.IPlan = plan(
      straight({ length: 400, cruise: 7.8, rate: 1 }),
    );
    const gaits: string[] = ladder.instants
      .filter((i: IAutoMovieMotionEntityPlan.IInstant): boolean =>
        i.name.startsWith("gait:"),
      )
      .map((i: IAutoMovieMotionEntityPlan.IInstant): string => i.name);
    equals("the speed calls each gait up and back down", gaits, [
      "gait:walk-trot",
      "gait:trot-canter",
      "gait:canter-gallop",
      "gait:gallop-canter",
      "gait:canter-trot",
      "gait:trot-walk",
    ]);
    for (const effector of ["leftFore", "rightFore", "leftHind", "rightHind"]) {
      const own: IAutoMovieMotionLegged.IStance[] = ladder.stances.filter(
        (s: IAutoMovieMotionLegged.IStance): boolean => s.effector === effector,
      );
      predicate(
        `the ${effector} lifts after it lands and lands again only after it lifts`,
        own.every(
          (s: IAutoMovieMotionLegged.IStance, k: number): boolean =>
            s.end >= s.start && (k === 0 || s.start > own[k - 1]!.end),
        ),
      );
    }
    let previous: number = ladder.cycle.turns(0);
    let steady: boolean = true;
    for (let t: number = 0.001; t < 120; t += 0.001) {
      const turns: number = ladder.cycle.turns(t);
      if (turns < previous - 1e-9 || turns - previous > 0.05) steady = false;
      previous = turns;
    }
    predicate("the stride clock never runs back or jumps", steady);

    const first: IAutoMovieMotionLegged.IStance[] = [
      "leftFore",
      "rightFore",
      "leftHind",
      "rightHind",
    ].map(
      (effector: string): IAutoMovieMotionLegged.IStance =>
        ladder.stances.find(
          (s: IAutoMovieMotionLegged.IStance): boolean => s.effector === effector,
        )!,
    );
    predicate(
      "every foot is down at the start",
      first.every((s: IAutoMovieMotionLegged.IStance): boolean => s.start === 0),
    );
    const lifter: IAutoMovieMotionLegged.IStance = [...first].sort(
      (
        a: IAutoMovieMotionLegged.IStance,
        b: IAutoMovieMotionLegged.IStance,
      ): number => a.end - b.end,
    )[0]!;
    predicate(
      "the first foot to move off is a fore",
      lifter.effector.endsWith("Fore"),
    );
    for (const effector of ["leftFore", "rightFore", "leftHind", "rightHind"]) {
      const own: IAutoMovieMotionLegged.IStance[] = ladder.stances.filter(
        (s: IAutoMovieMotionLegged.IStance): boolean => s.effector === effector,
      );
      predicate(
        `the ${effector} stays down at the halt`,
        own[own.length - 1]!.end === Infinity,
      );
    }

    const eight: IAutoMovieMotionLegged.IPlan = plan(figureEight(), "canter");
    const changes: IAutoMovieMotionLegged.IStride[] = eight.strides.filter(
      (s: IAutoMovieMotionLegged.IStride, k: number): boolean =>
        k > 0 && s.lead !== eight.strides[k - 1]!.lead,
    );
    equals(
      "the figure of eight changes lead once",
      changes.length,
      1,
    );
    const change: IAutoMovieMotionLegged.IStride = changes[0]!;
    const middle: number = eight.strides[0]!.start + (STRAIGHT_FROM + 6) / 5;
    predicate(
      "the change comes on the straight's middle, within a stride",
      Math.abs(change.start - middle) <= change.end - change.start,
    );
    const landed: number = Math.min(
      ...eight.stances
        .filter(
          (s: IAutoMovieMotionLegged.IStance): boolean =>
            s.stride === change.index,
        )
        .map((s: IAutoMovieMotionLegged.IStance): number => s.start),
    );
    const down: (t: number) => boolean = (t: number): boolean =>
      eight.stances.some(
        (s: IAutoMovieMotionLegged.IStance): boolean =>
          s.start <= t && t <= s.end,
      );
    let suspended: boolean = false;
    for (let t: number = change.start; t < landed; t += 0.001)
      if (!down(t)) suspended = true;
    predicate(
      "the new lead's first foot lands after a suspension",
      suspended,
    );
  });


  /* The figure of eight's straight begins this far along the path, metres. */
  const STRAIGHT_FROM: number = 2 * Math.PI * 8;

  /* A straight from a stand to a cruise and back to a stand. */
  function straight(props: {
    length: number;
    cruise: number;
    rate: number;
  }): IAutoMovieMotionTrajectory.IPlan {
    const result: IAutoMovieMotionTrajectory.IResult =
      AutoMovieEngineMotionTrajectoryPlanner.plan({
        start: { x: 0, z: 0, heading: 0 },
        legs: [{ kind: "straight", length: props.length }],
        cruise: props.cruise,
        acceleration: props.rate,
        deceleration: props.rate,
      });
    if (!result.success) throw new Error(result.errors[0]!.reason);
    return result.value;
  }

  /* A left circle of 8 m, a 12 m straight and a right circle, at 5 m/s. */
  function figureEight(): IAutoMovieMotionTrajectory.IPlan {
    const result: IAutoMovieMotionTrajectory.IResult =
      AutoMovieEngineMotionTrajectoryPlanner.plan({
        start: { x: 0, z: 0, heading: 0 },
        legs: [
          { kind: "turn", radius: 8, angle: 360 },
          { kind: "straight", length: 12 },
          { kind: "turn", radius: 8, angle: -360 },
        ],
        cruise: 5,
        startSpeed: 5,
        endSpeed: 5,
      });
    if (!result.success) throw new Error(result.errors[0]!.reason);
    return result.value;
  }

  function plan(
    trajectory: IAutoMovieMotionTrajectory.IPlan,
    gait?: AutoMovieArchetypeEquineGait.Gait,
  ): IAutoMovieMotionLegged.IPlan {
    const planned:
      | ILeggedPlanAdmitted
      | ILeggedRefusal = leggedPlan({
      table: AutoMovieArchetypeEquineGait.TABLE,
      body: {
        withers: AutoMovieArchetypeEquineGait.REFERENCE,
        hip: 0.85,
        mass: 400,
      },
      trajectory,
      ...(gait === undefined ? {} : { cues: [{ start: -1, end: 1_000, gait }] }),
    });
    if (!planned.success) throw new Error(`${planned.axis}: ${planned.reason}`);
    return planned.value;
  }
});
