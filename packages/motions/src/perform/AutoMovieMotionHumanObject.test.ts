import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeCar } from "@automovie/archetypes";
import { nclose, qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineSoftBody,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBallPlay,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanObject,
  IAutoMovieMotionHumanObjectFloorPlacement,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPlaying,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSeated,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieSoftBodyBoundarySample,
  IAutoMovieSoftBodyDomain,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
} from "../index";
import { captureRefusal } from "../internal/test/motions/captureRefusal";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { testAffordance } from "../internal/test/motions/testAffordance";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { isHumanMotionAbort, type HumanMotionAbort } from "../internal/human-refusal-diagnostics/humanMotionAbort";

describe("perform human object", () => {
  /**
   * How far a placed point or turn may stand from its closed form: a quarter turn
   * of decimetre offsets, far above its rounding.
   */
  const PLACE: number = 1e-12;

  /** A point. */
  function P(x: number, y: number, z: number): IAutoMovieVector3 {
    return { x, y, z };
  }

  /** No turn. */
  const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

  /** A quarter turn about `+Z`, taking `+Y` to `-X`. */
  const ROLL: IAutoMovieQuaternion = {
    x: 0,
    y: 0,
    z: Math.SQRT1_2,
    w: Math.SQRT1_2,
  };

  /** A vector turned. */
  function turn(
    q: IAutoMovieQuaternion,
    v: IAutoMovieVector3,
  ): IAutoMovieVector3 {
    const tx: number = 2 * (q.y * v.z - q.z * v.y);
    const ty: number = 2 * (q.z * v.x - q.x * v.z);
    const tz: number = 2 * (q.x * v.y - q.y * v.x);
    return {
      x: v.x + q.w * tx + (q.y * tz - q.z * ty),
      y: v.y + q.w * ty + (q.z * tx - q.x * tz),
      z: v.z + q.w * tz + (q.x * ty - q.y * tx),
    };
  }

  /** Whether two points agree within the placement bound. */
  function near(a: IAutoMovieVector3, b: IAutoMovieVector3): boolean {
    return (
      Math.abs(a.x - b.x) <= PLACE &&
      Math.abs(a.y - b.y) <= PLACE &&
      Math.abs(a.z - b.z) <= PLACE
    );
  }

  /** Whether a task refuses the seat offering the given ones. */
  function refused(result: ReturnType<typeof AutoMovieMotionHumanObject.prepareSeat>, seats: string[]): boolean {
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    return (
      error.axis === "seat" &&
      error.feasible?.kind === "alternatives" &&
      error.feasible.values.join() === seats.join()
    );
  }

  /**
   * `AutoMovieMotionHumanObject` places an object in a performance: `frame` reads
   * a placement, `prop` makes the prop whose named points are its affordances,
   * and `seat` places a seat in the world with its heading, declared fields and
   * footrests.
   *
   * Scenarios:
   *
   * 1. A rigid placement is its own frame; `{ at, yaw: 90 }` turns `+Z` to `+X`
   *    about `+Y`. Tagged forms keep the same positions and rotations.
   * 2. Each affordance is a named point at its translation, its normal the
   *    affordance's turned `+Y`: under a quarter roll about `+Z`, `-X`. A fixed
   *    placement stays fixed, a moving one is read through `frame`, and a contact
   *    reader places known points only.
   * 3. A seat at (0, 0.45, 0.2) of an object at (1, 0, 2) turned 90 degrees sits at
   *    (1.2, 0.45, 2) facing yaw 90, level, with its depth and back, and names
   *    its carrier and point when the object moves.
   * 4. Footrests are the treads the seat names, a carrier's keeping each one's id; a
   *    seat that names none rests on none, though pedals lie below it.
   * 5. A tilted seat states its pitch.
   * 6. Refused: a seat the object does not have, an unnamed one among two, and any
   *    seat of an object with none.
   * 7. A seat's declared footrest is the named affordance of any kind, a floor
   *    surface above the seat included, and a side it names nothing for rests on
   *    none. A declared hand hold is the named affordance's world frame, its `+Y`
   *    the outward normal and `+X` the handle's axis, with the width it states; a
   *    carrier keeps each one's id. A footrest or hand hold naming an id the
   *    object lacks is refused, listing the object's ids.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The object fixture covers rigid and yaw placement, props and named points, seated material frame, declared footrests and hand holds, and missing seat and affordance referrals.
   * @evidence contracts/development/testing.md#behavioral-verification Calls object frame, prop and seat admission with typed authored models containing affordances. It observes named world points, moving readers, footrest IDs and geometric placement, then checks three concrete seat refusals.
   * @evidence contracts/development/testing.md#independent-expectations Yaw 90 sends local +Z to +X, so a seat at (0, 0.45, 0.2) relative to (1, 0, 2) lands at (1.2, 0.45, 2). The named treads stand at X ±0.15 m. Yaw 90 sends a declared floor point (0.2, 0.5, 0.6) to (1.6, 0.5, 1.8) and the rim (-0.2, 0.7, 0.5) to (1.5, 0.7, 2.2); the rim's quarter roll sends +Y to -X and +X to +Y, which the yaw turns to +Z and +Y.
   */
  test("`AutoMovieMotionHumanObject` places an object in a performance: `frame` reads a placement, `prop` makes the prop whose named points are its affordances, and `seat` places a seat in the world with its heading, declared fields and footrests", () => {
    const frame = AutoMovieMotionHumanObject.prepareFrame();
    // 1. Frames.
    const rigid: IAutoMovieRigidTransform = {
      position: P(1, 2, 3),
      rotation: ROLL,
    };
    const turned: IAutoMovieRigidTransform = frame({
      at: P(1, 0, 2),
      yaw: 90,
    });
    const taggedRigid: IAutoMovieRigidTransform = frame({
      type: "rigid",
      ...rigid,
    });
    const taggedFloor: IAutoMovieRigidTransform = frame({
      type: "floor",
      at: P(1, 0, 2),
      yaw: 90,
    });
    assert.ok(frame(rigid).position === rigid.position &&
        frame(rigid).rotation === ROLL &&
        taggedRigid.position === rigid.position &&
        taggedRigid.rotation === ROLL &&
        near(turned.position, P(1, 0, 2)) &&
        near(taggedFloor.position, turned.position) &&
        near(turn(turned.rotation, P(0, 0, 1)), P(1, 0, 0)) &&
        near(turn(taggedFloor.rotation, P(0, 0, 1)), P(1, 0, 0)), "tagged and retained placements produce the same rigid frames");

    // 2. Props.
    const model: IAutoMovieMotionHumanObject.IModel = {
      affordances: [testAffordance("pull", "handle", P(0.1, 0.9, 0), ROLL)],
    };
    const prop: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "door",
      model,
      {
        type: "rigid",
        ...rigid,
        fixed: true,
      },
    );
    const moving: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "cart",
      model,
      rigid,
      (seconds: number): IAutoMovieMotionHumanObjectFloorPlacement => ({
        type: "floor",
        at: P(seconds, 0, 0),
        yaw: 90,
      }),
      (_id: string) => (seconds: number) => ({
        translation: P(seconds, 1, 0),
        rotation: ROLL,
        scale: P(1, 1, 1),
      }),
    );
    assert.ok(near(prop.points.pull!.point, P(0.1, 0.9, 0)) &&
        near(prop.points.pull!.normal, P(-1, 0, 0)) &&
        prop.fixed === true &&
        moving.fixed === undefined &&
        prop.motion === undefined &&
        near(moving.motion!(2).position, P(2, 0, 0)) &&
        near(turn(moving.motion!(2).rotation, P(0, 0, 1)), P(1, 0, 0)) &&
        moving.point!("lever")(1, {}) === undefined &&
        near(moving.point!("pull")(3, {})!.point, P(3, 1, 0)) &&
        near(moving.point!("pull")(3, {})!.normal, P(-1, 0, 0)), "affordances are named points");

    // 3. A seat.
    const chair: IAutoMovieMotionHumanObject.IModel = {
      affordances: [
        testAffordance("seat", "seat", P(0, 0.45, 0.2), IDENTITY, {
          depth: 0.4,
          back: 0.1,
        }),
      ],
    };
    const seat: IAutoMovieMotionHumanSeated.ISeat =
      requireMotionValue(AutoMovieMotionHumanObject.prepareSeat(
        chair,
        undefined,
        "chair",
      ))({ at: P(1, 0, 2), yaw: 90 });
    assert.ok(near(seat.at, P(1.2, 0.45, 2)) &&
        Math.abs(seat.yaw - 90) <= PLACE &&
        seat.pitch === undefined &&
        seat.roll === undefined &&
        seat.depth === 0.4 &&
        seat.back === 0.1 &&
        seat.carrier === "chair" &&
        seat.point === "seat" &&
        seat.footrests === undefined &&
        requireMotionValue(AutoMovieMotionHumanObject.prepareSeat(chair))({ at: P(0, 0, 0), yaw: 0 })
          .carrier === undefined, "a seat in the world");

    // 4. Footrests.
    const origin = { at: P(0, 0, 0), yaw: 0 };
    const pedals = [
      testAffordance("left", "pedal", P(0.15, 0.1, 0.3)),
      testAffordance("right", "pedal", P(-0.15, 0.1, 0.3)),
    ];
    const bike: IAutoMovieMotionHumanObject.IModel = {
      affordances: [
        testAffordance("seat", "seat", P(0, 0.45, 0.2), IDENTITY, {
          footrests: { left: "left", right: "right" },
        }),
        ...pedals,
      ],
    };
    const unstated: IAutoMovieMotionHumanObject.IModel = {
      affordances: [testAffordance("seat", "seat", P(0, 0.45, 0.2)), ...pedals],
    };
    const carriedBike: IAutoMovieMotionHumanSeated.ISeat =
      requireMotionValue(AutoMovieMotionHumanObject.prepareSeat(bike, undefined, "bike"))(origin);
    assert.ok(near(carriedBike.footrests!.left!, P(0.15, 0.1, 0.3)) &&
        near(carriedBike.footrests!.right!, P(-0.15, 0.1, 0.3)) &&
        carriedBike.footrestPoints?.left === "left" &&
        carriedBike.footrestPoints.right === "right" &&
        requireMotionValue(AutoMovieMotionHumanObject.prepareSeat(bike))(origin).footrestPoints ===
          undefined, "a seat's footrests are the treads it names");
    assert.ok(requireMotionValue(AutoMovieMotionHumanObject.prepareSeat(unstated))(origin).footrests ===
        undefined, "a seat that names no footrests rests on none, though pedals lie below it");

    // 5. A tilted seat.
    const tilt: IAutoMovieQuaternion = {
      x: Math.sin(Math.PI / 36),
      y: 0,
      z: 0,
      w: Math.cos(Math.PI / 36),
    };
    assert.ok(requireMotionValue(AutoMovieMotionHumanObject.prepareSeat({
        affordances: [testAffordance("seat", "seat", P(0, 0.45, 0), tilt)],
      }))(origin).pitch !== undefined, "a tilted seat states its pitch");

    // 7. Declared rests and holds.
    const cabin: IAutoMovieMotionHumanObject.IModel = {
      affordances: [
        testAffordance("seat", "seat", P(0, 0.45, 0.2), IDENTITY, {
          footrests: { left: "floor" },
          handholds: { right: "rim" },
        }),
        testAffordance("floor", "surface", P(0.2, 0.5, 0.6)),
        testAffordance("tread", "pedal", P(-0.15, 0.1, 0.3)),
        testAffordance("rim", "handle", P(-0.2, 0.7, 0.5), ROLL, {
          aperture: 0.03,
        }),
      ],
    };
    const placedCabin = { at: P(1, 0, 2), yaw: 90 };
    const declared: IAutoMovieMotionHumanSeated.ISeat =
      requireMotionValue(AutoMovieMotionHumanObject.prepareSeat(
        cabin,
        undefined,
        "car",
      ))(placedCabin);
    const rim: IAutoMovieMotionHumanSeated.IHandhold | undefined =
      declared.handholds?.right;
    assert.ok(near(declared.footrests!.left!, P(1.6, 0.5, 1.8)) &&
        declared.footrests!.right === undefined &&
        declared.footrestPoints?.left === "floor" &&
        declared.footrestPoints.right === undefined, "a seat's declared footrests are of any kind, and a side it names nothing for rests on none");
    const ids: string[] = cabin.affordances!.map(
      (affordance): string => affordance.id,
    );
    function misnamed(
      field: "footrests" | "handholds",
    ): IAutoMovieMotionHumanObject.IModel {
      return {
        affordances: cabin.affordances!.map((affordance) =>
          affordance.id === "seat"
            ? { ...affordance, [field]: { left: "missing" } }
            : affordance,
        ),
      };
    }
    assert.ok((["footrests", "handholds"] as const).every((field): boolean => {
        const error: ReturnType<typeof readMotionFinding> =
          readMotionFinding(AutoMovieMotionHumanObject.prepareSeat(misnamed(field)));
        return (
          error.axis === field &&
          error.value === "missing" &&
          error.feasible?.kind === "alternatives" &&
          error.feasible.values.join() === ids.join()
        );
      }), "a seat that names an id the object lacks is refused, listing its ids");
    assert.ok(rim !== undefined &&
        near(rim.position, P(1.5, 0.7, 2.2)) &&
        near(turn(rim.rotation, P(0, 1, 0)), P(0, 0, 1)) &&
        near(turn(rim.rotation, P(1, 0, 0)), P(0, 1, 0)) &&
        rim.aperture === 0.03 &&
        declared.handholds?.left === undefined &&
        declared.handholdPoints?.right === "rim" &&
        requireMotionValue(AutoMovieMotionHumanObject.prepareSeat(cabin))(placedCabin)
          .handholdPoints === undefined, "a seat's declared hand hold is the affordance's world frame and width");

    // 6. Refusals.
    const two: IAutoMovieMotionHumanObject.IModel = {
      affordances: [
        testAffordance("a", "seat", P(0, 0.45, 0)),
        testAffordance("b", "seat", P(0.5, 0.45, 0)),
      ],
    };
    assert.ok(refused(
        AutoMovieMotionHumanObject.prepareSeat(two),
        ["a", "b"],
      ) &&
        refused(
          AutoMovieMotionHumanObject.prepareSeat(two, "c"),
          ["a", "b"],
        ) &&
        refused(
          AutoMovieMotionHumanObject.prepareSeat({ affordances: [] }),
          [],
        ) &&
        requireMotionValue(AutoMovieMotionHumanObject.prepareSeat(two, "b"))(origin).at.x === 0.5, "seats refused");
  });
});

