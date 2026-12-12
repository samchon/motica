import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeDog,
  AutoMovieArchetypeQuadruped,
  AutoMovieArchetypeQuadrupedEntity,
  AutoMovieArchetypeQuadrupedGait,
} from "@automovie/archetypes";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineEntity,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionTrajectoryPlanner,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  AutoMovieQuadrupedLink,
  IAutoMovieEntity,
  IAutoMovieMotionHumanVerdicts,
  IAutoMovieMotionLegged,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionEntityVerdicts, AutoMovieMotionLegged } from "../index";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";

describe("legged postures sit", () => {
  /**
   * A stock dog's seated supports through the published entity plan.
   *
   * Scenarios:
   *
   * 1. Both hind paw centres keep their standing footprints through descent,
   *    hold and rise. During the hold, the haunches touch the level floor and
   *    do not move. A stock animal contributes its own bearing surface.
   * 2. The public entity audit reads the actual model solids through descent,
   *    hold and rise. The hind tibiae clear the ground in the interior of the
   *    rise and at the seated and standing keys. Reading the same film second
   *    again gives the same contact after intervening reads out of order.
   * 3. Missing pelvis geometry and equal-time keys refuse at preparation.
   * 4. Terrain with valid paw plants and no height for the pelvis refuses
   *    during preparation and names the unsupported ground query.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Reads the public legged plan through the prepared entity and audits the placed figure.
   * @evidence contracts/development/testing.md#independent-expectations Uses the stock rig's resting paw positions and the authored level floor as the seated support witnesses.
   * @evidence contracts/development/common.md#meaningful-documentation Names the paw and pelvis supports, the supported phase and the preparation refusals.
   */
  test("A stock dog's seated supports through the published entity plan", () => {
    const dog = requireArchetypeFixture(AutoMovieArchetypeDog.create({ cohort: "pet", mass: 22 }, 43));
    const entity = AutoMovieArchetypeQuadrupedEntity.of(dog, { pelvis: true });
    const prepared = AutoMovieEngineEntity.prepare(entity);
    const rest = prepared.pose({
      root: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      links: {},
      travels: {},
    });
    const table = AutoMovieArchetypeQuadruped.species(dog).table;
    const body: IAutoMovieMotionLegged.IBody = {
      withers: dog.dimensions.withersHeight!,
      hip: rest.links.leftHindFemur.position.y,
      mass: dog.properties.mass,
    };
    // The seated tail tucks by 65 degrees, curled in equal shares over its
    // three caudal links.
    const tuck = [65 / 3, 0, 0] as const;
    const tucked = { tail: tuck, tailMiddle: tuck, tailTip: tuck } as const;
    const keys = [
      { time: 0.75, posture: "stand", stop: true },
      { time: 3.75, posture: "sit", turns: tucked, stop: true },
      { time: 5.25, posture: "sit", turns: tucked, stop: true },
      { time: 8.25, posture: "stand", stop: true },
    ] as const;
    const result = AutoMovieMotionLegged.pose({ entity, table, body, keys });
    if (!result.success)
      throw new Error(`Sit refused: ${result.errors[0]!.axis} ${String(result.errors[0]!.value)} ${result.errors[0]!.reason}`);
    const plan = result.value;
    function frame(t: number): IAutoMovieEntity.IPosed<AutoMovieQuadrupedLink, string> {
      return prepared.pose(plan.pose(t));
    }

    const seated: IAutoMovieVector3 = frame(3.75).effectors.haunches!.position;
    assert.ok(rest.effectors.haunches!.position.y > 0.1 &&
        nclose(seated.y, 0, AutoMovieEngineFilmTolerance.RIGID), "the hindquarters descend from standing to the actual floor");
    for (const t of [8.25, 2.25, 5.25, 0.75, 6.75, 4.5, 3.75]) {
      const { effectors } = frame(t);
      for (const id of ["leftHind", "rightHind"] as const)
        assert.ok(vclose(effectors[id]!.position, rest.effectors[id]!.position, AutoMovieEngineFilmTolerance.RIGID), `hind paw ${id} keeps its source footprint at ${t}`);
      if (t >= 3.75 && t <= 5.25)
        assert.ok(vclose(effectors.haunches!.position, seated, AutoMovieEngineFilmTolerance.RIGID), `the haunches hold their bearing point at ${t}`);
    }
    const report = AutoMovieMotionEntityVerdicts.read({
      subject: dog.id,
      plan,
      model: dog,
      shapes: dog.shapes(),
      stances: [
        { effector: "leftHind", start: 0.75, end: 8.25 },
        { effector: "rightHind", start: 0.75, end: 8.25 },
        { effector: "haunches", start: 3.75, end: 5.25 },
      ],
    });
    const firstFloor: IAutoMovieMotionHumanVerdicts.IFinding | undefined =
      report.findings.find(
        (finding: IAutoMovieMotionHumanVerdicts.IFinding): boolean =>
          finding.check === "floor",
      );
    let witness: string = "";
    if (firstFloor !== undefined) {
      const floorFrame: Readonly<Record<AutoMovieQuadrupedLink, IAutoMovieRigidTransform>> =
        frame(firstFloor.time).links;
      const heights: number[] = [
        floorFrame.leftHindFemur.position.y,
        floorFrame.leftHindTibia.position.y,
        floorFrame.leftHindCannon.position.y,
        floorFrame.leftHindPastern.position.y,
      ];
      witness = ` (left hind joint heights at ${firstFloor.time} s ${heights.join(", ")})`;
    }
    assert.ok(report.clean, `seated take audit ${JSON.stringify(report.findings)}${witness}`);

    const noSeat = AutoMovieMotionLegged.pose({
      entity: {
        ...entity,
        effectors: entity.effectors.filter(
          (effector) => effector.kind !== "pelvis",
        ),
      },
      table,
      body,
      keys,
    });
    assert.ok(!noSeat.success && noSeat.errors[0]!.axis === "entity.effectors", "a sit requests a real pelvis contact");
    const [error] = noSeat.errors;
    assert.equal(error?.domain, "motion");
    assert.equal(error?.severity, "error");
    assert.equal(error?.act, "pose");
    assert.equal(error?.location?.subject, entity.id);
    assert.equal(error?.value, "pelvis");
    assert.equal("data" in noSeat, false);
    const coincident = AutoMovieMotionLegged.pose({
      entity,
      table,
      body,
      keys: [keys[0], { ...keys[1], time: keys[0].time }],
    });
    assert.ok(!coincident.success && coincident.errors[0]!.axis === "keys[1].time", "coincident keys refuse");
    const noGroundUnderSeat = AutoMovieMotionLegged.pose({
      entity,
      table,
      body,
      keys,
      ground: {
        sample: (): { height: number; normal: null } => ({
          height: 0,
          normal: null,
        }),
        height: (): number => {
          throw new Error("Terrain ends behind the paws.");
        },
      },
    });
    assert.ok(!noGroundUnderSeat.success && noGroundUnderSeat.errors[0]!.axis === "ground" &&
        noGroundUnderSeat.errors[0]!.reason.includes("Terrain ends behind the paws"), "a seated pelvis also needs a ground height");
  });
});

