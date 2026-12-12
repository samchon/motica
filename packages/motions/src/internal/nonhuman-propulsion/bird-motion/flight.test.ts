import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineEntity } from "@automovie/engine";
import type { IAutoMovieArticulatedRig, IAutoMovieEntity, IAutoMovieMotionCycle, IAutoMovieMotionEntityPlan, IAutoMovieMotionPose } from "@automovie/interface";
import type { AutoMovieMotionBird } from "../../../entity/AutoMovieMotionBird";
import { flight as birdFlight } from "./flight";

/** Assert a condition, naming the check. */
function predicate(title: string, condition: boolean): void {
  assert.ok(condition, title);
}

/** Assert deep equality, naming the check. */
function equals<T>(title: string, actual: T, expected: T): void {
  assert.deepEqual(actual, expected, title);
}

/** Verifies flapping, banked flight, glide tucks and authored hinge limits. */
describe("entity bird", () => {
  test("verifies flapping, banked flight, glide tucks and authored hinge limits", () => {
    flap();
    soar();
    intermittent();
    refusals();
  });

  type Link = "trunk" | "leftShoulder" | "rightShoulder" | "leftTip" | "rightTip";
  type Bone = IAutoMovieArticulatedRig.IBone<Link>;

  /**
   * Pins a bilateral wing stroke on the course's film clock.
   *
   * Scenarios:
   *
   * 1. A 2 Hz stroke bottoms a quarter second after a nonzero flight start.
   * 2. Both displayed tips descend by the same amount from their shoulder
   *    heights, as their two rig axes mirror the same hinge travel.
   * 3. The flight's cue, rate and wingbeat keep their clocks. Shuffled reads
   *    replay, and reads before and after the course hold the endpoint poses.
   */
  function flap(): void {
    const plan: IAutoMovieMotionEntityPlan<Link> = planFlight(flight());
    const prepared: IAutoMovieEntity.IPrepared<Link> =
      AutoMovieEngineEntity.prepare(plan.entity);
    const low: IAutoMovieMotionPose<Link> = plan.pose(10.25);
    const displayed: IAutoMovieEntity.IPosed<Link> = prepared.pose(low);
    const tipHeight: number = 3 - 0.4 * Math.sin((40 * Math.PI) / 180);
    predicate(
      "the two tips are equally low on the forward-moving body",
      nclose(displayed.links.leftTip.position.y, tipHeight, 1e-9) &&
        nclose(displayed.links.rightTip.position.y, tipHeight, 1e-9) &&
        nclose(low.root.position.z, 5, 1e-9) &&
        nclose(plan.rate(10.25)!.velocity.z, 4, 1e-9),
    );
    equals("course cue", plan.instants, [
      { name: "leg1Start", time: 10 },
    ]);
    const cycle: IAutoMovieMotionCycle = plan.cycles[0]!;
    predicate(
      "wingbeat and clip endpoints share the film clock",
      plan.cycles.length === 1 &&
        cycle.name === "wingbeat" &&
        nclose(cycle.phase(10.25), 0.5, 1e-9) &&
        cycle.count(12.25) === 2 &&
        nclose(cycle.phase(12.25), 0.75, 1e-9) &&
        cycle.period(12.25) === Infinity &&
        nclose(plan.start, 10, 1e-9) &&
        nclose(plan.end, 11.375, 1e-9) &&
        nclose(plan.pose(12.25).root.position.z, 9.5, 1e-9) &&
        nclose(plan.pose(9.5).travels.leftShoulder!, 40, 1e-9) &&
        nclose(plan.pose(12.25).travels.leftShoulder!, 0, 1e-9),
    );
    low.root.position.z = 0;
    const replay: IAutoMovieMotionPose<Link> = plan.pose(10.25);
    predicate(
      "revisiting the stroke returns an independent pose",
      nclose(replay.root.position.z, 5, 1e-9) &&
        nclose(replay.travels.leftShoulder!, -40, 1e-9) &&
        nclose(replay.travels.rightShoulder!, -40, 1e-9),
    );
  }

  /**
   * Pins held spread wings on a banked course.
   *
   * Scenarios:
   *
   * 1. A glide and a soar both retain the rig's spread shoulder pose.
   * 2. The spread tips bank with the body through a quarter turn.
   */
  function soar(): void {
    const props: AutoMovieMotionBird.IFlight<Link> = flight();
    for (const mode of ["glide", "soar"] as const) {
      const plan: IAutoMovieMotionEntityPlan<Link> = planFlight({
        ...props,
        wings: { ...props.wings, mode },
        course: {
          ...props.course,
          legs: [{ type: "turn", radius: 8, angle: 90, speed: 4 }],
        },
      });
      const end: IAutoMovieMotionPose<Link> = plan.pose(plan.end);
      const shown: IAutoMovieEntity.IPosed<Link> = AutoMovieEngineEntity.prepare(
        plan.entity,
      ).pose(end);
      predicate(
        mode + " carries spread wings through the turn",
        plan.cycles.length === 0 &&
          (end.travels.leftShoulder ?? 0) === 0 &&
          (end.travels.rightShoulder ?? 0) === 0 &&
          nclose(end.root.position.x, 10, 1e-9) &&
          nclose(end.root.position.y, 3, 1e-9) &&
          nclose(end.root.position.z, 12, 1e-9) &&
          shown.links.leftTip.position.y < shown.links.rightTip.position.y,
      );
    }
  }

  /**
   * Pins the rig binding across the power stroke and pause.
   *
   * Scenarios:
   *
   * 1. At 2 Hz and half duty, 0.75 seconds into the flight is in the pause
   *    described by Tobalske (2007, DOI 10.1242/jeb.000273).
   * 2. The bounding pause holds each hinge's signed tucked travel, and the
   *    gliding pause leaves those hinges at their spread rest.
   */
  function intermittent(): void {
    for (const mode of ["flapBound", "flapGlide"] as const) {
      const props: AutoMovieMotionBird.IFlight<Link> = flight(mode);
      const plan: IAutoMovieMotionEntityPlan<Link> = planFlight(props);
      const pause: IAutoMovieMotionPose<Link> = plan.pose(10.75);
      const stroke: IAutoMovieMotionPose<Link> = plan.pose(10.25);
      predicate(
        mode + " applies the authored fold at the bounding pause",
        nclose(pause.travels.leftShoulder!, 40, 1e-9) &&
          nclose(stroke.travels.leftShoulder!, -40, 1e-9) &&
          nclose(pause.travels.leftTip ?? 0, mode === "flapBound" ? 60 : 0, 1e-9) &&
          nclose(pause.travels.rightTip ?? 0, mode === "flapBound" ? -60 : 0, 1e-9) &&
          nclose(stroke.travels.leftTip ?? 0, 0, 1e-9) &&
          nclose(stroke.travels.rightTip ?? 0, 0, 1e-9),
      );
    }
  }

  /**
   * Pins the owning refusal from each stage of flight preparation.
   *
   * Scenarios:
   *
   * 1. An empty course and a nonpositive mass retain their kernel diagnostics.
   * 2. An 80-degree stroke fits 40-degree hinges exactly and exceeds 39.99-degree
   *    hinges.
   * 3. Missing, duplicated or wrongly parented bindings refuse before sampling.
   */
  function refusals(): void {
    const props: AutoMovieMotionBird.IFlight<Link> = flight();
    refused({ ...props, course: { ...props.course, legs: [] } }, "legs", "legs");
    refused({ ...props, wings: { ...props.wings, mass: 0 } }, "size", "mass");
    predicate(
      "stroke exactly at the shoulder limits",
      birdFlight(props).success,
    );
    const narrow: AutoMovieMotionBird.IFlightError = refused(
      { ...props, entity: bird(39.99) },
      "wing-joint",
      "wings.shoulders.left",
    );
    predicate(
      "the refusal gives the hinge's feasible travel",
      narrow.feasible !== null &&
        nclose(narrow.feasible.minimum!, -39.99, 1e-9) &&
        nclose(narrow.feasible.maximum!, 39.99, 1e-9) &&
        narrow.feasible.unit === "deg",
    );
    refused(
      {
        ...props,
        wings: {
          ...props.wings,
          shoulders: { left: "leftShoulder", right: "leftShoulder" },
        },
      },
      "wing-joint",
      "wings.shoulders.right",
    );
    refused(
      {
        ...props,
        wings: {
          ...props.wings,
          shoulders: { ...props.wings.shoulders, right: "trunk" },
        },
      },
      "wing-joint",
      "wings.shoulders.right",
    );
    refused(
      { ...props, wings: { ...props.wings, mode: "flapBound", folds: undefined } },
      "wing-joint",
      "wings.folds.left",
    );
    refused(
      {
        ...props,
        wings: {
          ...props.wings,
          mode: "flapBound",
          folds: {
            left: { link: "rightTip", folded: -60 },
            right: { link: "leftTip", folded: 60 },
          },
        },
      },
      "wing-joint",
      "wings.folds.left",
    );
    const partial = birdFlight({
      ...props,
      wings: {
        ...props.wings,
        shoulders: { ...props.wings.shoulders, right: "trunk" },
        mass: 0,
      },
    });
    assert.equal(partial.success, false);
    assert.deepEqual(partial.errors.map(({ path }) => path), [
      "$input.wings.mass",
      "$input.wings.shoulders.right",
    ]);
    assert.ok(partial.value !== null);
    const at = 10.25;
    assert.deepEqual(partial.value.pose(at).root, planFlight(props).pose(at).root);
    assert.deepEqual(partial.value.pose(at).travels, {});
  }

  function refused(
    props: AutoMovieMotionBird.IFlight<Link>,
    cause: AutoMovieMotionBird.IFlightError["cause"],
    axis: string,
  ): AutoMovieMotionBird.IFlightError {
    const result: AutoMovieMotionBird.IFlightResult<Link> =
      birdFlight(props);
    if (result.success) throw new Error("Expected a refusal at " + axis);
    const error = result.errors.find((finding) => finding.axis === axis);
    assert.ok(error, `no finding at ${axis}`);
    equals("refusal cause at " + axis, error.cause, cause);
    return error;
  }

  function planFlight(
    props: AutoMovieMotionBird.IFlight<Link>,
  ): IAutoMovieMotionEntityPlan<Link> {
    const result: AutoMovieMotionBird.IFlightResult<Link> =
      birdFlight(props);
    if (!result.success) assert.fail(result.errors.map(({ path, reason }) => `${path}: ${reason}`).join("\n"));
    return result.value;
  }

  function flight(
    mode: AutoMovieMotionBird.WingMode = "flap",
  ): AutoMovieMotionBird.IFlight<Link> {
    return {
      entity: bird(40),
      wings: {
        mode,
        // Pigeon dimensions from Pennycuick (1990, DOI 10.1242/jeb.150.1.171).
        mass: 0.456,
        span: 0.647,
        area: 0.064,
        // Authored timing and travel make the samples and limits exact.
        frequency: 2,
        amplitude: 80,
        duty: 0.5,
        shoulders: { left: "leftShoulder", right: "rightShoulder" },
        folds: {
          left: { link: "leftTip", folded: 60 },
          right: { link: "rightTip", folded: -60 },
        },
      },
      course: {
        start: {
          time: 10,
          position: { x: 2, y: 3, z: 4 },
          heading: 0,
          climb: 0,
          speed: 4,
        },
        legs: [{ type: "climb", length: 5.5, angle: 0, speed: 4 }],
        acceleration: 2,
        deceleration: 2,
      },
    };
  }

  function bird(shoulderLimit: number): IAutoMovieEntity<Link> {
    return {
      id: "bird",
      profile: null,
      bodies: [],
      sites: [],
      slots: [],
      effectors: [],
      rig: {
        id: "bird-rig",
        bones: [
          bone("trunk", null, 0, { type: "fixed" }),
          bone("leftShoulder", "trunk", 0.1, hinge(0, 1, shoulderLimit)),
          bone("rightShoulder", "trunk", -0.1, hinge(0, -1, shoulderLimit)),
          bone("leftTip", "leftShoulder", 0.4, hinge(1, 0, 60)),
          bone("rightTip", "rightShoulder", -0.4, hinge(1, 0, 60)),
        ],
      },
    };
  }

  function bone(
    link: Link,
    parent: Link | null,
    x: number,
    joint: Bone["joint"],
  ): Bone {
    return {
      bone: link,
      parent,
      joint,
      rest: {
        translation: { x, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
    };
  }

  function hinge(y: number, z: number, maximum: number): Bone["joint"] {
    return {
      type: "revolute",
      axis: { x: 0, y, z },
      limit: { type: "range", min: -maximum, max: maximum },
    };
  }
});
