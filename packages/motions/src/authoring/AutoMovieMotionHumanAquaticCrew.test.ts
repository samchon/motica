import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, qclose, vclose } from "@automovie/config";
import type {
  IAutoMovieAffordance,
  IAutoMovieArticulatedRig,
  IAutoMovieEntity,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionHumanAquaticCrew,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionPose,
  IAutoMovieMotionSlot,
  IAutoMovieRigidTransform,
  IAutoMovieSite,
  IAutoMovieTransform,
  IAutoMovieVehicle,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAquaticCrew,
  AutoMovieMotionVehicle,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { vehicleEntities } from "../internal/test/motions/vehicleEntities";

/**
 * Binds two named stations to the same placed distance-driven scull stroke.
 *
 * Scenarios:
 *
 * 1. At 1 m/s and 2 m per stroke, the second catch is at 13 film seconds and
 *    extraction is at 14.47 after placement. The following catch is at 16.
 * 2. The named seats, sole balls, and grips remain assigned to their rowers.
 *    The blades are covered halfway through drive and clear halfway through
 *    recovery. Reverse and repeated reads match, with one hull pose per read.
 * 3. An absent handle and a far stretcher refuse with their own site ids.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the placed stroke, four phases, shared clock, and missing and unreachable sites.
 * @evidence contracts/development/testing.md#behavioral-verification Drives the hull publicly, reads the public crew command, and observes hull calls, both stations' frames and refusals.
 * @evidence contracts/development/testing.md#independent-expectations Uses 2 m strokes at 1 m/s, 49 percent drive at 30 strokes per minute, and rigid positions from the fixture's known frames.
 */
describe("aquatic crew", () => {
  /** Compare every geometric contact and status on a replay. */
  function checkReplay(
    actual: IAutoMovieMotionHumanAquaticCrew.IStationFrame,
    expected: IAutoMovieMotionHumanAquaticCrew.IStationFrame,
  ): void {
    function same(
      at: IAutoMovieRigidTransform,
      want: IAutoMovieRigidTransform,
    ): boolean {
      return (
        vclose(at.position, want.position) && qclose(at.rotation, want.rotation)
      );
    }
    for (const site of [
      "seat",
      "leftFoot",
      "rightFoot",
      "leftGrip",
      "rightGrip",
    ] as const)
      assert.ok(same(actual[site], expected[site]), `replayed ${site}`);
    for (const site of ["leftBlade", "rightBlade"] as const)
      assert.ok(same(actual[site].frame, expected[site].frame) &&
          actual[site].inWater === expected[site].inWater, `replayed ${site}`);
    assert.ok(vclose(actual.seatPoint, expected.seatPoint), "replayed seat point");
  }

  /** A level shell with four oar pivots and optional seat slides. */
  function scull(body: IAutoMovieMotionHumanBody, slideTravel?: number): IScullFixture {
    const bones: IAutoMovieArticulatedRig.IBone<string>[] = [
      {
        bone: "hull",
        parent: null,
        rest: transform(0, 0, 0),
        joint: { type: "fixed" },
      },
    ];
    const sites: IAutoMovieSite[] = [];
    const slots: IAutoMovieMotionSlot.ISlot[] = [];
    const sweep: string[] = [];
    const lift: string[] = [];
    const slides: string[] = [];
    const touch: number = 10;
    const angle: number = (touch * Math.PI) / 180;
    function site(
      id: string,
      link: string,
      kind: IAutoMovieAffordance["kind"],
      frame: IAutoMovieTransform,
      depth?: number,
    ): string {
      sites.push({
        id,
        link,
        affordance: {
          id,
          kind,
          frame,
          extent: null,
          ...(depth === undefined ? {} : { depth }),
        },
      });
      if (kind === "seat" || kind === "handle")
        slots.push({
          site: id,
          roles: [kind === "seat" ? "seat" : "grip"],
          capacity: 1,
          load: Infinity,
        });
      return id;
    }
    function station(
      role: string,
      center: number,
      performer: string,
    ): IAutoMovieMotionHumanAquaticCrew.IStation {
      const seat: IAutoMovieTransform = transform(0, 0.15, center - 0.1);
      seat.rotation = { x: 0, y: 1, z: 0, w: 0 };
      const seatLink: string = slideTravel === undefined ? "hull" : `${role}Slide`;
      if (slideTravel !== undefined) {
        slides.push(seatLink);
        bones.push({
          bone: seatLink,
          parent: "hull",
          rest: transform(0, 0, 0),
          joint: {
            type: "prismatic",
            axis: { x: 0, y: 0, z: 1 },
            limit: { type: "range", min: 0, max: slideTravel },
          },
        });
      }
      function side(
        label: string,
        sign: number,
      ): { foot: string; grip: string; blade: string } {
        const name: string = `${role}${label}`;
        const lock: string = `${name}Lock`;
        const hinge: string = `${name}Lift`;
        sweep.push(lock);
        lift.push(hinge);
        bones.push(
          {
            bone: lock,
            parent: "hull",
            rest: transform(sign * 0.26, 0.52, center - 0.12),
            joint: {
              type: "revolute",
              axis: { x: 0, y: 1, z: 0 },
              limit: { type: "range", min: -30, max: 30 },
            },
          },
          {
            bone: hinge,
            parent: lock,
            rest: transform(0, 0, 0),
            joint: {
              type: "revolute",
              axis: { x: 0, y: 0, z: sign },
              limit: { type: "range", min: -5, max: 20 },
            },
          },
        );
        return {
          foot: site(
            `${name}Foot`,
            "hull",
            "surface",
            transform(sign * 0.1, -0.07, center - 0.52),
          ),
          grip: site(
            `${name}Handle`,
            hinge,
            "handle",
            transform(-sign * 0.1, 0, 0),
          ),
          blade: site(
            `${name}Blade`,
            hinge,
            "surface",
            transform(sign, -(0.52 + Math.sin(angle)) / Math.cos(angle), 0),
          ),
        };
      }
      const left = side("Left", -1);
      const right = side("Right", 1);
      return {
        body,
        performer,
        seat: site(`${role}Seat`, seatLink, "seat", seat, 0.2),
        leftFoot: left.foot,
        rightFoot: right.foot,
        leftGrip: left.grip,
        rightGrip: right.grip,
        leftBlade: left.blade,
        rightBlade: right.blade,
      };
    }
    const crew: IAutoMovieMotionHumanAquaticCrew.IProps["crew"] = {
      bow: station("bow", 1, "Anna"),
      stroke: station("stroke", -1, "Ben"),
    };
    site("distantFoot", "hull", "surface", transform(0, 0, -8));
    const entity: IAutoMovieEntity = {
      id: "shell",
      profile: null,
      rig: { id: "shell", bones },
      bodies: [],
      sites,
      slots,
      effectors: [],
    };
    const oars: IAutoMovieVehicle.IOars = {
      sweep,
      lift,
      stroke: 2,
      catch: 20,
      finish: 20,
      touch,
      clear: 15,
      slip: { catch: 5, finish: 5 },
      rhythm: { slope: 0.008, intercept: 0.25, minimum: 26, maximum: 36 },
      ...(slideTravel === undefined
        ? {}
        : { slide: { links: slides, driveEnd: 0.7, recoveryStart: 0.25 } }),
    };
    const result = AutoMovieMotionVehicle.drive({
      entity,
      vehicle: {
        type: "hull",
        samples: [
          { x: -0.1, y: 0, z: 0 },
          { x: 0.1, y: 0, z: 0 },
          { x: 0, y: 0, z: 1 },
        ],
        oars,
      },
      trajectory: vehicleEntities.plan({
        start: { x: 3, z: 10, heading: 0 },
        legs: [{ kind: "straight", length: 6 }],
        time: 2,
        cruise: 1,
        startSpeed: 1,
        endSpeed: 1,
      }),
    });
    if (!result.success)
      throw new Error(result.errors.map(({ reason }): string => reason).join("\n"));
    assert.ok(result.value);
    return { hull: result.value, crew };
  }

  /** An unturned rigid frame. */
  function transform(x: number, y: number, z: number): IAutoMovieTransform {
    return {
      translation: { x, y, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
  }

  test("Binds two named stations to the same placed distance-driven scull stroke", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const { hull, crew } = scull(body);
    let reads: number = 0;
    const props: IAutoMovieMotionHumanAquaticCrew.IProps = {
      hull: {
        ...hull,
        pose: (seconds: number): IAutoMovieMotionPose => {
          ++reads;
          return hull.pose(seconds);
        },
      },
      crew,
      stroke: 1,
      waterline: 0,
      placement: { offset: 7, scale: 1.5 },
    };
    const result = AutoMovieMotionHumanAquaticCrew.prepareScull(props);
    assert.ok(result.success);
    const prepared = result.value;
    assert.deepEqual(reads, 2, "key pose reads");
    assert.ok(nclose(prepared.catch, 13, 1e-9) &&
        nclose(prepared.extraction, 14.47, 1e-9) &&
        nclose(prepared.nextCatch, 16, 1e-9), "placed stroke landmarks");
    assert.deepEqual(prepared.hull, "shell", "hull identity");
    assert.deepEqual(prepared.crew, {
      bow: {
        performer: "Anna",
        seat: "bowSeat",
        leftFoot: "bowLeftFoot",
        rightFoot: "bowRightFoot",
        leftGrip: "bowLeftHandle",
        rightGrip: "bowRightHandle",
        leftBlade: "bowLeftBlade",
        rightBlade: "bowRightBlade",
      },
      stroke: {
        performer: "Ben",
        seat: "strokeSeat",
        leftFoot: "strokeLeftFoot",
        rightFoot: "strokeRightFoot",
        leftGrip: "strokeLeftHandle",
        rightGrip: "strokeRightHandle",
        leftBlade: "strokeLeftBlade",
        rightBlade: "strokeRightBlade",
      },
    }, "seat, foot and grip identities");

    const times: readonly number[] = [13, 13.735, 14.47, 15.235, 16];
    const recorded: IAutoMovieMotionHumanAquaticCrew.IStations<IAutoMovieMotionHumanAquaticCrew.IStationFrame>[] =
      times.map((time: number): IAutoMovieMotionHumanAquaticCrew.IStations<IAutoMovieMotionHumanAquaticCrew.IStationFrame> => stations(prepared.at(time)));
    for (const [role, center] of [
      ["bow", 1],
      ["stroke", -1],
    ] as const) {
      const middle: IAutoMovieMotionHumanAquaticCrew.IStationFrame =
        recorded[1]![role];
      const clear: IAutoMovieMotionHumanAquaticCrew.IStationFrame =
        recorded[3]![role];
      const origin: number = 12.49 + center;
      assert.ok(vclose(middle.seatPoint, { x: 3, y: 0.15, z: origin }) &&
          vclose(middle.leftFoot.position, {
            x: 2.9,
            y: -0.07,
            z: origin - 0.52,
          }) &&
          vclose(middle.rightFoot.position, {
            x: 3.1,
            y: -0.07,
            z: origin - 0.52,
          }) &&
          vclose(middle.leftGrip.position, {
            x: 2.84,
            y: 0.52,
            z: origin - 0.12,
          }) &&
          vclose(middle.rightGrip.position, {
            x: 3.16,
            y: 0.52,
            z: origin - 0.12,
          }), `${role} seat, feet and grips in world metres`);
      assert.ok(middle.leftBlade.inWater &&
          middle.rightBlade.inWater &&
          !clear.leftBlade.inWater &&
          !clear.rightBlade.inWater &&
          nclose(recorded[0]![role].leftBlade.frame.position.y, 0, 1e-9) &&
          nclose(recorded[2]![role].rightBlade.frame.position.y, 0, 1e-9), `${role} contact with water`);
    }
    for (const i of [4, 3, 2, 1, 0, 2]) {
      const actual: IAutoMovieMotionHumanAquaticCrew.IStations<IAutoMovieMotionHumanAquaticCrew.IStationFrame> = stations(prepared.at(times[i]!));
      for (const role of ["bow", "stroke"] as const)
        checkReplay(actual[role], recorded[i]![role]);
    }
    assert.deepEqual(reads, 13, "two key reads and one pose per query");
    const again: IAutoMovieMotionHumanAquaticCrew.IStations<IAutoMovieMotionHumanAquaticCrew.IStationFrame> = stations(prepared.at(times[1]!));
    again.bow.seat.position.x = -20;
    checkReplay(stations(prepared.at(times[1]!)).bow, recorded[1]!.bow);

    const missing = AutoMovieMotionHumanAquaticCrew.prepareScull({
      ...props,
      crew: {
        bow: { ...crew.bow, leftGrip: "absentHandle" },
        stroke: { ...crew.stroke, rightGrip: "absentStrokeHandle" },
      },
    });
    assert.ok(!missing.success);
    assert.equal(missing.value, null);
    assert.deepEqual(missing.errors.map((error) => error.kind), ["affordance", "affordance"]);
    assert.deepEqual(missing.errors.map((error) => error.path), ["hull.site", "hull.site"]);
    assert.deepEqual(missing.errors.map((error) => error.value), ["shell.absentHandle", "shell.absentStrokeHandle"]);

    const distant = AutoMovieMotionHumanAquaticCrew.prepareScull({
      ...props,
      crew: { ...crew, stroke: { ...crew.stroke, leftFoot: "distantFoot" } },
    });
    assert.ok(!distant.success);
    assert.equal(distant.value, null);
    assert.ok(distant.errors.every((error) =>
      error.domain === "motion" && error.kind === "reach" &&
      error.path === "hull.site" && error.value === "distantFoot" &&
      error.performer === "Ben" && error.location?.point !== undefined,
    ));

    const unplaced = AutoMovieMotionHumanAquaticCrew.prepareScull({
      ...props,
      placement: { offset: 7, scale: 0 },
    });
    assert.ok(!unplaced.success);
    assert.equal(unplaced.value, null);
    assert.ok(unplaced.errors.some((error) =>
      error.domain === "constraint" && error.path.includes("scale"),
    ));
  });

  /**
   * Sample the sliding seats in the same placed cycle as the fixed footplates.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Compares both named stations at their catch, extraction and next catch.
   * @evidence contracts/development/testing.md#behavioral-verification A public hull drive supplies actual articulated travel to the crew preparation.
   * @evidence contracts/development/testing.md#independent-expectations Subtract each station's fixed footplate to cancel hull translation. At extraction the difference grows by the fixture's 40 mm rail length and at the next catch it returns to the starting difference.
   */
  test("carries both seat slides through the shared catch and extraction", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const travel: number = 0.04;
    const { hull, crew } = scull(body, travel);
    const interrupted: ReturnType<typeof AutoMovieMotionHumanAquaticCrew.prepareScull> =
      AutoMovieMotionHumanAquaticCrew.prepareScull({
        hull: {
          ...hull,
          pose(seconds: number): IAutoMovieMotionPose {
            const state: IAutoMovieMotionPose = hull.pose(seconds);
            return seconds === 4.5
              ? { ...state, travels: { ...state.travels, bowSlide: 2 * travel } }
              : state;
          },
        },
        crew,
        stroke: 1,
        waterline: 0,
        placement: { offset: 7, scale: 1.5 },
      });
    assert.ok(interrupted.success);
    const refused: ReturnType<typeof interrupted.value.at> = interrupted.value.at(13.75);
    assert.ok(!refused.success && refused.value === null);
    assert.equal(refused.errors[0]?.domain, "constraint");
    assert.equal(refused.errors[0]?.location?.subject, "shell");
    assert.equal(refused.errors[0]?.location?.filmTime, 13.75);
    assert.ok(interrupted.value.at(13).success && interrupted.value.at(14.47).success);
    const result = AutoMovieMotionHumanAquaticCrew.prepareScull({
      hull,
      crew,
      stroke: 1,
      waterline: 0,
      placement: { offset: 7, scale: 1.5 },
    });
    assert.ok(result.success);
    const prepared = result.value;
    const caught: IAutoMovieMotionHumanAquaticCrew.IStations<IAutoMovieMotionHumanAquaticCrew.IStationFrame> = stations(prepared.at(prepared.catch));
    const extracted: IAutoMovieMotionHumanAquaticCrew.IStations<IAutoMovieMotionHumanAquaticCrew.IStationFrame> = stations(prepared.at(prepared.extraction));
    const recovered: IAutoMovieMotionHumanAquaticCrew.IStations<IAutoMovieMotionHumanAquaticCrew.IStationFrame> = stations(prepared.at(prepared.nextCatch));
    for (const role of ["bow", "stroke"] as const) {
      const origin: number = caught[role].seatPoint.z - caught[role].leftFoot.position.z;
      assert.ok(nclose(
        extracted[role].seatPoint.z - extracted[role].leftFoot.position.z,
        origin + travel,
        1e-9,
      ), `${role} seat reaches the rail limit at extraction`);
      assert.ok(nclose(
        recovered[role].seatPoint.z - recovered[role].leftFoot.position.z,
        origin,
        1e-9,
      ), `${role} seat returns at the next catch`);
    }
  });
});

/** The rig and crew stations of the rowing fixture. */
interface IScullFixture {
  hull: IAutoMovieMotionEntityPlan;
  crew: IAutoMovieMotionHumanAquaticCrew.IStations<IAutoMovieMotionHumanAquaticCrew.IStation>;
}

function stations(
  sample: ReturnType<IAutoMovieMotionHumanAquaticCrew.IPrepared["at"]>,
): IAutoMovieMotionHumanAquaticCrew.IStations<IAutoMovieMotionHumanAquaticCrew.IStationFrame> {
  assert.ok(sample.success);
  return sample.value;
}
