import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineEntity,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  type AutoMovieEngineGroundImprint,
} from "@automovie/engine";
import type { IAutoMovieMotionEntityPlan, IAutoMovieMotionGround, IAutoMovieVector3 } from "@automovie/interface";

import { vehicleEntities } from "../test/motions/vehicleEntities";

import type { AutoMovieMotionVehicle } from "../../entity/AutoMovieMotionVehicle";
import { prepareVehicleImprint } from "./prepareVehicleImprint";
import { drive } from "./vehicle-motion/drive";

type Link = vehicleEntities.CarLink;
type Contact = AutoMovieMotionVehicle.IImprintContact<Link>;

const CAR = vehicleEntities.car();

/** Level rigid road. */
const ROAD: IAutoMovieMotionGround = { height: (): number => 0 };

/** The rear wheels. */
const REAR: readonly [Link, Link] = ["rearLeftSpin", "rearRightSpin"];

/** A 5 m straight from 2 s, its rear axle 2 m along the road at the start. */
const DRIVEN = (() => {
  const result = drive({
    ...CAR,
    trajectory: vehicleEntities.plan({
      start: { x: 0, z: 2 + vehicleEntities.WHEELBASE / 2, heading: 0 },
      legs: [{ kind: "straight", length: 5 }],
      cruise: 2,
      acceleration: 2,
      deceleration: 2,
      time: 2,
    }),
  });
  assert.ok(result.success);
  return result.value;
})();

/** A soft road that yields 1 mm per 100 N up to 2 cm. */
const MATERIAL: AutoMovieEngineGroundImprint.IMaterial = {
  compliance: 0.00001,
  depth: 0.02,
  compression: 1,
  repose: 45,
  spacing: 0.25,
};

/** A 0.5 by 1 m section under a wheel for one second from its start. */
function section(start: number, wheel: Link, x: number, load: number): Contact {
  const outline: readonly IAutoMovieVector3[] = [
    { x: x - 0.25, y: 0, z: start - 0.5 },
    { x: x + 0.25, y: 0, z: start - 0.5 },
    { x: x + 0.25, y: 0, z: start + 0.5 },
    { x: x - 0.25, y: 0, z: start + 0.5 },
  ];
  return { wheel, start, end: start + 1, load, outline };
}

/** Two pairs a second apart, the right wheels loaded twice as hard. */
const CONTACTS: readonly Contact[] = [
  section(2, REAR[0], 0.75, 300),
  section(2, REAR[1], -0.75, 600),
  section(3, REAR[0], 0.75, 300),
  section(3, REAR[1], -0.75, 600),
];

const PROPS: AutoMovieMotionVehicle.IImprint<Link> = {
  plan: DRIVEN,
  vehicle: CAR.vehicle,
  ground: ROAD,
  material: MATERIAL,
  contacts: CONTACTS,
};

/** Whether two numbers agree within a tolerance. */
function near(actual: number, expected: number, tolerance: number): boolean {
  return Math.abs(actual - expected) <= tolerance;
}