describe("perform hold", () => {
  const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

  const ROLL: IAutoMovieQuaternion = {
    x: 0,
    y: 0,
    z: Math.SQRT1_2,
    w: Math.SQRT1_2,
  };

  /** Prepare a prop display without performers or actions. */
  function prepareProps(
    ...props: IAutoMovieMotionHumanProp[]
  ): AutoMovieMotionHumanPerformance {
    return new AutoMovieMotionHumanPerformance({
      seed: "hold",
      performers: [],
      props,
      composition: { type: "sequence", parts: [] },
    });
  }

  /**
   * Read placed props on their own trajectories and on a moving socket.
   *
   * Scenarios:
   *
   * 1. The cup stays at its declared placement. The rack travels along +X.
   * 2. A mounted cup follows the rack's peg with its offset rotated by the peg.
   * 3. A cycle of initial mounts refuses during construction.
   * 4. A known rack lacking the named peg leaves the cup at its own placement
   *    and reports the missing affordance. An unknown rack is structural.
   */
  test("Read placed props on their own trajectories and on a moving socket", () => {
    const cup: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "cup",
      { affordances: [testAffordance("rim", "socket", { x: 0, y: 0.1, z: 0 })] },
      { type: "floor", at: { x: 0, y: 0, z: 2 }, yaw: 0 },
    );
    const rack: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "rack",
      { affordances: [testAffordance("peg", "hook", { x: 0, y: 1, z: 0 }, ROLL)] },
      { type: "floor", at: { x: 3, y: 0, z: 0 }, yaw: 0 },
      (t: number) => ({
        type: "floor",
        at: { x: 3 + t, y: 0, z: 0 },
        yaw: 0,
      }),
    );
    const mounted: IAutoMovieMotionHumanProp = {
      ...cup,
      mounted: {
        prop: "rack",
        point: "peg",
        offset: { position: { x: 0, y: 0.05, z: 0 }, rotation: IDENTITY },
      },
    };
    const free: AutoMovieMotionHumanPerformance = prepareProps(cup, rack);
    const readCup = free.prop("cup");
    const readRack = free.prop("rack");
    const readMounted = prepareProps(mounted, rack).prop("cup");
    const t: number = 2;
    assert.ok(vclose(readCup(t).position, { x: 0, y: 0, z: 2 }, 1e-9), "the cup rests in its source frame");
    assert.ok(vclose(readRack(t).position, { x: 5, y: 0, z: 0 }, 1e-9), "the rack follows its own track");
    const onPeg: IAutoMovieRigidTransform = readMounted(t);
    assert.ok(vclose(onPeg.position, { x: 4.95, y: 1, z: 0 }, 1e-9) &&
        qclose(onPeg.rotation, ROLL, 1e-9), "a quarter turn about +Z sends the seat offset along -X");
    assert.ok(vclose(readMounted(0).position, { x: 2.95, y: 1, z: 0 }, 1e-9), "the socket is sampled on the film clock");

    const fixedRack: IAutoMovieMotionHumanProp = {
      subject: "rack",
      frame: rack.frame,
      points: rack.points,
      affordances: rack.affordances,
      mounted: {
        prop: "cup",
        point: "rim",
        offset: { position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY },
      },
    };
    const cycle: HumanMotionAbort | null = captureRefusal(
      isHumanMotionAbort,
      () => prepareProps(mounted, fixedRack),
    );
    assert.deepStrictEqual(cycle?.axis, "props.cup.mounted", "initial mount cycle axis");
    assert.deepStrictEqual(cycle?.value, [
      "cup",
      "rack",
      "cup",
    ], "initial mount cycle path");

    const badSocket: IAutoMovieMotionHumanProp = {
      ...mounted,
      mounted: { ...mounted.mounted!, point: "missing" },
    };
    const prepared = AutoMovieMotionHumanPerformance.prepare({
      seed: "mount recovery",
      performers: [],
      props: [badSocket, rack],
      composition: { type: "sequence", parts: [] },
    });
    if (prepared.success) assert.fail("the rack has no affordance named missing");
    assert.deepEqual(prepared.errors.map(({ kind, axis }) => ({ kind, axis })), [
      { kind: "affordance", axis: "props.cup.mounted.point" },
    ]);
    assert.deepEqual(prepared.value.prop("cup")(t), readCup(t));
    assert.deepEqual(prepared.value.prop("rack")(t), readRack(t));

    const missing = captureRefusal(isHumanMotionAbort, () => prepareProps(mounted));
    assert.equal(missing?.kind, "participant");
    assert.equal(missing?.axis, "props.cup.mounted.prop");
  });
});

