import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeDog,
  AutoMovieArchetypeQuadruped,
  AutoMovieArchetypeQuadrupedEntity,
} from "@automovie/archetypes";
import {
  AutoMovieEngineEntity,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineMotionTrajectoryPlanner,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  AutoMovieQuadrupedLink,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionEntityVerdicts,
  IAutoMovieMotionHumanVerdicts,
  IAutoMovieMotionLegged,
  IAutoMovieMotionPose,
} from "@automovie/interface";

import { AutoMovieMotionEntityVerdicts, AutoMovieMotionLegged } from "../index";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";

describe("audit entity verdicts", () => {
  /**
   * `AutoMovieMotionEntityVerdicts.read` reports each bound an entity's drawn
   * motion breaks, and nothing on a motion that keeps them.
   *
   * Scenarios:
   *
   * 1. A stock dog walking 0.75 m/s along a 3 m straight, its stances given, is
   *    clean.
   * 2. The same walk with its root lowered 5 mm reads `floor` on the paws, about
   *    5 mm deep against the 2 mm bound.
   * 3. With its root stepped 20 mm forward between two frames at 1 s, it reads
   *    `jump` of about 20 mm against the 5 mm bound, and nothing at the same
   *    speed spread over a second.
   * 4. With its root drifting 20 mm through one interior stance of the left fore,
   *    it reads `slip` of the left fore, about 20 mm against the 5 mm bound.
   * 5. With its root hopping 30 mm by a raised cosine over 0.2 s, whose fall
   *    accelerates down at 14.8 m/s^2, it reads `pull` at the root above gravity.
   */
  test("`AutoMovieMotionEntityVerdicts.read` reports each bound an entity's drawn motion breaks, and nothing on a motion that keeps them", () => {
    const dog = requireArchetypeFixture(AutoMovieArchetypeDog.create(
      { mass: 22, cohort: "pet", tempo: 0 },
      43,
    ));
    const entity = AutoMovieArchetypeQuadrupedEntity.of(dog);
    const rest = AutoMovieEngineEntity.prepare(entity).pose({
      root: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      links: {},
      travels: {},
    });
    const trajectory = AutoMovieEngineMotionTrajectoryPlanner.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 3 }],
      cruise: 0.75,
      startSpeed: 0.75,
      endSpeed: 0.75,
    });
    if (!trajectory.success) throw new Error(trajectory.errors[0]!.reason);
    const moved = AutoMovieMotionLegged.move({
      table: AutoMovieArchetypeQuadruped.species(dog).table,
      body: {
        withers: dog.dimensions.withersHeight!,
        hip: rest.links.leftHindFemur.position.y,
        mass: dog.properties.mass,
      },
      entity,
      trajectory: trajectory.value,
    });
    if (!moved.success)
      assert.fail(moved.errors.map(({ axis, reason }) => `${axis}: ${reason}`).join("\n"));
    const { plan, footfalls } = moved.value;
    const stances: IAutoMovieMotionEntityVerdicts.IStance[] =
      footfalls.stances.map(
        (
          stance: IAutoMovieMotionLegged.IStance,
        ): IAutoMovieMotionEntityVerdicts.IStance => ({
          effector: stance.effector,
          start: stance.start,
          end: stance.end,
        }),
      );
    function read(
      shift: (seconds: number) => { x: number; y: number },
    ): IAutoMovieMotionHumanVerdicts.IReport {
      const shifted: IAutoMovieMotionEntityPlan<AutoMovieQuadrupedLink> = {
        ...plan,
        pose: (seconds: number): IAutoMovieMotionPose<AutoMovieQuadrupedLink> => {
          const pose: IAutoMovieMotionPose<AutoMovieQuadrupedLink> =
            plan.pose(seconds);
          const by: { x: number; y: number } = shift(seconds);
          return {
            ...pose,
            root: {
              ...pose.root,
              position: {
                x: pose.root.position.x,
                y: pose.root.position.y + by.y,
                z: pose.root.position.z + by.x,
              },
            },
          };
        },
      };
      return AutoMovieMotionEntityVerdicts.read({
        subject: "dog",
        plan: shifted,
        model: dog,
        shapes: dog.shapes(),
        stances,
      });
    }
    function worst(
      report: IAutoMovieMotionHumanVerdicts.IReport,
      check: string,
    ): number {
      return Math.max(
        0,
        ...report.findings
          .filter(
            (finding: IAutoMovieMotionHumanVerdicts.IFinding): boolean =>
              finding.check === check,
          )
          .map(
            (finding: IAutoMovieMotionHumanVerdicts.IFinding): number =>
              finding.value,
          ),
      );
    }

    const clean = read((): { x: number; y: number } => ({ x: 0, y: 0 }));
    assert.deepStrictEqual(clean.findings.map(
        (finding: IAutoMovieMotionHumanVerdicts.IFinding): string =>
          `${finding.check} ${finding.where} ${finding.value}`,
      ), [], "the walk is clean");

    const sunk = read((): { x: number; y: number } => ({ x: 0, y: -0.005 }));
    assert.ok(Math.abs(worst(sunk, "floor") - 0.005) <= 0.001 &&
        sunk.findings.every(
          (finding: IAutoMovieMotionHumanVerdicts.IFinding): boolean =>
            finding.check !== "floor" ||
            finding.limit === AutoMovieEngineFilmTolerance.RIGID,
        ), `a root 5 mm low reads floor (${worst(sunk, "floor")} m)`);

    const stepped = read((seconds: number): { x: number; y: number } => ({
      x: seconds >= 1 ? 0.02 : 0,
      y: 0,
    }));
    const spread = read((seconds: number): { x: number; y: number } => ({
      x: 0.02 * Math.min(1, Math.max(0, seconds - 1)),
      y: 0,
    }));
    assert.ok(Math.abs(worst(stepped, "jump") - 0.02) <= 0.002 &&
        worst(spread, "jump") === 0, `a 20 mm step reads jump (${worst(stepped, "jump")} m), the same spread over a second does not`);

    const stance: IAutoMovieMotionLegged.IStance = footfalls.stances.find(
      (row: IAutoMovieMotionLegged.IStance): boolean =>
        row.effector === "leftFore" && row.start > 0.5 && row.end < plan.end,
    )!;
    const drifting = read((seconds: number): { x: number; y: number } => ({
      x:
        0.02 *
        Math.min(
          1,
          Math.max(0, (seconds - stance.start) / (stance.end - stance.start)),
        ),
      y: 0,
    }));
    const slips: IAutoMovieMotionHumanVerdicts.IFinding[] =
      drifting.findings.filter(
        (finding: IAutoMovieMotionHumanVerdicts.IFinding): boolean =>
          finding.check === "slip",
      );
    assert.ok(slips.some(
        (finding: IAutoMovieMotionHumanVerdicts.IFinding): boolean =>
          finding.where === "leftFore",
      ) && Math.abs(worst(drifting, "slip") - 0.02) <= 0.002, `a 20 mm drift through a stance reads slip (${worst(drifting, "slip")} m)`);

    const hopping = read((seconds: number): { x: number; y: number } => ({
      x: 0,
      y:
        seconds >= 2 && seconds <= 2.2
          ? 0.015 * (1 - Math.cos((2 * Math.PI * (seconds - 2)) / 0.2))
          : 0,
    }));
    assert.ok(worst(hopping, "pull") > AutoMovieEngineGravity.STANDARD &&
        hopping.findings.some(
          (finding: IAutoMovieMotionHumanVerdicts.IFinding): boolean =>
            finding.check === "pull" &&
            finding.where === "root" &&
            finding.time > 2 &&
            finding.time < 2.2,
        ), `a 30 mm hop over 0.2 s reads pull (${worst(hopping, "pull")} m/s^2)`);
  });
});