/**
 * Plan a walk between two rows that each override one pair's stance: each pair
 * interpolates its own stance, the omitted pair keeping its row's stance.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the partial pair overrides and the refused override's owning axis.
 * @evidence contracts/development/testing.md#behavioral-verification Plans footfalls over a 3 m/s straight on a two-row walk table and reads each footfall's duty, then plans invalid overrides.
 * @evidence contracts/development/testing.md#independent-expectations Halfway between the rows the fore pair interpolates its own 0.25 s override toward the second row's 0.75 s stance, and the hind pair the first row's 0.5 s stance toward its own 1.5 s override; over the interpolated stride time these give fore and hind duties of 5/16 and 5/8.
 */
describe("AutoMovieMotionLegged.plan pair stances", () => {
  const walk: AutoMovieArchetypeQuadrupedGait.IGait = {
    rows: [
      { speed: 2, stride: 1, deviation: 0.25, stance: 0.5, stances: { fore: 0.25 } },
      { speed: 4, stride: 2, deviation: 0.5, stance: 0.75, hindStance: 1.25, stances: { hind: 1.5 } },
    ],
    phases: { leftFore: 0, rightFore: 0.5, leftHind: 0.25, rightHind: 0.75 },
    bob: 0.1,
    nod: { range: 5, timing: "support" },
    fold: { fore: 15, hind: 20 },
    lift: { fore: 0.1, hind: 0.15 },
  };
  const table = (gait: AutoMovieArchetypeQuadrupedGait.IGait): AutoMovieArchetypeQuadrupedGait.ITable => ({
    limbs: AutoMovieArchetypeQuadrupedGait.LIMBS,
    order: ["walk"],
    gaits: { walk: gait },
    reference: 1,
    hysteresis: 0,
    follow: { fore: 0, hind: 0.25 },
  });
  function props(): Omit<Parameters<typeof AutoMovieMotionLegged.plan>[0], "table"> {
    const route = AutoMovieEngineMotionTrajectoryPlanner.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 24 }],
      cruise: 3,
      startSpeed: 3,
      endSpeed: 3,
    });
    if (!route.success) throw new Error(route.errors[0]!.reason);
    return { body: { withers: 1, hip: 0.8 }, trajectory: route.value };
  }

  test("interpolates each pair's own stance and keeps the omitted pair's row stance", () => {
    const planned = AutoMovieMotionLegged.plan({ ...props(), table: table(walk) });
    assert.ok(planned.success);
    const stride = planned.value.strides[1]!;
    assert.equal(stride.footfalls.length, 4);
    for (const footfall of stride.footfalls)
      assert.ok(
        nclose(footfall.duty, footfall.effector.endsWith("Fore") ? 5 / 16 : 5 / 8, 1e-12),
        `${footfall.effector} duty ${footfall.duty}`,
      );
  });

  test("refuses an override with no contact, no swing or no number on its pair", () => {
    for (const [pair, duration] of [
      ["fore", 0],
      ["hind", 1],
      ["fore", Number.NaN],
    ] as const) {
      const refused = AutoMovieMotionLegged.plan({
        ...props(),
        table: table({ ...walk, rows: [{ ...walk.rows[0]!, stances: { [pair]: duration } }, walk.rows[1]!] }),
      });
      assert.ok(!refused.success);
      assert.deepEqual(
        refused.errors.map(({ axis }) => axis),
        [`table.gaits.walk.rows[0].stances.${pair}`],
      );
    }
  });
});