describe("perform prop hold", () => {
  /** Absolute bound for the closed-form checks, above rotation roundoff. */
  const EPSILON: number = 1e-9;

  const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

  const QUARTER_ROLL: IAutoMovieQuaternion = {
    x: Math.SQRT1_2,
    y: 0,
    z: 0,
    w: Math.SQRT1_2,
  };

  const EIGHTH_ROLL: IAutoMovieQuaternion = {
    x: Math.sin(Math.PI / 8),
    y: 0,
    z: 0,
    w: Math.cos(Math.PI / 8),
  };

  /** Read hand sockets and worn bones into fresh world frames. */
  function checkGripFrames(body: IAutoMovieMotionHumanBody): void {
    const { gripLeft, gripRight } = body.surfaces.sockets;
    const worn: ReturnType<typeof AutoMovieMotionHumanObject.prepareGrip> =
      AutoMovieMotionHumanObject.prepareGrip(body, {
        side: "right",
        bone: "head",
      });
    const left: ReturnType<typeof AutoMovieMotionHumanObject.prepareGrip> =
      AutoMovieMotionHumanObject.prepareGrip(body, { side: "left" });
    const right: ReturnType<typeof AutoMovieMotionHumanObject.prepareGrip> =
      AutoMovieMotionHumanObject.prepareGrip(body, { side: "right" });
    const head: IAutoMovieVector3 = { x: 0, y: 1, z: 2 };
    const bones: (IAutoMovieResolvedBone | undefined)[] = [];
    bones[AutoMovieEngineBoneIndex.head] = bone("head", head, QUARTER_ROLL);
    bones[AutoMovieEngineBoneIndex[gripLeft.bone]] = bone(
      gripLeft.bone,
      { x: -1, y: 2, z: 3 },
      QUARTER_ROLL,
    );
    bones[AutoMovieEngineBoneIndex[gripRight.bone]] = bone(
      gripRight.bone,
      { x: 1, y: 3, z: 4 },
      QUARTER_ROLL,
    );
    const wornFrame: IAutoMovieRigidTransform = worn(bones);
    expectFrame("worn bone", wornFrame, head, QUARTER_ROLL);
    wornFrame.position.y = 5;
    wornFrame.rotation.w = 0;
    expectFrame(
      "worn frame owns both components",
      worn(bones),
      head,
      QUARTER_ROLL,
    );
    const otherHead: IAutoMovieVector3 = { x: 2, y: 3, z: 4 };
    const other: (IAutoMovieResolvedBone | undefined)[] = [];
    other[AutoMovieEngineBoneIndex.head] = bone("head", otherHead, IDENTITY);
    expectFrame(
      "worn frame reads a later pose",
      worn(other),
      otherHead,
      IDENTITY,
    );
    expectSocket("left grip", left(bones), gripLeft, { x: -1, y: 2, z: 3 });
    const rightFrame: IAutoMovieRigidTransform = right(bones);
    expectSocket("right grip", rightFrame, gripRight, { x: 1, y: 3, z: 4 });
    rightFrame.position.x = 5;
    rightFrame.rotation.w = 0;
    expectSocket("right frame owns both components", right(bones), gripRight, {
      x: 1,
      y: 3,
      z: 4,
    });
  }

  function hand(
    position: IAutoMovieVector3,
    rotation: IAutoMovieQuaternion = IDENTITY,
  ): IAutoMovieRigidTransform {
    return { position, rotation };
  }

  /** Place the prop origin in the aligned grip frame at prop-local X. */
  function offset(contactX: number): IAutoMovieRigidTransform {
    return { position: { x: -contactX, y: 0, z: 0 }, rotation: IDENTITY };
  }

  function bone(
    bone: AutoMovieHumanoidBone,
    position: IAutoMovieVector3,
    rotation: IAutoMovieQuaternion,
  ): IAutoMovieResolvedBone {
    return {
      bone,
      worldPosition: { ...position },
      worldRotation: { ...rotation },
      localRotation: IDENTITY,
    };
  }

  /** Check unit length before comparing rotations up to quaternion sign. */
  function expectFrame(
    name: string,
    actual: IAutoMovieRigidTransform,
    position: IAutoMovieVector3,
    rotation: IAutoMovieQuaternion,
  ): void {
    assert.ok(vclose(actual.position, position, EPSILON), `${name} position`);
    assert.ok(nclose(
        Math.hypot(
          actual.rotation.x,
          actual.rotation.y,
          actual.rotation.z,
          actual.rotation.w,
        ),
        1,
        EPSILON,
      ) && qclose(actual.rotation, rotation, EPSILON), `${name} rotation`);
  }

  /** Place the socket's local point under a quarter roll about +X. */
  function expectSocket(
    name: string,
    actual: IAutoMovieRigidTransform,
    socket: IAutoMovieHumanoidSurfaces.IFrame,
    origin: IAutoMovieVector3,
  ): void {
    const { x, y, z } = socket.point;
    expectFrame(
      name,
      actual,
      { x: origin.x + x, y: origin.y - z, z: origin.z + y },
      QUARTER_ROLL,
    );
  }

  /**
   * Verify the rigid prop fit and the displayed grip frames it consumes.
   *
   * Scenarios
   *
   * 1. Aligned hands center a bar on their midpoint with no rotation.
   * 2. Crossed axes align the bar's +X with world +Z.
   * 3. Swapped hands reverse the bar's +X and keep its up.
   * 4. A quarter roll in one hand produces an eighth roll in the bar.
   * 5. Unequal spacing and rotated offsets preserve the rigid midpoint.
   * 6. Coincident hands retain the blended turn.
   * 7. Perpendicular 10 µm lines still turn the bar by a quarter.
   * 8. A collapsed prop-local line retains the blended turn.
   * 9. A worn bone takes precedence over a supplied hand side.
   * 10. Editing a grip frame leaves later reads of either pose intact.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The cases cover alignment, roll, off-center contacts, a degenerate socket line and both grip frame variants.
   * @evidence contracts/development/testing.md#behavioral-verification Public prepareHeld replays the first hand pose and snapshots its offsets. Public prepareGrip reads sparse canonical slots, including a later pose for the worn attachment.
   * @evidence contracts/development/testing.md#independent-expectations A quarter roll maps (x,y,z) to (x,-z,y) before adding the bone origin. A worn frame uses the bone's origin and rotation directly. Rotated offsets put the contacts at (0.2,0.2,0) and (1,0.2,0), so their midpoint requires world origin (-0.6,1,-0.2). A negative quarter yaw maps +X to +Z regardless of line length.
   */
  test("Verify the rigid prop fit and the displayed grip frames it consumes", async () => {
    const leftHand: IAutoMovieVector3 = { x: -0.3, y: 1, z: 0 };
    const rightHand: IAutoMovieVector3 = { x: 0.3, y: 1, z: 0 };
    const middle: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const bar: ReturnType<typeof AutoMovieMotionHumanObject.prepareHeld> =
      AutoMovieMotionHumanObject.prepareHeld(offset(-0.3), offset(0.3));
    const yaw: IAutoMovieQuaternion = {
      x: 0,
      y: -Math.SQRT1_2,
      z: 0,
      w: Math.SQRT1_2,
    };

    expectFrame(
      "aligned hands center the bar",
      bar(hand(leftHand), hand(rightHand)),
      middle,
      IDENTITY,
    );
    expectFrame(
      "crossed axes turn +X to +Z",
      bar(hand({ x: 0, y: 1, z: -0.3 }), hand({ x: 0, y: 1, z: 0.3 })),
      middle,
      yaw,
    );
    expectFrame(
      "swapped hands turn the bar about +Y",
      bar(hand(rightHand), hand(leftHand)),
      middle,
      { x: 0, y: 1, z: 0, w: 0 },
    );
    expectFrame(
      "one hand contributes half its roll",
      bar(hand(leftHand), hand(rightHand, QUARTER_ROLL)),
      middle,
      EIGHTH_ROLL,
    );
    expectFrame(
      "coincident hands keep the blended turn",
      bar(hand(middle), hand(middle, QUARTER_ROLL)),
      middle,
      EIGHTH_ROLL,
    );
    expectFrame(
      "the same poses give the same fit after other reads",
      bar(hand(leftHand), hand(rightHand)),
      middle,
      IDENTITY,
    );

    const a: IAutoMovieRigidTransform = {
      position: { x: -0.2, y: 0, z: -0.2 },
      rotation: { ...QUARTER_ROLL },
    };
    const b: IAutoMovieRigidTransform = {
      position: { x: -1, y: 0, z: -0.2 },
      rotation: { ...QUARTER_ROLL },
    };
    const unequal: ReturnType<typeof AutoMovieMotionHumanObject.prepareHeld> =
      AutoMovieMotionHumanObject.prepareHeld(a, b);
    a.position.x = 5;
    b.rotation.x = 0;
    const shifted: IAutoMovieRigidTransform = unequal(
      hand(leftHand),
      hand(rightHand),
    );
    expectFrame(
      "the unequal-spacing fit owns its rotated offsets",
      shifted,
      { x: -0.6, y: 1, z: -0.2 },
      QUARTER_ROLL,
    );
    assert.ok(nclose(shifted.position.x + 0.2 - leftHand.x, -0.1, EPSILON) &&
        nclose(shifted.position.x + 1 - rightHand.x, 0.1, EPSILON), "rigid grip spacing leaves equal gaps on the socket line");

    const tiny: number = 5e-6;
    const tinyFit: ReturnType<typeof AutoMovieMotionHumanObject.prepareHeld> =
      AutoMovieMotionHumanObject.prepareHeld(offset(-tiny), offset(tiny));
    expectFrame(
      "perpendicular 10 micrometre spans turn a quarter",
      tinyFit(hand({ x: 0, y: 1, z: -tiny }), hand({ x: 0, y: 1, z: tiny })),
      middle,
      yaw,
    );
    const collapsed: ReturnType<typeof AutoMovieMotionHumanObject.prepareHeld> =
      AutoMovieMotionHumanObject.prepareHeld(offset(0.2), offset(0.2));
    expectFrame(
      "a collapsed local line keeps the implied rotation",
      collapsed(
        hand({ x: 0, y: 1, z: -0.3 }),
        hand({ x: 0, y: 1, z: 0.3 }, QUARTER_ROLL),
      ),
      { x: -0.2, y: 1, z: 0 },
      EIGHTH_ROLL,
    );
    checkGripFrames(await humanFixtureBody("m-average"));
  });
});

