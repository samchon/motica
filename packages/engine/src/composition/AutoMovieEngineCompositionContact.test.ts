import assert from "node:assert/strict";
import { nclose, throwsError } from "@automovie/config";
import type { IAutoMovieAuditOutcome, IAutoMovieContactReceipt, IAutoMovieMark, IAutoMovieMarkArrows, IAutoMovieMeasureContact, IAutoMovieMotionInterval, IAutoMoviePhysicalOwnershipEvent, IAutoMoviePhysicalProfile, IAutoMoviePhysicalShapeCapsule, IAutoMoviePhysicalShapeSphere, IAutoMoviePhysicalSupportWrench, IAutoMoviePreparePhysicalGeometry, IAutoMovieResolveContactEvents, IAutoMovieResolveContactEventsAffinePath, IAutoMovieRigidTransform, IAutoMovieStepPlanner, IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";
import { PhysicalFixtures } from "../internal/test/engine/PhysicalFixtures";
import { PhysicalModelFixtures } from "../internal/test/engine/PhysicalModelFixtures";
import { PhysicalSupportFixtures } from "../internal/test/engine/PhysicalSupportFixtures";
import { AutoMovieEnginePhysicalGeometry as Geometry } from "../physics/AutoMovieEnginePhysicalGeometry";
import { AutoMovieEngineStepPlanner as Planner } from "../physics/AutoMovieEngineStepPlanner";
import { AutoMovieEngineCompositionContact } from "./AutoMovieEngineCompositionContact";
import { AutoMovieEngineCompositionOutcome } from "./AutoMovieEngineCompositionOutcome";

describe("AutoMovieEngineCompositionContact.prepareContinuous capsules", (): void => {
  function pose(x: number, y: number = 0): IAutoMovieRigidTransform {
    return { position: { x, y, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
  }

  function capsule(): IAutoMoviePhysicalShapeCapsule {
    return {
      id: "capsule",
      kind: "capsule",
      material: "solid",
      radius: 0.25,
      halfLength: 1,
      transform: pose(0),
    };
  }

  function sphere(): IAutoMoviePhysicalShapeSphere {
    return {
      id: "sphere",
      kind: "sphere",
      material: "solid",
      radius: 0.25,
      transform: pose(0),
    };
  }

  function affine(
    origin: IAutoMovieRigidTransform,
    x: number,
    interval: IAutoMovieMotionInterval,
  ): IAutoMovieResolveContactEventsAffinePath {
    return { type: "affine", interval, origin, velocity: { x, y: 0, z: 0 } };
  }

  /**
   * Prove contact of capsule shafts with other capsules and spheres.
   *
   * Scenarios:
   *
   * 1. A translating capsule meets a sphere and another capsule at the same
   *    second. Pair order determines each witness orientation, and a query
   *    excluding the closing second returns clear.
   * 2. A rigid capsule rotates into a sphere. Check the enclosure against the
   *    first angular contact and keep uncovered time unresolved.
   * 3. A fixed-orientation Hermite capsule reaches a sphere with its locally
   *    rotated cap. Exact contact belongs to the earlier window's terminal query.
   */
  test("prove contact of capsule shafts with other capsules and spheres", (): void => {
    const interval: IAutoMovieMotionInterval = { start: 0, end: 1 };
    const binding = AutoMovieEngineCompositionContact.prepareContinuous({
      shapes: [capsule(), sphere(), capsule()],
      pairs: [
        { a: 1, b: 0, windows: [interval] },
        { a: 0, b: 2, windows: [interval] },
      ],
    });
    if (!binding.success) throw new Error("Expected three round shapes.");
    const read = binding.value.preparePaths([
      affine(pose(0), 2, interval),
      affine(pose(1.5, 0.75), 0, interval),
      affine(pose(1.5, 0.25), 0, interval),
    ]);
    if (!read.success) throw new Error("Expected covered affine paths.");
    const tied = read.value.first(interval).value;
    assert.ok(tied.type === "hits" &&
        tied.time === 0.5 &&
        tied.hits.length === 2 &&
        tied.hits.every(
          (hit, i) =>
            hit.pair === i &&
            hit.contact === "touch" &&
            hit.bracket.start === 0.5 &&
            hit.bracket.end === 0.5 &&
            hit.witness?.pointA.x === 1.25 &&
            hit.witness.pointB.x === 1.25 &&
            hit.witness.normal.x === (i === 0 ? -1 : 1),
        ), "the radius sum leaves 1 metre to travel before both shafts touch");
    assert.deepEqual("clear", read.value.first({ start: 0, end: 0.5 }).value.type, "the query ending at first contact excludes both tied contacts");
    const terminal = read.value.terminal(0.5).value;
    assert.ok(terminal.type === "hits" &&
        terminal.hits.length === 2 &&
        terminal.hits.every(({ contact }) => contact === "terminal-touch"), "the terminal query includes both exact closing contacts");

    const rotating = AutoMovieEngineCompositionContact.prepareContinuous({
      shapes: [capsule(), sphere()],
      pairs: [{ a: 0, b: 1, windows: [interval] }],
    });
    if (!rotating.success) throw new Error("Expected a capsule and a sphere.");
    const moving: IAutoMovieResolveContactEvents.IContinuousPath = {
      type: "rigid",
      speed: [{ ...interval, speed: 2.5 }],
      at(t: number): IAutoMovieRigidTransform {
        return {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: t, w: 1 },
        };
      },
    };
    const target: IAutoMovieResolveContactEventsAffinePath = affine(
      pose(-0.8, 0.6),
      0,
      interval,
    );
    const rotated = rotating.value.preparePaths([moving, target]);
    if (!rotated.success) throw new Error("Expected certified rotating paths.");
    const width: number = 1e-4;
    const rotation = rotated.value.first(interval, width).value;
    // The perpendicular offset is sin(atan2(0.8, 0.6) - 2 atan(t)). Its
    // projection has length sqrt(0.75) at contact, inside the capsule's axis.
    const expected: number = Math.tan(
      (Math.atan2(0.8, 0.6) - Math.asin(0.5)) / 2,
    );
    assert.ok(rotation.type === "hits" &&
        rotation.hits.length === 1 &&
        rotation.hits[0]!.bracket.start <= expected &&
        expected <= rotation.hits[0]!.bracket.end &&
        nclose(rotation.time, expected, width) &&
        rotation.hits[0]!.upper <= 0, "the rotating shaft brackets first contact under its material-speed bound");
    const early = rotating.value.preparePaths([
      { ...moving, speed: [{ start: 0, end: 0.0625, speed: 2.5 }] },
      target,
    ]);
    if (!early.success) throw new Error("Expected a short certified path.");
    const covered = early.value.first(interval, width).value;
    assert.ok(covered.type === "unresolved" && covered.issues[0]?.reason === "coverage", "missing suffix coverage cannot prove a later contact");

    const horizontal: IAutoMoviePhysicalShapeCapsule = {
      ...capsule(),
      transform: { ...pose(0), rotation: { x: 0, y: 0, z: 1, w: 1 } },
    };
    const carried = AutoMovieEngineCompositionContact.prepareContinuous({
      shapes: [horizontal, sphere()],
      pairs: [{ a: 0, b: 1, windows: [{ start: 0, end: 0.5 }] }],
    });
    if (!carried.success) throw new Error("Expected the horizontal capsule.");
    const fed = carried.value.preparePaths([
      {
        type: "polynomial-translation",
        rotation: pose(0).rotation,
        intervals: [
          {
            ...interval,
            startState: [0, 0, 0],
            endState: [2, 0, 0],
            first: [2, 0, 0],
            last: [2, 0, 0],
          },
        ],
      },
      affine(pose(2.5), 0, interval),
    ]);
    if (!fed.success) throw new Error("Expected affine-speed Hermite cells.");
    assert.deepEqual("clear", fed.value.first(interval).value.type, "the pair's closing second is outside the ordinary search");
    const cap = fed.value.terminal(0.5).value;
    assert.ok(cap.type === "hits" &&
        cap.hits[0]?.contact === "terminal-touch" &&
        cap.hits[0]?.witness?.pointA.x === 2.25 &&
        cap.hits[0]?.witness?.pointB.x === 2.25, "the locally rotated cap contacts at x = 2.25 in its terminal query");
  });
});

describe("AutoMovieEngineCompositionContact.prepareContinuous contacts", (): void => {
  function sphere(
    index: number,
    radius: number = 0.5,
  ): IAutoMoviePhysicalShapeSphere {
    return {
      id: `sphere-${index}`,
      kind: "sphere",
      material: "solid",
      radius,
      transform: pose(0),
    };
  }

  function affine(
    x: number,
    speed: number,
    interval: IAutoMovieMotionInterval,
  ): IAutoMovieResolveContactEventsAffinePath {
    return {
      type: "affine",
      interval,
      origin: pose(x),
      velocity: { x: speed, y: 0, z: 0 },
    };
  }

  function pose(x: number): IAutoMovieRigidTransform {
    return { position: { x, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
  }

  /**
   * Orders contact proofs by their physical times and returns caller pair slots.
   *
   * Scenarios:
   * 1. Opposite pair orientations give opposite normals at the same exact entry.
   *    Recurring windows, an opening window and a closing query own distinct ties.
   * 2. Missing coverage at or before the first proved hit prevents publication.
   *    Later missing coverage and later activation leave earlier ties available.
   * 3. Distinct affine roots with the same enclosing seconds remain unordered.
   * 4. Invalid eligibility, path binding and query times give located refusals.
   * 5. Two subgrid rigid entries require disjoint brackets to order their hits.
   */
  test("orders contact proofs by their physical times and returns caller pair slots", (): void => {
    const full: IAutoMovieMotionInterval = { start: 0, end: 1 };
    const moving: IAutoMovieResolveContactEventsAffinePath = affine(0, 2, full);
    const held: IAutoMovieResolveContactEventsAffinePath = affine(2, 0, full);
    const props: AutoMovieEngineCompositionContact.IContinuousProps = {
      shapes: [sphere(0), sphere(1), sphere(2), sphere(3), sphere(4)],
      pairs: [
        { a: 1, b: 0, windows: [{ start: 0.25, end: 1 }] },
        { a: 0, b: 3, windows: [{ start: 0.75, end: 1 }] },
        {
          a: 0,
          b: 2,
          windows: [
            { start: 0, end: 0.25 },
            { start: 0.375, end: 1 },
          ],
        },
        { a: 0, b: 4, windows: [{ start: 0.5, end: 1 }] },
      ],
    };
    const binding = AutoMovieEngineCompositionContact.prepareContinuous(props);
    if (!binding.success) throw new Error("Expected distinct active pairs.");

    let reads: number = 0;
    const late: IAutoMovieResolveContactEvents.IContinuousPath = {
      type: "rigid",
      speed: [{ ...full, speed: 0 }],
      at: (): IAutoMovieRigidTransform => {
        ++reads;
        return pose(2);
      },
    };
    const paths: readonly IAutoMovieResolveContactEvents.IContinuousPath[] = [
      moving,
      held,
      held,
      late,
      held,
    ];
    const reader = binding.value.preparePaths(paths);
    if (!reader.success) throw new Error("Expected covered sphere paths.");
    const first = reader.value.first(full).value;
    if (first.type !== "hits")
      throw new Error("Expected exact simultaneous entry.");
    assert.deepEqual([0, 2, 3], first.hits.map((hit) => hit.pair), "caller slots despite activation order");
    assert.ok(first.time === 0.5 &&
        first.hits.every(
          (hit, index) =>
            hit.contact === (index === 2 ? "initial-touch" : "crossing") &&
            hit.bracket.start === 0.5 &&
            hit.bracket.end === 0.5 &&
            hit.time === first.time &&
            hit.witness !== undefined &&
            nclose(hit.witness.pointA.x, 1.5, 1e-12) &&
            nclose(hit.witness.pointB.x, 1.5, 1e-12) &&
            nclose(hit.witness.normal.x, index === 0 ? -1 : 1, 1e-12),
        ), "dyadic contact and oriented surface points");
    assert.deepEqual("clear", reader.value.first({ start: 0, end: 0.5 }).value.type, "right endpoint excluded");
    const terminal = reader.value.terminal(0.5).value;
    assert.ok(terminal.type === "hits" &&
        terminal.time === 0.5 &&
        terminal.hits.length === 2 &&
        terminal.hits[0]?.pair === 0 &&
        terminal.hits[1]?.pair === 2 &&
        terminal.hits.every((hit) => hit.contact === "terminal-touch"), "closing ownership excludes a pair opening at the terminal second");
    assert.deepEqual(0, reads, "late candidate pose reads before earliest entry");
    const later = reader.value.first({ start: 0.75, end: 1 }).value;
    assert.ok(later.type === "hits" && later.hits.some((hit) => hit.pair === 1), "late pair is eligible at its exact start");
    assert.deepEqual(1, reads, "late candidate pose reads at activation");
    const replay = reader.value.first(full).value;
    assert.ok(replay.type === "hits" &&
        replay.time === first.time &&
        replay.hits.length === 3 &&
        reads === 1, "query order has no effect");

    const faster = binding.value.preparePaths([
      affine(0, 4, full),
      held,
      held,
      late,
      held,
    ]);
    if (!faster.success)
      throw new Error("Expected new affine path on the same slots.");
    const duringGap = faster.value.first({ start: 0.25, end: 0.375 }).value;
    assert.ok(duringGap.type === "hits" &&
        duringGap.time === 0.25 &&
        duringGap.hits.length === 1 &&
        duringGap.hits[0]?.pair === 0 &&
        duringGap.hits[0]?.contact === "initial-touch", "a pair that would touch at the start is inactive between its windows");

    const short: IAutoMovieResolveContactEventsAffinePath = affine(2, 0, {
      start: 0,
      end: 0.375,
    });
    const partial = binding.value.preparePaths([
      moving,
      short,
      held,
      late,
      short,
    ]);
    if (!partial.success)
      throw new Error("Expected partially covered sphere paths.");
    const coverageResult = partial.value.first(full);
    assert.ok(!coverageResult.success);
    const coverage = coverageResult.value;
    if (coverage.type !== "unresolved")
      throw new Error(`Expected unresolved coverage, got ${coverage.type}.`);
    assert.deepEqual({
        type: "unresolved",
        issues: [
          { pair: 0, window: { start: 0.375, end: 1 }, reason: "coverage" },
          { pair: 3, window: { start: 0.5, end: 1 }, reason: "coverage" },
        ],
      }, coverage, "earlier and equal coverage issues suppress the hit");
    assert.deepEqual(
      coverageResult.errors.map(({ path, value }) => [path, value]),
      [
        ["$input.pairs[0]", { window: { start: 0.375, end: 1 }, reason: "coverage" }],
        ["$input.pairs[3]", { window: { start: 0.5, end: 1 }, reason: "coverage" }],
      ],
    );
    const after = binding.value.preparePaths([
      moving,
      affine(4, 0, { start: 0, end: 0.625 }),
      held,
      late,
      held,
    ]);
    if (!after.success)
      throw new Error("Expected partially covered sphere paths.");
    const accepted = after.value.first(full).value;
    assert.ok(accepted.type === "hits" &&
        accepted.time === 0.5 &&
        accepted.hits.length === 2 &&
        accepted.hits[0]?.pair === 2 &&
        accepted.hits[1]?.pair === 3, "coverage after earliest contact can wait");

    const near = AutoMovieEngineCompositionContact.prepareContinuous({
      shapes: [sphere(0, 1), sphere(1, 2 ** -55), sphere(2, 2 ** -54)],
      pairs: [
        { a: 0, b: 1, windows: [full] },
        { a: 0, b: 2, windows: [full] },
      ],
    });
    if (!near.success) throw new Error("Expected the two nondegenerate casts.");
    const nearPaths = near.value.preparePaths([moving, held, held]);
    if (!nearPaths.success) throw new Error("Expected affine paths.");
    // Entry is (2 - (1 + target radius)) / 2. Both distinct roots lie
    // strictly between the preceding binary64 second and 0.5.
    const bracket: IAutoMovieMotionInterval = { start: 0.5 - 2 ** -54, end: 0.5 };
    const orderResult = nearPaths.value.first(full);
    assert.ok(!orderResult.success);
    const order = orderResult.value;
    if (order.type !== "unresolved")
      throw new Error(`Expected unresolved ordering, got ${order.type}.`);
    assert.deepEqual({
        type: "unresolved",
        issues: [
          { pair: 0, window: bracket, reason: "ordering" },
          { pair: 1, window: bracket, reason: "ordering" },
        ],
      }, order, "a shared rounded bracket is no tie proof");

    const rigidPairs = AutoMovieEngineCompositionContact.prepareContinuous({
      shapes: [sphere(0), sphere(1), sphere(2)],
      pairs: [
        { a: 0, b: 1, windows: [full] },
        { a: 0, b: 2, windows: [full] },
      ],
    });
    if (!rigidPairs.success) throw new Error("Expected two sphere pairs.");
    const lateral: number = 15 / 16;
    const centre: number = 13 / 64;
    const speed: number = 128;
    const rigid: IAutoMovieResolveContactEvents.IContinuousPath = {
      type: "rigid",
      speed: [{ ...full, speed }],
      at: (t: number): IAutoMovieRigidTransform => ({
        ...pose(0),
        position: { x: speed * (t - centre), y: lateral, z: 0 },
      }),
    };
    const firstEntry: number = centre - Math.sqrt(1 - lateral ** 2) / speed;
    const maximumBracket: number = 1e-7;
    for (const offset of [2 ** -34, 1 / 64]) {
      const placed = rigidPairs.value.preparePaths([
        rigid,
        affine(0, 0, full),
        affine(offset, 0, full),
      ]);
      if (!placed.success) throw new Error("Expected covered rigid paths.");
      const result = placed.value.first(full, maximumBracket).value;
      if (offset === 1 / 64) {
        assert.ok(result.type === "hits" &&
            result.hits.length === 1 &&
            result.hits[0]?.pair === 0 &&
            nclose(result.time, firstEntry, maximumBracket), "disjoint rigid brackets publish the earliest pair alone");
      } else {
        // A fixed x offset delays the entry by exactly offset / speed.
        assert.ok(result.type === "unresolved" &&
            result.issues.length === 2 &&
            result.issues.every(
              ({ pair, reason, window }, i): boolean =>
                pair === i && reason === "ordering" &&
                window.start <= firstEntry + (pair * offset) / speed &&
                firstEntry + (pair * offset) / speed <= window.end,
            ), "overlapping rigid brackets remain unordered");
      }
    }

    const duplicate = AutoMovieEngineCompositionContact.prepareContinuous({
      ...props,
      pairs: [...props.pairs, { a: 0, b: 1, windows: [full] }],
    });
    assert.ok(!duplicate.success &&
        duplicate.errors[0]!.cause === "pair" &&
        duplicate.errors[0]!.axis === "pairs[4]", "reversed duplicate pair");
    const overlap = AutoMovieEngineCompositionContact.prepareContinuous({
      ...props,
      pairs: [{ a: 0, b: 1, windows: [full, { start: 0.75, end: 2 }] }],
    });
    assert.ok(!overlap.success &&
        overlap.errors[0]!.cause === "times" &&
        overlap.errors[0]!.axis === "pairs[0].windows[1].start", "overlapping activity refuses");
    const count = binding.value.preparePaths([moving]);
    assert.ok(!count.success && count.errors[0]!.cause === "count" && count.errors[0]!.value === 1, "missing path slots refuse");
    const malformed = binding.value.preparePaths([
      affine(0, 2, { start: 1, end: 0 }),
      held,
      held,
      late,
      held,
    ]);
    assert.ok(!malformed.success &&
        malformed.errors[0]!.cause === "path" &&
        malformed.errors[0]!.axis === "pairs[0].b.interval", "malformed affine path refuses");
    assert.deepEqual("clear", reader.value.first({ start: 0.5, end: 0.5 }).value.type, "finite empty search");
    const reversed = reader.value.first({ start: 1, end: 0 });
    assert.ok(!reversed.success);
    assert.equal(reversed.value.type, "times", "reversed search");
    assert.deepEqual(
      reversed.errors.map(({ path, value }) => [path, value]),
      [["$input.time", { start: 1, end: 0 }]],
    );
  });
});

describe("AutoMovieEngineCompositionContact.prepareMarkContacts", (): void => {
  /** The arrows a contact mark draws; any other shape is a wrong mark. */
  function arrows(mark: IAutoMovieMark): IAutoMovieMarkArrows {
    if (mark.shape.type !== "arrows")
      throw new Error(`${mark.path} draws ${mark.shape.type}, not arrows`);
    return mark.shape;
  }

  /**
   * Solved contacts acting at one second become one arrow per collider at their
   * contact points, along the force each collider receives, as long as the mean
   * force times the stated scale; other contacts draw nothing.
   *
   * Scenarios:
   *
   * 1. A solver receipt whose step at 1.0 s carries 0.5 N s over 0.01 s, a mean
   *    force of 50 N, at (1, 0, 0) with its normal +Y from the hand toward the
   *    wall, drawn at 1.005 s with 0.002 m per newton, gives two `contact` arrows
   *    from (1, 0, 0) of length 0.1 m: the hand's, at the hand's path, along -Y,
   *    and the wall's, at the wall's path, along +Y.
   * 2. The same receipt drawn at 0.99 s, before its step, at 1.02 s, after the
   *    step's duration, and a geometric receipt draw nothing; a step with a
   *    positive separation draws nothing.
   * 3. Of two steps, the later one at or before the drawn second is read.
   * 4. A nonpositive scale and an acting step with no duration are refused.
   * 5. With the hand dynamic and the wall without ownership history, a stated zero
   *    flags only the hand, a transfer the hand received flags nothing, the
   *    wall's stated zero never flags, and an unstated transfer flags nothing;
   *    with the wall dynamic too both zeros flag; a hand made authored or
   *    returning before the step, a hand whose only event comes after it, and a
   *    call without ownership flag nothing.
   * 6. Under a 0.05 m maximum the 0.1 m arrows keep their directions at 0.05 m as
   *    unflagged `contact/clamped` marks labelled with the clamp and the 25 N
   *    they stand for at least; under a 0.1 m or 0.2 m maximum they stay
   *    `contact` at 0.1 m. A nonpositive maximum is refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names receipt and time eligibility, force direction and scale, sample selection, dynamic ownership flags, clamp labeling and nonpositive inputs.
   * @evidence contracts/development/testing.md#behavioral-verification Hands typed solver and geometric receipts with prepared samples and ownership transitions directly to CompositionContact.markContacts. Reads the two marks' collider paths, arrow vectors, flags and clamp fields.
   * @evidence contracts/development/testing.md#independent-expectations Dividing 0.5 N s by 0.01 s and scaling by 0.002 m/N gives opposed 0.1 m arrows. The later 1 N s sample doubles them. A 0.05 m cap means 25 N, and only explicitly zero transfers to dynamic sides qualify for the ownership flag.
   */
  test("solved contacts acting at one second become one arrow per collider at their contact points, along the force each collider receives, as long as the mean force times the stated scale; other contacts draw nothing", (): void => {
    function step(
      seconds: number,
      impulse: number,
      duration: number,
      separation: number = 0,
    ): IAutoMovieContactReceipt.ISample {
      return {
        start: seconds,
        end: seconds + duration,
        impulse,
        point: { x: 1, y: 0, z: 0 },
        normal: { x: 0, y: 1, z: 0 },
        separation,
        compression: 0,
      };
    }
    function receipt(
      source: "solver" | "geometric",
      samples: ReturnType<typeof step>[],
    ): IAutoMovieContactReceipt {
      return {
        id: "c1",
        source,
        start: 1,
        end: 1.1,
        a: { body: "hero", bone: "leftHand", shape: "palm", material: "skin" },
        b: { body: "wall", bone: "root", shape: "slab", material: "stone" },
        point: { x: 1, y: 0, z: 0 },
        normal: { x: 0, y: 1, z: 0 },
        impulse: source === "solver" ? 0.5 : null,
        separation: 0,
        compression: 0,
        samples,
      };
    }
    function mark(
      receipts: IAutoMovieContactReceipt[],
      seconds: number,
    ): IAutoMovieMark[] {
      return AutoMovieEngineCompositionContact.prepareMarkContacts({
        receipts,
        metresPerNewton: 0.002,
      })(seconds);
    }

    // 1. One acting contact.
    const acting: IAutoMovieMark[] = mark(
      [receipt("solver", [step(1, 0.5, 0.01)])],
      1.005,
    );
    assert.deepEqual(acting.map((m: IAutoMovieMark) => [m.kind, m.path, arrows(m).origins]), [
        ["contact", "hero/leftHand/contact/c1", [1, 0, 0]],
        ["contact", "wall/root/contact/c1", [1, 0, 0]],
      ], "one contact mark per collider");
    const [hand, wall] = acting.map(
      (m: IAutoMovieMark): readonly number[] => arrows(m).vectors,
    );
    assert.ok([hand!, wall!].every(
        (vector: readonly number[], index: number): boolean =>
          nclose(vector[0]!, 0, 1e-12) &&
          nclose(vector[1]!, index === 0 ? -0.1 : 0.1, 1e-12) &&
          nclose(vector[2]!, 0, 1e-12),
      ), `the hand is pushed 0.1 m along -Y and the wall along +Y: ${hand!.join(",")} / ${wall!.join(",")}`);

    // 2. Nothing acting.
    assert.deepEqual([
        mark([receipt("solver", [step(1, 0.5, 0.01)])], 0.99).length,
        mark([receipt("solver", [step(1, 0.5, 0.01)])], 1.02).length,
        mark([receipt("geometric", [step(1, 0.5, 0.01)])], 1.005).length,
        mark([receipt("solver", [step(1, 0.5, 0.01, 0.001)])], 1.005).length,
      ], [0, 0, 0, 0], "before, after, geometric and separated contacts draw nothing");

    // 3. The later step.
    const later: IAutoMovieMark[] = mark(
      [receipt("solver", [step(1, 0.5, 0.01), step(1.01, 1, 0.01)])],
      1.015,
    );
    assert.ok(nclose(arrows(later[1]!).vectors[1]!, 0.2, 1e-12), "the later step is read");

    // 4. Refusals.
    for (const scale of [0, -1])
      assert.throws((): void => {
        AutoMovieEngineCompositionContact.prepareMarkContacts({
          receipts: [],
          metresPerNewton: scale,
        });
      }, `a scale of ${scale} is refused`);
    assert.throws((): void => {
        mark([receipt("solver", [step(1, 0.5, 0)])], 1);
      }, "an acting step with no duration is refused");
    const prepared = AutoMovieEngineCompositionContact.prepareMarkContactsOutcome({
      receipts: [
        { ...receipt("solver", [step(1, 0.5, 0)]), id: "invalid" },
        receipt("solver", [step(1, 0.5, 0.01)]),
      ],
      metresPerNewton: 0.002,
    });
    assert.ok(prepared.success);
    const partial = prepared.value(1.005);
    assert.equal(partial.success, false);
    assert.deepEqual(partial.errors.map(({ kind, path, value }) => [kind, path, value]), [
      ["range", "$input.receipts[0].samples[0].end", 1],
    ]);
    assert.deepEqual(partial.value, acting, "the valid receipt retains its actual arrows");

    // 5. A solved impulse that a dynamic side did not receive.
    function event(
      body: string,
      bone: string,
      seconds: number,
      kind: IAutoMoviePhysicalOwnershipEvent["kind"],
    ): IAutoMoviePhysicalOwnershipEvent {
      return { body, bone, time: seconds, kind };
    }
    const handDynamic: IAutoMoviePhysicalOwnershipEvent[] = [
      event("hero", "leftHand", 0, "dynamic"),
    ];
    function transferred(
      appliedImpulse: { a: number; b: number } | undefined,
      ownership: IAutoMoviePhysicalOwnershipEvent[] | undefined,
    ): boolean[] {
      return AutoMovieEngineCompositionContact.prepareMarkContacts({
        receipts: [
          receipt("solver", [
            {
              ...step(1, 0.5, 0.01),
              ...(appliedImpulse === undefined ? {} : { appliedImpulse }),
            },
          ]),
        ],
        metresPerNewton: 0.002,
        ...(ownership === undefined ? {} : { ownership }),
      })(1.005).map((m: IAutoMovieMark): boolean => m.flagged);
    }
    assert.deepEqual([
        transferred({ a: 0, b: 0 }, handDynamic),
        transferred({ a: 0.5, b: 0 }, handDynamic),
        transferred({ a: 0, b: 0.5 }, handDynamic),
        transferred(undefined, handDynamic),
        transferred({ a: 0, b: 0 }, [
          ...handDynamic,
          event("wall", "root", 0, "dynamic"),
        ]),
        transferred({ a: 0, b: 0 }, [
          ...handDynamic,
          event("hero", "leftHand", 0.9, "authored"),
        ]),
        transferred({ a: 0, b: 0 }, [
          ...handDynamic,
          event("hero", "leftHand", 0.9, "return"),
        ]),
        transferred({ a: 0, b: 0 }, [event("hero", "leftHand", 1.5, "dynamic")]),
        transferred({ a: 0, b: 0 }, undefined),
      ], [
        [true, false],
        [false, false],
        [true, false],
        [false, false],
        [true, true],
        [false, false],
        [false, false],
        [false, false],
        [false, false],
      ], "only a dynamic side's stated zero is flagged");

    // 6. A clamp keeps the direction, shortens the arrow and declares itself.
    // A binary-exact step puts the unclamped arrow exactly on the 0.1 m limit.
    function clamp(maximumLength: number): IAutoMovieMark[] {
      return AutoMovieEngineCompositionContact.prepareMarkContacts({
        receipts: [receipt("solver", [step(1, 50 / 128, 1 / 128)])],
        metresPerNewton: 0.002,
        maximumLength,
      })(1.005);
    }
    const short: IAutoMovieMark[] = clamp(0.05);
    assert.deepEqual(short.map((m: IAutoMovieMark) => [m.kind, m.label, m.color, m.flagged]), [
        [
          "contact/clamped",
          "contact force clamped at 0.05 m (at least 25 N)",
          0x007a6a,
          false,
        ],
        [
          "contact/clamped",
          "contact force clamped at 0.05 m (at least 25 N)",
          0x007a6a,
          false,
        ],
      ], "a 0.1 m arrow under a 0.05 m maximum is clamped and labelled");
    assert.ok(short.every((m: IAutoMovieMark, index: number): boolean => {
        const vector: readonly number[] = arrows(m).vectors;
        return (
          nclose(vector[0]!, 0, 1e-12) &&
          nclose(vector[1]!, index === 0 ? -0.05 : 0.05, 1e-12) &&
          nclose(vector[2]!, 0, 1e-12)
        );
      }), "the clamped arrows keep their directions at 0.05 m");
    for (const maximum of [0.1, 0.2]) {
      const marks = clamp(maximum);
      assert.deepEqual(marks.map((mark) => mark.kind), ["contact", "contact"], `contact kind at maximum ${maximum}`);
      assert.ok(nclose(arrows(marks[0]!).vectors[1]!, -0.1, 1e-12) &&
          nclose(arrows(marks[1]!).vectors[1]!, 0.1, 1e-12), `unclamped arrow lengths at maximum ${maximum}`);
    }
    for (const maximum of [0, -1])
      assert.throws((): void => {
          clamp(maximum);
        }, `a maximum length of ${maximum} is refused`);
  });
});

describe("AutoMovieEngineCompositionContact.prepareMarkSupportWrenches", (): void => {
  /**
   * A vertical request of `requested` newtons allocated `allocated` newtons at a
   * centre of mass 1 m up, with its exact residual and no moment.
   */
  function wrench(
    body: string,
    seconds: number,
    requested: number,
    allocated: number,
  ): IAutoMoviePhysicalSupportWrench {
    function of(force: number): IAutoMoviePhysicalSupportWrench["requested"] {
      return {
        force: { x: 0, y: force, z: 0 },
        torque: { x: 0, y: 0, z: 0 },
      };
    }
    return {
      body,
      time: seconds,
      origin: { x: 0, y: 1, z: 0 },
      requested: of(requested),
      allocated: of(allocated),
      residual: of(requested - allocated),
      pointCount: allocated === 0 ? 0 : 4,
    };
  }

  /** The arrows a wrench mark draws; any other shape is a wrong mark. */
  function arrows(mark: IAutoMovieMark): IAutoMovieMarkArrows {
    if (mark.shape.type !== "arrows")
      throw new Error(`${mark.path} draws ${mark.shape.type}, not arrows`);
    return mark.shape;
  }

  /** Whether two flat coordinate lists agree within 1e-12 m. */
  function close(
    actual: readonly number[],
    expected: readonly number[],
  ): boolean {
    return (
      actual.length === expected.length &&
      actual.every((value: number, index: number): boolean =>
        nclose(value, expected[index]!, 1e-12),
      )
    );
  }

  /**
   * Support wrenches governing one cache step become an allocated-force arrow
   * from the centre of mass and, past the allocator's admitted error, a flagged
   * shortfall arrow from its tip.
   *
   * Scenarios:
   *
   * 1. A record at 1.0 s requesting 100 N up and allocating 60 N, drawn at 1.004 s
   *    with a 1/120 s step and 0.002 m per newton from (0, 1, 0), gives a 0.12 m
   *    allocated arrow from (0, 1, 0) and a flagged 0.08 m shortfall from (0,
   *    1.12, 0); the two add up to the 0.2 m request.
   * 2. The same record drawn at 0.99 s, before it, and at 1.01 s, after its 1/120 s
   *    step, draws nothing; of two records of one body the later one at or before
   *    the second is read, and two bodies each draw their own.
   * 3. A residual of 5e-5 N on a 100 N request, inside the 1e-4 N the allocator
   *    admits, draws no shortfall; a zero allocation draws only the whole request
   *    as shortfall.
   * 4. A nonpositive step or scale is refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes the allocated and residual arrows, per-body time selection, admitted error, zero allocation and nonpositive timing and scale inputs.
   * @evidence contracts/development/testing.md#behavioral-verification Passes prepared vertical wrenches at known times directly to CompositionContact.markSupportWrenches, then reads arrow geometry, flag and ownership paths.
   * @evidence contracts/development/testing.md#independent-expectations Sixty allocated and forty residual newtons give 0.12 m and 0.08 m arrows at 0.002 m/N. With zero allocation the full 0.2 m starts at the centre of mass. A 5e-5 N residual lies below the 1e-4 N admitted error.
   */
  test("support wrenches governing one cache step become an allocated-force arrow from the centre of mass and, past the allocator's admitted error, a flagged shortfall arrow from its tip", (): void => {
    const interval: number = 1 / 120;
    function mark(
      wrenches: IAutoMoviePhysicalSupportWrench[],
      seconds: number,
    ): IAutoMovieMark[] {
      return AutoMovieEngineCompositionContact.prepareMarkSupportWrenches({
        wrenches,
        interval,
        metresPerNewton: 0.002,
      })(seconds);
    }

    // 1. Allocated force and its shortfall.
    const partial: IAutoMoviePhysicalSupportWrench = wrench("hero", 1, 100, 60);
    const drawn: IAutoMovieMark[] = mark([partial], 1.004);
    assert.deepEqual(drawn.map((m: IAutoMovieMark) => [m.kind, m.path, m.flagged]), [
        ["support/allocated", "hero/support/allocated", false],
        ["support/shortfall", "hero/support/shortfall", true],
      ], "allocated and shortfall marks");
    const [allocated, shortfall] = drawn.map(arrows);
    assert.ok(close(allocated!.origins, [0, 1, 0]) &&
        close(allocated!.vectors, [0, 0.12, 0]) &&
        close(shortfall!.origins, [0, 1.12, 0]) &&
        close(shortfall!.vectors, [0, 0.08, 0]), "the allocated arrow is 0.12 m up from the centre of mass and the shortfall continues 0.08 m from its tip");

    // 2. The governing record.
    const later: IAutoMoviePhysicalSupportWrench = wrench(
      "hero",
      1 + interval,
      100,
      100,
    );
    assert.deepEqual([
        mark([partial], 0.99).length,
        mark([partial], 1.01).length,
        mark([partial, later], 1 + interval).map((m: IAutoMovieMark) => m.kind),
        mark([partial, wrench("rival", 1, 50, 50)], 1).map(
          (m: IAutoMovieMark) => m.path,
        ),
      ], [
        0,
        0,
        ["support/allocated"],
        [
          "hero/support/allocated",
          "hero/support/shortfall",
          "rival/support/allocated",
        ],
      ], "earlier, expired, later and per-body records");

    // 3. The admitted error and an unsupported request.
    const unsupported: IAutoMovieMark[] = mark([wrench("hero", 1, 100, 0)], 1);
    assert.deepEqual([
        mark([wrench("hero", 1, 100, 100 - 5e-5)], 1).map(
          (m: IAutoMovieMark) => m.kind,
        ),
        unsupported.map((m: IAutoMovieMark) => [m.kind, m.flagged]),
      ], [["support/allocated"], [["support/shortfall", true]]], "a residual inside the admitted error, and zero allocation");
    assert.ok(close(arrows(unsupported[0]!).origins, [0, 1, 0]) &&
        close(arrows(unsupported[0]!).vectors, [0, 0.2, 0]), "the whole request is shortfall from the centre of mass");

    // 4. Refusals.
    for (const value of [0, -1]) {
      assert.throws((): void => {
        AutoMovieEngineCompositionContact.prepareMarkSupportWrenches({
          wrenches: [],
          interval: value,
          metresPerNewton: 0.002,
        });
      }, `a step of ${value} is refused`);
      assert.throws((): void => {
        AutoMovieEngineCompositionContact.prepareMarkSupportWrenches({
          wrenches: [],
          interval,
          metresPerNewton: value,
        });
      }, `a scale of ${value} is refused`);
    }
  });
});

describe("AutoMovieEngineCompositionContact.prepareMeasure", (): void => {
  /** Rounding of a collider query, metres. */
  const ROUNDING: number = 1e-6;

  /**
   * `measureContact` measures the contact between two subjects' displayed
   * colliders, and its record feeds the outcome audit (`auditOutcome`)
   * unchanged.
   *
   * Scenarios, two 0.1 m spheres at 1 m height:
   *
   * 1. 0.19 m apart they compress by 0.01 m (separation -0.01) and yield a contact
   *    record that satisfies a required hand-on-head contact over 0.9 to 1.1 s.
   * 2. 0.25 m apart they separate by 0.05 m, yield no record, and the audit reports
   *    the missing contact.
   * 3. A side whose bones declare no colliders is refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies the overlapping sphere pair, the disjoint pair and refusal of a requested bone set without colliders.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares the physical queries and calls CompositionContact.measure on posed 0.1 m sphere colliders, then passes the present contact to CompositionOutcome.audit.
   * @evidence contracts/development/testing.md#independent-expectations Subtracting the combined 0.2 m radii from centre gaps 0.19 and 0.25 gives -0.01 and 0.05 m to one micrometre. Only the first produces a contact in the required time and region.
   */
  test("measureContact measures the contact between two subjects' displayed colliders, and its record feeds the outcome audit (auditOutcome) unchanged", async (): Promise<void> => {
    const queries: IAutoMoviePreparePhysicalGeometry.IQueries =
      await Geometry.prepare();
    const profile: IAutoMoviePhysicalProfile = PhysicalFixtures.sphere(0.1);
    function side(subject: string, x: number): IAutoMovieMeasureContact.ISide {
      return {
        subject,
        region: subject === "a" ? "hand" : "head",
        profile,
        segments: {
          root: {
            position: { x, y: 1, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
        },
        bones: ["root"],
      };
    }
    const a = side("a", 0);
    const b = side("b", 0.19);
    const measure = AutoMovieEngineCompositionContact.prepareMeasure({
      a,
      b,
      queries,
    });
    const touching = measure(a.segments, b.segments, 1);
    const apart = measure(a.segments, side("b", 0.25).segments, 1);
    const outcome: IAutoMovieAuditOutcome.IOutcome = {
      id: "lands",
      required: [
        {
          a: { subject: "a", region: "hand" },
          b: { subject: "b", region: "head" },
          window: { start: 0.9, end: 1.1 },
        },
      ],
    };
    assert.ok(Math.abs(touching.separation + 0.01) < ROUNDING &&
        touching.contact !== null &&
        AutoMovieEngineCompositionOutcome.audit(outcome, [touching.contact])
          .length === 0 &&
        Math.abs(apart.separation - 0.05) < ROUNDING &&
        apart.contact === null &&
        AutoMovieEngineCompositionOutcome.audit(outcome, []).length === 1, "the measured contacts");
    let refused: boolean = false;
    try {
      AutoMovieEngineCompositionContact.prepareMeasure({
        a: { ...a, bones: ["none"] },
        b,
        queries,
      })(a.segments, b.segments, 1);
    } catch (error: unknown) {
      refused = error instanceof Error;
    }
    assert.ok(refused, "no colliders refuses");
  });
});

describe("AutoMovieEngineCompositionContact.prepareResolveEvents degenerate steps", (): void => {
  /**
   * Step planning and contact search terminate at their numerical limits.
   *
   * Scenarios:
   *
   * 1. A step planner over [1e20, 1e20 + 1e6] s, where doubles lie 16384 s apart,
   *    sampling at 120 Hz, whose period no longer moves the clock, is refused;
   *    the same planner over [0, 2] s schedules a swing and replays its departure.
   * 2. A weapon resting inside a wall and live from 1e7 + 0.3 s, past 2^23 s where
   *    adjacent doubles lie farther apart (1.86e-9 s) than the scan's 1e-9 s
   *    resolution, on a 1/120 s grid from 1e7 s, is reported against the wall at
   *    its first live second: the halving toward an unmeasured clear end stops at
   *    adjacent doubles.
   * 3. A contact span to an infinite end, and a step (1e-20 s) whose count over one
   *    second passes 2^53, are refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes finite iterators for representable steps and explicit refusal of invalid grids.
   * @evidence contracts/development/testing.md#behavioral-verification Schedules normal and unrepresentable 120 Hz spans and resolves an already-touching late collider near adjacent doubles, then supplies infinite and excessive grids.
   * @evidence contracts/development/testing.md#independent-expectations At 1e20 s neighboring floats are 16384 s apart and cannot advance a 120 Hz period. A known late live time fixes contact, while interval count past 2^53 is invalid.
   */
  test("step planning and contact search terminate at their numerical limits", (): void => {
    // 1. A clock period under the time resolution.
    const pattern: IAutoMovieStepPlanner.IInput["pattern"] =
      PhysicalSupportFixtures.body(PhysicalModelFixtures.quadrupod(), 0).balance!
        .pattern;
    function planner(start: number, span: number): IAutoMovieStepPlanner {
      return new Planner({
        pattern,
        start,
        end: start + span,
        rate: 120,
        desired: (
          seconds: number,
        ): Record<string, IAutoMovieStepPlanner.IPlacement> =>
          Object.fromEntries(
            pattern.limbs.map(
              (
                limb: (typeof pattern.limbs)[number],
              ): [string, IAutoMovieStepPlanner.IPlacement] => [
                limb.bone,
                {
                  point: [seconds - start, limb.offset.left],
                  yaw: 0,
                  pitch: 0,
                  clearance: 0,
                },
              ],
            ),
          ),
        heading: (): number => 0,
        reservations: [],
        duration: 0.2,
        threshold: 0.1,
        height: 0.04,
        maximumStride: 0.6,
        overlap: 0,
        reservationMargin: 0,
        margin: 0,
        yawLever: 0,
        pitchLever: 0,
        alternationWindow: 0,
      });
    }
    assert.ok(throwsError((): unknown => planner(1e20, 1e6), "resolution"), "a period that no longer moves the clock is refused");
    const normal: IAutoMovieStepPlanner = planner(0, 2);
    const first: IAutoMovieStepPlanner.IStep = normal.steps[0]!;
    assert.deepEqual(first?.kind, "swing", "the normal schedule starts with a swing");
    const departure: IAutoMovieStepPlanner.IState = normal.prepareAt(first.bone)(
      first.start,
    );
    assert.deepEqual(departure.phase, "swing", "the first step replays as a swing");
    assert.ok(Math.abs(departure.placement.point[0]) <= 1e-9, "the swing departs from the initial placement within 1 nm");

    // 2. A late-live weapon past 2^23 s.
    const from: number = 1e7;
    const live: number = from + 0.3;
    const inside: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
    function prepare(step: number): (
      start: number,
      end: number,
    ) => IAutoMovieResolveContactEvents.IEvent[] {
      return AutoMovieEngineCompositionContact.prepareResolveEvents({
        weapons: [
          {
            id: "fist",
            owner: "S",
            radius: 0.05,
            start: live,
            position: (): IAutoMovieVector3 => inside,
          },
        ],
        bodies: [
          { id: "wall", distance: (p: IAutoMovieVector3): number => -p.x },
        ],
        step,
      });
    }
    const resolve = prepare(1 / 120);
    const events: IAutoMovieResolveContactEvents.IEvent[] =
      resolve(from, from + 1);
    assert.ok(events.length === 1 &&
        events[0]!.against === "wall" &&
        events[0]!.time === live, "a late-live weapon past 2^23 s touches at its first live second");

    // 3. Unbounded and uncountable grids.
    assert.ok(throwsError((): unknown => resolve(from, Infinity), "safe-integer count"), "an infinite span end is refused");
    assert.ok(throwsError(
        (): unknown => prepare(1e-20)(from, from + 1),
        "safe-integer count",
      ), "a step count past 2^53 is refused");
  });
});