describe("prepareVehicleImprint", () => {
  test("places the rear wheels over the authored patches as they arrive", () => {
    const placed = AutoMovieEngineEntity.prepare(CAR.entity).links!(REAR);
    for (const t of [2, 3]) {
      const frames = placed(DRIVEN.pose(t));
      for (const [link, x] of [
        [REAR[0], 0.75],
        [REAR[1], -0.75],
      ] as const) {
        const { position } = frames[link]!;
        assert.ok(near(position.x, x, 1e-10) && near(position.y, 0.3, 1e-10) && near(position.z, t, 1e-10));
      }
    }
  });

  test("presses each pair at its start and keeps each load's depth after release", () => {
    const result = prepareVehicleImprint(PROPS);
    assert.ok(result.success);
    const { at, prints, sunk } = result.value;
    assert.deepEqual(
      prints.map(({ time }) => time),
      [2, 2, 3, 3],
    );
    assert.equal(at(1.999).height(0.75, 2), 0);
    assert.equal(at(2.999).height(0.75, 3), 0);
    // 300 N at 1e-5 m/N, compressed by 2 to a 6 mm rut; 600 N to 12 mm.
    assert.ok(near(at(3).height(0.75, 3), -0.006, 1e-12));
    const released: IAutoMovieMotionGround = at(5);
    for (const z of [2, 3]) {
      assert.ok(near(released.height(0.75, z), -0.006, 1e-12));
      assert.ok(near(released.height(-0.75, z), -0.012, 1e-12));
      assert.equal(released.height(0, z), 0);
    }
    // Each bearing interval ends at its section's end.
    assert.ok(near(sunk(0)(2), 0.006, 1e-12));
    assert.equal(sunk(0)(3), 0);
    assert.ok(near(sunk(2)(3), 0.006, 1e-12));
    assert.equal(sunk(2)(4), 0);
  });

  test("keeps a rigid road as it is and records no press", () => {
    const rigid = prepareVehicleImprint({ ...PROPS, material: { ...MATERIAL, compliance: 0 } });
    assert.ok(rigid.success);
    assert.equal(rigid.value.at(5), ROAD);
    assert.equal(rigid.value.prints.length, 0);
  });

  describe("a later car on a released rut", () => {
    const HALF_TRACK: number = vehicleEntities.TRACK / 2;
    /** 6000 N over 5 m² at 10 µm/Pa. */
    const DEPTH: number = 0.012;

    /** An earlier pass at 2 m/s whose left rear tyre presses a 5 m rut, counting its pose reads. */
    function pressed() {
      const earlier = drive({
        ...CAR,
        trajectory: vehicleEntities.plan({
          start: { x: 0, z: 0.75 + vehicleEntities.WHEELBASE / 2, heading: 0 },
          legs: [{ kind: "straight", length: 6 }],
          cruise: 2,
          startSpeed: 2,
          endSpeed: 2,
          time: 2,
        }),
      });
      assert.ok(earlier.success);
      const reads = { pose: 0 };
      const props: AutoMovieMotionVehicle.IImprint<Link> = {
        ...PROPS,
        plan: {
          ...earlier.value,
          pose: (t: number) => {
            ++reads.pose;
            return earlier.value.pose(t);
          },
        },
        contacts: [
          {
            wheel: "rearLeftSpin",
            start: 2,
            end: 4.25,
            load: 6000,
            outline: [
              { x: 0.25, y: 0, z: 0.5 },
              { x: 1.25, y: 0, z: 0.5 },
              { x: 1.25, y: 0, z: 5.5 },
              { x: 0.25, y: 0, z: 5.5 },
            ],
          },
        ],
      };
      const rut = prepareVehicleImprint(props);
      assert.ok(rut.success);
      const rigid = prepareVehicleImprint({ ...props, material: { ...MATERIAL, compliance: 0 } });
      assert.ok(rigid.success);
      return { reads, rut: rut.value, rigid: rigid.value };
    }

    /** A sprung car following at 2 m/s from 10 s on a surface. */
    const SPRUNG = vehicleEntities.car({
      pitch: { frequency: 1.5, damping: 1, gradient: 2 },
      roll: { frequency: 1.5, damping: 1, gradient: 4 },
      heave: { frequency: 1.5, damping: 1 },
    });
    function following(surface: (t: number) => IAutoMovieMotionGround) {
      return {
        entity: { ...SPRUNG.entity, id: "following-car" },
        vehicle: SPRUNG.vehicle,
        trajectory: vehicleEntities.plan({
          start: { x: 0, z: 3, heading: 0 },
          legs: [{ kind: "straight", length: 5 }],
          cruise: 2,
          startSpeed: 2,
          endSpeed: 2,
          time: 10,
        }),
        surface,
      };
    }

    const WHEELS = ["frontLeftSpin", "rearLeftSpin", "frontRightSpin", "rearRightSpin"] as const;
    const PLACE = AutoMovieEngineEntity.prepare(SPRUNG.entity).links!(WHEELS);

    /** Asserts the chassis sits on the mean support and each axle tilts across the rut. */
    function bears(plan: IAutoMovieMotionEntityPlan<Link>, t: number, z: number, sink: number): void {
      const pose = plan.pose(t);
      const { position } = pose.root;
      assert.ok(near(position.x, 0, 1e-10) && near(position.y, -sink / 2, 1e-10) && near(position.z, z, 1e-10), `chassis at ${t}`);
      const span: number = Math.hypot(2 * HALF_TRACK, sink);
      const frames = PLACE(pose);
      WHEELS.forEach((wheel, i: number): void => {
        const frame = frames[wheel]!;
        const axle = AutoMovieEngineQuaternion.rotateVector(frame.rotation, { x: 1, y: 0, z: 0 });
        assert.ok(near(axle.x, (2 * HALF_TRACK) / span, 1e-10) && near(axle.y, -sink / span, 1e-10) && near(axle.z, 0, 1e-10));
        const tread: number = frame.position.y - vehicleEntities.RADIUS * Math.hypot(axle.x, axle.z);
        assert.ok(near(tread, i < 2 ? -sink : 0, AutoMovieEngineFilmTolerance.RIGID), `${wheel} at ${t}`);
      });
    }

    test("keeps the rut's depth after its load is released", () => {
      const { rut } = pressed();
      assert.equal(rut.sunk(0)(4.25), 0);
      assert.ok(near(rut.at(10).height(HALF_TRACK, 3), -DEPTH, 1e-12));
    });

    test("bears the left tyres in the rut and levels after it, reading the earlier drive once", () => {
      const { reads, rut, rigid } = pressed();
      const bearing = drive(following(rut.at));
      const level = drive(following(rigid.at));
      assert.ok(bearing.success && level.success);
      // Out of order, with a replay.
      bears(bearing.value, 10.25, 3.5, DEPTH);
      bears(bearing.value, 12, 7, 0);
      bears(bearing.value, 10, 3, DEPTH);
      bears(bearing.value, 10.25, 3.5, DEPTH);
      bears(level.value, 10.25, 3.5, 0);
      assert.equal(reads.pose, 1);
    });

    test("refuses a following car with no tyre supports", () => {
      const props = following(pressed().rut.at);
      const refused = drive({ ...props, vehicle: { ...props.vehicle, wheels: [] } });
      assert.ok(!refused.success);
      assert.equal(refused.errors[0]!.path, "$input.vehicle.samples");
    });
  });

  test("refuses a non-wheel, a patch under the other wheel, a sunken road and an early start", () => {
    for (const [field, props] of [
      ["wheel", { ...PROPS, contacts: [{ ...CONTACTS[0]!, wheel: "column" }] }],
      ["outline", { ...PROPS, contacts: [{ ...CONTACTS[1]!, wheel: REAR[0] }] }],
      ["ground", { ...PROPS, ground: { height: (): number => -0.01 } }],
      ["start", { ...PROPS, contacts: [{ ...CONTACTS[0]!, start: 1.99 }] }],
    ] as const satisfies readonly (readonly [string, AutoMovieMotionVehicle.IImprint<Link>])[]) {
      const refused = prepareVehicleImprint(props);
      assert.ok(!refused.success);
      assert.deepEqual(refused.errors.map((error) => [error.domain, error.path]), [
        ["constraint", `$input.contacts[0].${field}`],
      ]);
    }
  });

  /**
   * @evidence contracts/development/testing.md#behavioral-verification Supplies an unknown wheel and a negative load in separate valid time windows.
   * @evidence contracts/development/testing.md#independent-expectations Locates both constraints by their original contact row and exposes no imprint reader.
   */
  test("reports independent wheel and load defects across the authored contacts", () => {
    const result = prepareVehicleImprint({
      ...PROPS,
      contacts: [{ ...CONTACTS[0]!, wheel: "column" }, { ...CONTACTS[1]!, load: -1 }],
    });
    assert.ok(!result.success && !("data" in result));
    assert.deepEqual(result.errors.map(({ path }) => path), [
      "$input.contacts[0].wheel",
      "$input.contacts[1].load",
    ]);
  });
});