describe("perform read", () => {
  /** Apply the authored stage translation. */
  function shifted(point: IAutoMovieVector3): IAutoMovieVector3 {
    return { ...point, x: point.x + 2 };
  }

  /**
   * Read an idle performer's display and refuse unknown subjects on sampling.
   *
   * Scenarios:
   *
   * 1. Translating the performer by two metres translates the displayed head
   *    and right grip by two metres along X without turning them.
   * 2. An idle performer has no segments or overlays.
   * 3. Missing performer and prop readers report their own alternatives.
   */
  test("Read an idle performer's display and refuse unknown subjects on sampling", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const display: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance(
      {
        seed: "read",
        performers: [
          {
            subject: "origin",
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
          {
            subject: "actor",
            body,
            at: { x: 2, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        composition: { type: "sequence", parts: [] },
      },
    );
    const originBones = display.bones("origin");
    const actorBones = display.bones("actor");
    const grip = AutoMovieMotionHumanObject.prepareGrip(body, { side: "right" });
    const t: number = 0;
    const origin: IAutoMovieResolvedBones = originBones(t);
    const actor: IAutoMovieResolvedBones = actorBones(t);
    const originHead = origin[AutoMovieEngineBoneIndex.head]!;
    const actorHead = actor[AutoMovieEngineBoneIndex.head]!;
    const originGrip: IAutoMovieRigidTransform = grip(origin);
    const actorGrip: IAutoMovieRigidTransform = grip(actor);
    assert.ok(vclose(actorHead.worldPosition, shifted(originHead.worldPosition), 1e-6) &&
        qclose(actorHead.worldRotation, originHead.worldRotation, 1e-6), "head follows the stage translation");
    assert.ok(vclose(actorGrip.position, shifted(originGrip.position), 1e-6) &&
        qclose(actorGrip.rotation, originGrip.rotation, 1e-6), "right grip follows the stage translation");
    assert.deepStrictEqual(display.segments("actor"), [], "idle segments");
    assert.deepStrictEqual(display.overlays("actor"), [], "idle overlays");

    const unknownPerson = display.pose("ghost");
    const unknownProp = display.prop("cup");
    const person: HumanMotionAbort | null = captureRefusal(
      isHumanMotionAbort,
      () => unknownPerson(t),
    );
    const prop: HumanMotionAbort | null = captureRefusal(
      isHumanMotionAbort,
      () => unknownProp(t),
    );
    assert.deepStrictEqual([person?.kind, person?.axis, person?.value, person?.feasible], [
        "participant",
        "performer",
        "ghost",
        {
          kind: "alternatives",
          values: ["origin", "actor"],
        },
      ], "unknown performer");
    assert.deepStrictEqual([prop?.kind, prop?.axis, prop?.value, prop?.feasible], ["affordance", "prop", "cup", { kind: "alternatives", values: [] }], "unknown prop");
  });
});

describe("perform read missing", () => {
  /** Bind the authored prop without sampling a frame. */
  function bindTarget(
    context: IAutoMovieMotionHumanActionContext<{ "target.subject": string }>,
  ): IAutoMovieMotionHumanPrepared {
    context.prop(context.params["target.subject"]);
    throw new Error("Binding an undeclared prop must refuse");
  }

  /** Compare the typed refusal raised by binding or sampling. */
  function expectRefusal(
    label: string,
    read: () => unknown,
    kind: HumanMotionAbort["kind"],
    axis: string,
    value: string,
    alternatives: string[],
  ): void {
    const error: HumanMotionAbort | null = captureRefusal(
      isHumanMotionAbort,
      read,
    );
    assert.deepStrictEqual([error?.kind, error?.axis, error?.value, error?.feasible], [kind, axis, value, { kind: "alternatives", values: alternatives }], label);
  }

  /**
   * Missing subjects are refused at the boundary that needs them.
   *
   * Scenarios:
   *
   * 1. Pose and prop readers bind an unknown id and refuse at any film second.
   * 2. The immediate prop state reader refuses the same id while binding it.
   * 3. Binding a prop from an action parameter uses that parameter's axis.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the performer and prop refusal kinds, axes, alternatives, and the distinction between binding and sampling.
   * @evidence contracts/development/testing.md#behavioral-verification Binds public display readers by id, samples them at two seconds, then exercises the immediate state binder and the authored template's named prop binder.
   * @evidence contracts/development/testing.md#independent-expectations Ghost is a missing performer with alternatives a and b. Cup is a missing prop with alternative mug. The explicitly named target.subject parameter supplies the action refusal's axis and that performance has no props to offer.
   */
  test("Missing subjects are refused at the boundary that needs them", async () => {
    const a: IAutoMovieMotionHumanPerformer = {
      subject: "a",
      body: await humanFixtureBody("m-average"),
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const performers: IAutoMovieMotionHumanPerformer[] = [
      a,
      { ...a, subject: "b" },
    ];
    const mug: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "mug",
      { affordances: [] },
      { type: "floor", at: { x: 0, y: 0, z: 1 }, yaw: 0 },
    );
    const display: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance({
        seed: "read-missing",
        performers,
        props: [mug],
        composition: AutoMovieMotionHumanChain.subject("a").node,
      });
    const pose: ReturnType<typeof display.pose> = display.pose("ghost");
    const prop: ReturnType<typeof display.prop> = display.prop("cup");
    for (const seconds of [0, 2]) {
      expectRefusal(
        `missing performer at ${seconds} s`,
        () => pose(seconds),
        "participant",
        "performer",
        "ghost",
        ["a", "b"],
      );
      expectRefusal(
        `missing prop at ${seconds} s`,
        () => prop(seconds),
        "affordance",
        "prop",
        "cup",
        ["mug"],
      );
    }
    expectRefusal(
      "missing prop state at binding",
      () => display.state("cup"),
      "affordance",
      "prop",
      "cup",
      ["mug"],
    );
    const chain: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject(
      "a",
    ).play({
      name: "inspect",
      params: { "target.subject": "cup" },
      template: bindTarget,
    });
    expectRefusal(
      "the authored target parameter supplies the axis at binding",
      () =>
        new AutoMovieMotionHumanPerformance({
          seed: "read-missing",
          performers,
          composition: chain.node,
        }),
      "affordance",
      "target.subject",
      "cup",
      [],
    );
  });
});

describe("perform object cord tethers", () => {
  /** Standard gravity, m/s^2 (CGPM 1901). */
  const G: number = 9.80665;

  /** The cord's links. */
  const LINKS: number = 10;

  /** The solved steps. */
  const STEPS: number = 120;

  /** The owner's frame: 1.5 m up, unturned. */
  const FRAME: IAutoMovieMotionHumanProp["frame"] = {
    position: { x: 0, y: 1.5, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
  };

  /** A strap of 1 m between two attachments 0.2 m apart. */
  const MODEL: IAutoMovieMotionHumanObject.ISpanModel = {
    span: (): ReturnType<IAutoMovieMotionHumanObject.SpanReader> => ({
      success: true,
      value: { from: { x: -0.1, y: 0, z: 0 }, to: { x: 0.1, y: 0, z: 0 } },
    }),
    spans: [{ id: "strap", radius: 0.005, length: 1 }],
  };

  /**
   * Solve the cord with both attachments held still and return the most any
   * particle runs past its rest arc from the nearer attachment, metres, over
   * every step.
   */
  function overrun(domain: IAutoMovieSoftBodyDomain): number {
    const ends: readonly IAutoMovieVector3[] = [
      { x: -0.1, y: 1.5, z: 0 },
      { x: 0.1, y: 1.5, z: 0 },
    ];
    const boundaries: IAutoMovieSoftBodyBoundarySample[] = Array.from(
      { length: STEPS + 1 },
      (_: unknown, step: number): IAutoMovieSoftBodyBoundarySample => ({
        step,
        anchors: [
          { particle: 0, position: ends[0]! },
          { particle: LINKS, position: ends[1]! },
        ],
        capsules: [],
      }),
    );
    // The rest arc from the first attachment to every particle, along the cord.
    const arc: number[] = [0];
    for (let particle: number = 1; particle <= LINKS; ++particle)
      arc.push(
        arc[particle - 1]! +
          Math.hypot(
            domain.rest[particle * 3]! - domain.rest[particle * 3 - 3]!,
            domain.rest[particle * 3 + 1]! - domain.rest[particle * 3 - 2]!,
            domain.rest[particle * 3 + 2]! - domain.rest[particle * 3 - 1]!,
          ),
      );
    let worst: number = -Infinity;
    AutoMovieEngineSoftBody.prepareSimulateSoftBodyWithBoundaries(domain)(
      STEPS,
      boundaries,
      {
        step: (
          _index: number,
          positions: Float64Array<ArrayBufferLike>,
        ): void => {
          for (let particle: number = 1; particle < LINKS; ++particle) {
            const reach: number[] = ends.map(
              (end: IAutoMovieVector3, at: number): number =>
                Math.hypot(
                  positions[particle * 3]! - end.x,
                  positions[particle * 3 + 1]! - end.y,
                  positions[particle * 3 + 2]! - end.z,
                ) - (at === 0 ? arc[particle]! : arc[LINKS]! - arc[particle]!),
            );
            worst = Math.max(worst, Math.min(...reach));
          }
        },
      },
    );
    return worst;
  }

  /**
   * The stock span cord declares geodesic tethers at its rest length, so a heavy
   * cord solved at one sweep a step never runs farther from what holds it than
   * the cord's length between them.
   *
   * Scenarios:
   *
   * 1. `AutoMovieMotionHumanObject.cord` on a 1 m span declares tethers of stretch 1
   *    along the cord.
   * 2. Hung between its two attachments 0.2 m apart under four gravities and solved
   *    with one sweep a step, every particle stays within its rest arc of the
   *    nearer attachment; the same cord without tethers sags past it.
   */
  test("The stock span cord declares geodesic tethers at its rest length, so a heavy cord solved at one sweep a step never runs farther from what holds it than the cord's length between them", () => {
    const prop: IAutoMovieMotionHumanProp = requireMotionValue(AutoMovieMotionHumanObject.cord(
      MODEL,
      "strap",
      {
        subject: "strap",
        owner: { subject: "bag", frame: FRAME },
        links: LINKS,
        mass: 0.5,
        solver: {
          fixedStepDuration: 1 / 60,
          gravity: { x: 0, y: -4 * G, z: 0 },
          drag: 0,
          iterations: 1,
          stiffness: { structural: 1, shear: 1, bend: 1 },
          compliance: { structural: 0, shear: 0, bend: 0 },
          referenceSpeed: 4,
          maxSteps: STEPS,
        },
        friction: 0,
      },
    ));
    const domain = prop.soft;
    if (domain === undefined || !("lattice" in domain))
      throw new Error("a model cord must declare a lattice");
    assert.deepStrictEqual(domain.tethers, {
        distance: "geodesic",
        stretch: 1,
      }, "the cord declares rest-length tethers");

    const tethered: number = overrun(domain);
    const untethered: number = overrun({ ...domain, tethers: null });
    assert.ok(tethered <= 1e-9, `the tethered cord stays within its rest arc of what holds it (${tethered} m)`);
    assert.ok(untethered > 0.01, `the untethered cord sags past its rest arc (${untethered} m)`);
  });
});

describe("perform hold ownership", () => {
  /** Give the placement owner contact and hold data without an arm solve. */
  function adjust(prop: string, start: number): IAutoMovieMotionHumanPlaying {
    return {
      name: "adjust",
      anchor: "cup-adjust",
      params: {},
      template: (): IAutoMovieMotionHumanPrepared => ({
        ...motion(2),
        overlay: true,
        contacts: [
          {
            part: "leftHand",
            kind: "grip",
            start,
            end: 0.75,
            support: { kind: "prop", subject: prop },
          },
        ],
        holds: [
          { side: "left", prop, start: 0.5 },
          { side: "right", prop: "spoon", start: 0.875 },
        ],
      }),
    };
  }

  /** A fixed-duration motion with no channel writes. */
  function motion(end: number): IAutoMovieMotionHumanPrepared {
    return {
      end,
      interrupts: {},
      tracks: [],
      inputs: [],
      events: [],
      contacts: [],
      claims: [],
      defaults: [],
      variations: [],
      holds: [],
      wears: [],
      mounts: [],
      drives: [],
      launches: [],
      cues: [],
      weapons: [],
      limits: [],
      flights: 0,
      forces: [],
    };
  }

  /** A single continuous left-hand possession, with no late spoon hold. */
  function expectHold(
    display: AutoMovieMotionHumanPerformance,
    label: string,
    end: number,
  ): void {
    const { events } = display.play("cup");
    assert.deepStrictEqual(events.length, 1, `${label} possession count`);
    const event: IAutoMovieMotionHumanBallPlay.IEvent | undefined = events[0];
    assert.ok(event?.kind === "hold" &&
        nclose(event.start, 0, 1e-9) &&
        (end === Infinity ? event.end === end : nclose(event.end, end, 1e-9)), `${label} possession seconds`);
    assert.deepStrictEqual(event?.kind === "hold" ? [event.subject, event.hands] : undefined, ["actor", ["left"]], `${label} possession owner`);
    assert.deepStrictEqual(display.play("spoon").events, [], `${label} excludes the late hold`);
  }

  /**
   * Public prop custody follows a same-hand takeover and the cut that removes it.
   *
   * Scenarios:
   *
   * 1. An overlay enters at 2 s and closes its grip at 2.75 s. Its cut at
   *    exactly 3 s keeps the renewed hold. A cut at 2.875 s removes it, so the
   *    grip leaves the cup at the cut. A cut at 2.5 s restores the old hold.
   * 2. Entering a carrier action late clips takeover to its placed entry at
   *    2.75 s, even though its authored grip starts at 2.5 s.
   * 3. A grip on another object refuses the hand still holding the cup.
   *
   * An authored overlay has no skipped entry share, and a cut cannot precede
   * the placed entry. Exercising rollback of an overlay with a 2 s local
   * origin and 2.75 s entry at a 2.5 s cut would require a public custody edit
   * that accepts that placed span and cut time and exposes the restored owner.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names placed entry, grip closure, renewal, cut boundaries, and the occupied-hand refusal.
   * @evidence contracts/development/testing.md#behavioral-verification Places fixed motions through public chains and reads each named prop's possession intervals. It also attempts a conflicting grip through the same public placement boundary.
   * @evidence contracts/development/testing.md#independent-expectations An overlay of length 2 s placed at 2 s takes the existing hold at share 0.375, or 2.75 s, and renews it at share 0.5, or 3 s. Its other hold starts at 3.75 s outside every cut. Entering a carrier at share 0.375 of its 2 s duration at 2.75 s clips its share 0.25 grip from 2.5 s to entry, so possession has no gap and ends at the cut when renewal is removed.
   */
  test("Public prop custody follows a same-hand takeover and the cut that removes it", async () => {
    const actor: IAutoMovieMotionHumanPerformer = {
      subject: "actor",
      body: await humanFixtureBody("m-average"),
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const props: IAutoMovieMotionHumanProp[] = ["cup", "spoon", "book"].map(
      (subject: string, index: number): IAutoMovieMotionHumanProp =>
        AutoMovieMotionHumanObject.prop(
          subject,
          { affordances: [] },
          { type: "floor", at: { x: index * 0.2, y: 0, z: 0.5 }, yaw: 0 },
        ),
    );
    const hold: IAutoMovieMotionHumanPlaying = {
      name: "hold",
      anchor: "cup-holder",
      params: {},
      template: (): IAutoMovieMotionHumanPrepared => ({
        ...motion(5),
        holds: [{ side: "left", prop: "cup", start: 0 }],
        interrupts: {
          adjust: [
            {
              window: { start: 0, end: 1 },
              kind: "inertialize",
              entry: 0.375,
            },
          ],
        },
      }),
    };
    const carrier: AutoMovieMotionHumanChain =
      AutoMovieMotionHumanChain.subject("actor").play(hold);
    function stage(
      chain: AutoMovieMotionHumanChain,
    ): AutoMovieMotionHumanPerformance {
      return new AutoMovieMotionHumanPerformance({
        seed: "hold-ownership",
        performers: [actor],
        props,
        composition: chain.node,
        cues: {
          clock: [
            { name: "overlayEntry", time: 2 },
            { name: "carrierEntry", time: 2.75 },
          ],
        },
      });
    }

    for (const [cut, expected] of [
      [3, Infinity],
      [2.875, 2.875],
      [2.5, Infinity],
    ] as const) {
      const display: AutoMovieMotionHumanPerformance = stage(
        carrier.over((overlay) =>
          overlay
            .play(adjust("cup", 0.375))
            .until({ type: "share", ratio: (cut - 2) / 2 })
            .sync({ of: "clock", event: "overlayEntry" }),
        ),
      );
      expectHold(display, `overlay cut at ${cut} s`, expected);
    }

    const clipped: AutoMovieMotionHumanPerformance = stage(
      carrier
        .play(adjust("cup", 0.25))
        .until({ type: "share", ratio: 0.1 })
        .sync({ of: "clock", event: "carrierEntry" }),
    );
    expectHold(clipped, "takeover clipped to the carrier entry", 2.875);

    const fallback = stage(carrier.play(adjust("book", 0.25)));
    const error = fallback.errors[0];
    assert.deepStrictEqual([error?.kind, error?.axis, error?.value, error?.feasible], ["affordance", "hand", "left", { kind: "alternatives", values: ["right"] }], "the held hand refuses another object");
    expectHold(fallback, "failed takeover keeps custody", Infinity);
    assert.deepEqual(fallback.play("book").events, []);
  });
});

/**
 * Read one articulated site of a model-projected prop without posing the whole
 * model, and let an authored provider decide over the projection.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the projected narrow site, the explicit callback's precedence and the dropped projection.
 * @evidence contracts/development/testing.md#behavioral-verification Builds a stock car's prop record and reads its narrow site adapter with and without authored providers.
 * @evidence contracts/development/testing.md#independent-expectations The projected wheel site matches the car articulated by the same travel through the archetype itself.
 */
describe("AutoMovieMotionHumanObject.articulateSite", () => {
  test("projects a model's narrow site and yields to authored providers", () => {
    const car = requireArchetypeFixture(AutoMovieArchetypeCar.create({ kind: "hatchback" }));
    const prop = AutoMovieMotionHumanObject.prop("car", car, {
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
    });
    assert.equal(Object.hasOwn(prop, "articulateSite"), false);
    const site = AutoMovieMotionHumanObject.articulateSite({ ...prop })?.(
      "wheel",
      { wheel: 45 },
    );
    assert.ok(
      site !== undefined &&
        qclose(
          site.frame.rotation,
          requireArchetypeFixture(car.articulate({ wheel: 45 })).affordance("wheel").frame.rotation,
          1e-12,
        ),
      "the narrow adapter reads the turned wheel",
    );
    const external: NonNullable<typeof prop.articulateSite> = () => undefined;
    assert.equal(
      AutoMovieMotionHumanObject.articulateSite({ ...prop, articulateSite: external }),
      external,
      "an explicit callback supersedes the model projection",
    );
    assert.equal(
      AutoMovieMotionHumanObject.articulateSite({
        ...prop,
        articulate: (state) => prop.articulate!(state),
      }),
      undefined,
      "replacing the full provider drops the old projection",
    );
  });
});
