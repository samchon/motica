import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex, AutoMovieEngineFilmTolerance, AutoMovieEngineQuaternion, AutoMovieEngineRigidTransform, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieMotionHumanPrepared, IAutoMovieMotionHumanProp, IAutoMovieRigidTransform, IAutoMovieVector3 } from "@automovie/interface";
import type { AutoMovieMotionHumanVehicleCabin } from "../../carrier/AutoMovieMotionHumanVehicleCabin";
import { AutoMovieMotionHumanPosture } from "../../index";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { vehicleRiderFixture } from "../test/motions/fixtures/vehicleRiderFixture";
import { motionActionContext } from "../test/motions/motionActionContext";
import { vehicleCabinDrive as humanVehicleCabinDrive } from "./vehicleCabinDrive";
import { vehicleCabinPilot as humanVehicleCabinPilot } from "./vehicleCabinPilot";

/**
 * Verify a driver or pilot keeps one control while working a separate lever.
 *
 * Scenarios:
 * 1. The driver checks a mirror and shifts, and the pilot scans an instrument
 *    and adjusts throttle. Both have three live supports and retain the
 *    primary grip behind the same 0.75, 1.5 and 2 second cues.
 * 2. Both plans publish a 4-degree change of the named articulation and
 *    the operating hand's contact window and claim. The seated root and primary wrist
 *    advance with the carrier after the controls are taken.
 * 3. A lever command 1 degree beyond the hinge stop and a standing entry refuse.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names both cabin rows, their cue clock and the boundary refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares each public cabin template with an in-memory seat, grips and independently articulated lever, then reads the prepared pose with its declared live frames.
 * @evidence contracts/development/testing.md#independent-expectations Authored phase lengths, a 4-degree hinge request and the fixture's linear translation determine the expected cues, articulation and displayed motion.
 */
