import assert from "node:assert/strict";
import { AutoMovieEngineGeometry } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieFormCheck,
  IAutoMovieFormExpectation,
  IAutoMovieGeometry,
  IAutoMovieMeshPiece,
  IAutoMovieModel,
  IAutoMovieModelPart,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import { describe, test } from "vitest";

import { AutoMovieArchetypeFrame } from "../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeWheelService } from "./AutoMovieArchetypeWheelService";
import { requireArchetypeFixture } from "../internal/seeded-parameters/requireArchetypeFixture";

/** Unit-scale transform roundoff allowance, metres or axis components. */
const EPSILON: number = 1e-12;

function near(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) <= EPSILON, `${actual} differs from ${expected}`);
}

function vector(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  near(actual.x, expected.x);
  near(actual.y, expected.y);
  near(actual.z, expected.z);
}

function verifyForm(model: IAutoMovieModel, expected: IAutoMovieFormExpectation): void {
  const check: IAutoMovieFormCheck = AutoMovieEngineGeometry.checkFormExpectation(model, expected);
  assert.deepEqual(check.findings.filter(({ subject }): boolean => subject === "form"), []);
  assert.deepEqual(check.loose, []);
}

function part(model: IAutoMovieModel, id: string): IAutoMovieModelPart {
  const found: IAutoMovieModelPart | undefined = model.parts.find((entry): boolean => entry.id === id);
  assert.ok(found !== undefined, `${model.id} has no ${id}`);
  return found;
}