describe("carrier vehicle cabin plan", () => {
  test("verify a driver or pilot keeps one control while working a separate lever", async () => {
    const body = await humanFixtureBody("m-average");
    const fixture = vehicleRiderFixture.create(body, true);
    const [seat, left, right] = fixture.props;
    assert.ok(seat && left && right);
    const hinge = hinged(left);
    const base = {
      primaryHand: "right",
      seat: { site: fixture.seat, share: 0 },
      feet: fixture.feet,
      approach: 0.75,
      scan: 0.75,
      stroke: 0.5,
      recover: 0.75,
    } as const;
    const lever = { target: fixture.grips.left, angle: 4 };
    const reading = vehicleRiderFixture.site("carrier", "readout");
    const carrier: IAutoMovieMotionHumanProp = {
      ...seat,
      points: {
        ...seat.points,
        readout: {
          point: {
            x: 0.35,
            y: fixture.posture.root.y + 0.46,
            z: fixture.posture.root.z + 0.70,
          },
          normal: { x: 0, y: 0, z: -1 },
        },
      },
    };
    const options: motionActionContext.IOptions = {
      posture: fixture.posture,
      base: { kind: "seated" },
      supports: [],
      props: [carrier, hinge, right],
      offset: vehicleRiderFixture.OFFSET,
      seed: "vehicle-cabin",
    };
    const driving: AutoMovieMotionHumanVehicleCabin.IDrive = {
      ...base,
      wheel: fixture.grips.right,
      mirror: reading,
      selector: lever,
    };
    const piloting: AutoMovieMotionHumanVehicleCabin.IPilot = {
      ...base,
      yoke: fixture.grips.right,
      instrument: reading,
      throttle: lever,
    };
    for (const row of [
      {
        prepare: () =>
          humanVehicleCabinDrive(
            motionActionContext(body, driving, options),
          ),
        scan: "mirrorCheck",
        command: "shiftGear",
      },
      {
        prepare: () =>
          humanVehicleCabinPilot(
            motionActionContext(body, piloting, options),
          ),
        scan: "instrumentScan",
        command: "adjustThrottle",
      },
    ]) {
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(row.prepare());
      assert.ok(nclose(plan.end, 2.75, 1e-12));
      assert.equal(plan.decisive, row.command);
      for (const [name, seconds] of [[row.scan, 0.75], [row.command, 1.5], ["recover", 2]] as const)
        assert.ok(nclose(plan.events.find((event) => event.name === name)?.time ?? -1, seconds, 1e-12));

      for (const [part, point] of [["seat", "seat"], ["leftFoot", "left"], ["rightFoot", "right"]] as const)
        assert.ok(plan.contacts.some((contact) =>
          contact.part === part && contact.support.kind === "prop" &&
          contact.support.subject === "carrier" && contact.support.point === point &&
          contact.start === 0 && contact.end === 1,
        ));
      const primary = plan.contacts.find(
        (contact) => contact.part === "rightHand",
      );
      assert.ok(
        primary?.support.kind === "prop" && primary.support.subject === "right" && primary.support.carries === false,
      );
      assert.ok(
        nclose(primary.start * plan.end, 0.75, 1e-12) && primary.end === 1,
      );
      assert.equal(plan.holds.length, 0);

      const operating = plan.contacts.find(
        (contact) => contact.part === "leftHand",
      );
      assert.ok(operating?.support.kind === "prop");
      assert.equal(operating.kind, "grip");
      assert.equal(operating.support.subject, "left");
      assert.equal(operating.support.point, "bar");
      assert.equal(operating.support.carries, false);
      assert.ok(nclose(operating.start * plan.end, 1.5, 1e-12));
      assert.ok(nclose(operating.end * plan.end, 2, 1e-12));

      const claim = plan.claims.find(
        (entry) => entry.holder.effector === "leftHand",
      );
      assert.ok(claim);
      assert.equal(claim.entity, "left");
      assert.equal(claim.site, "bar");
      assert.ok(nclose(claim.start, 1.5, 1e-12) && nclose(claim.end, 2, 1e-12));
      const drive = plan.drives[0];
      assert.equal(plan.drives.length, 1);
      assert.ok(drive);
      assert.equal(drive.prop, "left");
      assert.equal(drive.articulation, "hinge");
      assert.ok(nclose(drive.travel.times[0]!, 1.5, 1e-12));
      assert.ok(nclose(drive.travel.times[1]!, 2, 1e-12));
      const final: number = drive.travel.coefficients.reduce(
        (sum: number, term: number, power: number): number => sum + term * 0.5 ** power,
        0,
      );
      assert.ok(nclose(final, 4, 1e-10));

      const read = vehicleRiderFixture.prepareRead(
        motionActionContext(body, {}, options),
        plan,
      );
      const replay = vehicleRiderFixture.prepareRead(
        motionActionContext(body, {}, options),
        requireMotionValue(row.prepare()),
      );
      const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
      const rightHand = body.poseResolution.prepareBones(["rightHand"]);
      function wrist(t: number): IAutoMovieVector3 {
        return rightHand.map(
          display(read(t)),
        )[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
      }
      const early: IAutoMovieVector3 = wrist(1);
      const late: IAutoMovieVector3 = wrist(2.25);
      assert.ok(
        vclose(
          late,
          { ...early, z: early.z + 0.1 },
          AutoMovieEngineFilmTolerance.SLIP,
        ),
      );
      assert.ok(vclose(wrist(1), early, 1e-10));
      assert.ok(vclose(read(2.25).root, replay(2.25).root, 1e-10));
      assert.ok(nclose(read(2.25).root.z - fixture.posture.root.z, 0.18, 1e-8));
    }

    assert.equal(readMotionFinding(
      humanVehicleCabinDrive(motionActionContext(body, {
        ...driving, selector: { ...lever, angle: 21 },
      }, options)),
    )?.axis, "mechanism");
    assert.equal(readMotionFinding(
      humanVehicleCabinPilot(motionActionContext(body, piloting, {
        ...options, base: { kind: "standing" },
      })),
    )?.axis, "base");
  });


  /** Give the rail a single limited hinge and a grip that rides its rotation. */
  function hinged(prop: IAutoMovieMotionHumanProp): IAutoMovieMotionHumanProp {
    const bar: IAutoMovieAffordance = {
      ...prop.affordances![0]!,
      rides: "hinge",
    };
    const pivot: IAutoMovieVector3 = {
      ...bar.frame.translation,
      x: bar.frame.translation.x + 0.12,
    };
    const hinge: IAutoMovieAffordance = {
      id: "hinge",
      kind: "hinge",
      extent: null,
      travel: 20,
      frame: { ...bar.frame, translation: pivot },
    };
    const rotate = AutoMovieEngineQuaternion.prepareAxisAngle({
      x: 0,
      y: 1,
      z: 0,
    });
    return {
      ...prop,
      affordances: [bar, hinge],
      articulate: (state): IAutoMovieMotionHumanProp.IPosed => {
        const rotation = rotate(state.hinge ?? 0);
        const turn = AutoMovieEngineRigidTransform.prepareCompose({
          position: AutoMovieEngineVector3.subtract(
            pivot,
            AutoMovieEngineQuaternion.rotateVector(rotation, pivot),
          ),
          rotation,
        });
        const posed: IAutoMovieRigidTransform = turn({
          position: bar.frame.translation,
          rotation: bar.frame.rotation,
        });
        return {
          affordances: [
            {
              ...bar,
              frame: {
                ...bar.frame,
                translation: posed.position,
                rotation: posed.rotation,
              },
            },
            hinge,
          ],
          shapes: prop.shapes ?? [],
        };
      },
    };
  }
});