describe("AutoMovieArchetypeWheelService", (): void => {
  /**
   * @evidence contracts/development/common.md#meaningful-documentation Checks that wheel and hub are independent and share a matching axle frame.
   * @evidence contracts/development/testing.md#behavioral-verification Uses both stock producers and the public form inspector on the displayed wheel's geometry.
   * @evidence contracts/development/testing.md#independent-expectations The documented wheel diameter, width and axle position determine the expected bounds. A wheel with a filled bore fails the empty point.
   */
  test("seats an independent hollow wheel on a fixed hub and exposes opposing tyre grips", (): void => {
    const hub: ReturnType<typeof AutoMovieArchetypeWheelService.createHub> = AutoMovieArchetypeWheelService.createHub();
    const wheel: ReturnType<typeof AutoMovieArchetypeWheelService.createWheel> = AutoMovieArchetypeWheelService.createWheel({ id: "spare" });
    assert.equal(hub.id, "wheelHub");
    assert.equal(wheel.id, "spare");
    assert.deepEqual(wheel.affordance("mount").frame, hub.affordance("mount").frame);
    vector(hub.affordance("mount").frame.translation, { x: 0, y: 0.32, z: 0 });
    vector(AutoMovieArchetypeFrame.axis(hub.affordance("mount").frame, "y"), { x: 1, y: 0, z: 0 });
    for (const [grip, side] of [["gripLeft", 1], ["gripRight", -1]] as const) {
      const contact: IAutoMovieAffordance = wheel.affordance(grip);
      const frame: IAutoMovieTransform = contact.frame;
      assert.equal(contact.kind, "handle");
      assert.ok(wheel.parts.some(({ id }): boolean => id === contact.materialPart));
      vector(frame.translation, { x: 0.172, y: 0.32, z: side * 0.32 });
      vector(AutoMovieArchetypeFrame.axis(frame, "x"), { x: 0, y: 1, z: 0 });
      vector(AutoMovieArchetypeFrame.axis(frame, "y"), { x: 0, y: 0, z: side });
    }
    // Decimal metre dimensions permit one micrometre of mesh conversion error.
    verifyForm(wheel, {
      size: {
        x: { min: 0.189999, max: 0.190001 },
        y: { min: 0.639999, max: 0.640001 },
        z: { min: 0.639999, max: 0.640001 },
      },
      empty: [{ x: 0.012, y: 0.32, z: 0 }, { x: 0.012, y: 0.386, z: 0.009 }],
      solid: [{ x: 0.012, y: 0.42, z: 0.005 }, { x: 0.012, y: 0.57, z: 0.01 }],
    });
    assert.equal(wheel.shapes().length, 48);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Distinguishes the turning fastener, stationary mounting site and recessed wrench geometry.
   * @evidence contracts/development/testing.md#behavioral-verification Turns the stock part through the public articulation path and checks the wrench's actual form.
   * @evidence contracts/development/testing.md#independent-expectations A signed quarter turn around model X takes the drive frame's up axis to ±Z, while its axial origin remains fixed. An internally filled socket cannot pass the empty point.
   */
  test("turns the hex separately and preserves a matching wrench recess", (): void => {
    const fastener: ReturnType<typeof AutoMovieArchetypeWheelService.createFastener> = AutoMovieArchetypeWheelService.createFastener();
    const wrench: ReturnType<typeof AutoMovieArchetypeWheelService.createWrench> = AutoMovieArchetypeWheelService.createWrench();
    const drive: IAutoMovieAffordance = fastener.affordance("drive");
    const socket: IAutoMovieAffordance = wrench.affordance("drive");
    assert.equal(drive.kind, "socket");
    assert.equal(socket.kind, "socket");
    assert.equal(wrench.affordance("grip").kind, "handle");
    assert.deepEqual(drive.frame.rotation, socket.frame.rotation);
    near(socket.radius! - drive.radius!, 0.001);
    for (const direction of [-1, 1]) {
      const posed: typeof fastener = requireArchetypeFixture(fastener.articulate({ turn: direction * 90 }));
      assert.equal(requireArchetypeFixture(posed.travel("turn")), direction * 90);
      assert.deepEqual(posed.affordance("mount"), fastener.affordance("mount"));
      vector(posed.affordance("drive").frame.translation, drive.frame.translation);
      vector(AutoMovieArchetypeFrame.axis(posed.affordance("drive").frame, "x"), { x: 0, y: 0, z: direction });
      assert.notDeepEqual(part(posed, "head").transform!.rotation, part(fastener, "head").transform!.rotation);
    }
    verifyForm(wrench, {
      empty: [{ x: -0.012, y: 0, z: 0 }],
      solid: [{ x: 0.004, y: 0.008, z: 0.003 }],
    });
    for (const model of [AutoMovieArchetypeWheelService.createWheel(), fastener, wrench])
      for (const member of model.parts) {
        const geometry: IAutoMovieGeometry = member.geometry;
        if (geometry.type !== "mesh") continue;
        const pieces: IAutoMovieMeshPiece[] = AutoMovieEngineGeometry.measureMeshPieces(geometry.mesh);
        assert.equal(pieces.length, 1, member.id);
        assert.equal(pieces[0]?.boundaryLoops, 0, member.id);
        assert.equal(pieces[0]?.manifold, true, member.id);
        assert.equal(pieces[0]?.consistentlyWound, true, member.id);
      }
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Covers phase, reverse seeking and the rack's physical lift from the same crank.
   * @evidence contracts/development/testing.md#behavioral-verification Compares both the public posed model and the prepared affordance reader across crank states.
   * @evidence contracts/development/testing.md#independent-expectations A quarter revolution advances one quarter of the stated 80 mm rise. A fixed base and a moving rack distinguish actual geometry from a moved contact alone.
   */
  test("raises the saddle by the crank angle and keeps the base fixed", (): void => {
    const jack: ReturnType<typeof AutoMovieArchetypeWheelService.createJack> = AutoMovieArchetypeWheelService.createJack();
    const hub: ReturnType<typeof AutoMovieArchetypeWheelService.createHub> = AutoMovieArchetypeWheelService.createHub();
    const read: ReturnType<typeof jack.prepareArticulateSite> = jack.prepareArticulateSite();
    assert.ok(read !== undefined);
    near(hub.affordance("liftPoint").frame.translation.y, jack.affordance("saddle").frame.translation.y);
    vector(AutoMovieArchetypeFrame.axis(hub.affordance("liftPoint").frame, "y"), { x: 0, y: -1, z: 0 });
    for (const [angle, rise, x, y] of [
      [90, 0.02, 0, 0.266], [360, 0.08, 0.112, 0.154], [270, 0.06, 0, 0.042], [0, 0, 0.112, 0.154],
    ] as const) {
      const posed: typeof jack = requireArchetypeFixture(jack.articulate({ turn: angle }));
      near(requireArchetypeFixture(posed.travel("lift")), rise);
      assert.deepEqual(part(posed, "base"), part(jack, "base"));
      near(part(posed, "rack").transform!.translation.y - part(jack, "rack").transform!.translation.y, rise);
      vector(posed.affordance("saddle").frame.translation, { x: 0, y: 0.22 + rise, z: 0 });
      vector(posed.affordance("handle").frame.translation, { x, y, z: 0.1045 });
      assert.deepEqual(read("handle", { turn: angle }), posed.affordance("handle"));
    }
  });
});
