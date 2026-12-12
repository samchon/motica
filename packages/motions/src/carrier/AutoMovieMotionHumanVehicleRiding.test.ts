import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanVehicleRiding,
  AutoMovieMotionHumanVehicleRiding as Riding,
} from "../index";

import { vehicleAdmissionContext } from "../internal/test/motions/fixtures/vehicleAdmissionContext";
import { vehicleRiderFixture } from "../internal/test/motions/fixtures/vehicleRiderFixture";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

const handlebars: AutoMovieMotionHumanVehicleRiding.IHandlebarRide = {
  site: site("saddle"),
  feet: { left: site("left-peg"), right: site("right-peg") },
  grips: { left: site("left-bar"), right: site("right-bar") },
  approach: 0.5,
  duration: 2,
};
const bull: AutoMovieMotionHumanVehicleRiding.IMechanicalBull = {
  site: site("saddle"),
  handle: site("handle"),
  hand: "right",
  approach: 0.5,
  duration: 2,
};

function site(name: string): IAutoMovieMotionFrameTargetSite {
  return { type: "site", entity: "carrier", site: name };
}

test("names the occupied bar hand for either seated handlebar ride", () => {
  for (const [plan, side] of [
    [AutoMovieMotionHumanVehicleRiding.rideMotorcycle, "left"],
    [AutoMovieMotionHumanVehicleRiding.rideScooter, "right"],
  ] as const) {
    const finding = readMotionFinding(plan(vehicleAdmissionContext(handlebars, { [side]: "bag" })));
    assert.deepEqual([finding?.kind, finding?.axis, finding?.value], ["affordance", `grips.${side}`, "bag"]);
  }
});

test("admits the free hand on a one-handed ride even while the other holds a prop", () => {
  const duration = readMotionFinding(
    AutoMovieMotionHumanVehicleRiding.rideMechanicalBull(
      vehicleAdmissionContext({ ...bull, duration: 0 }, { left: "flag" }),
    ),
  );
  assert.deepEqual([duration?.kind, duration?.axis], ["parameter", "duration"]);
  const occupied = readMotionFinding(
    AutoMovieMotionHumanVehicleRiding.rideMechanicalBull(
      vehicleAdmissionContext(bull, { right: "flag" }),
    ),
  );
  assert.deepEqual([occupied?.kind, occupied?.axis, occupied?.value], ["affordance", "hand", "flag"]);
});

/**
 * Verify the carrier, contact choices and cue times of each riding row.
 *
 * Scenarios:
 * 1. Worn rollers push left then right before coasting. The speed cap
 *    admits the prescribed two metres in two seconds and refuses 0.99 m/s.
 * 2. Sail, kite and boat tow retain two feet and two hand contacts, each
 *    with its own cue. An occupied hand refuses the two-hand action.
 * 3. The elephant and bull use thigh bearing. The motorcycle uses the
 *    pegs and bar grips with an astride seat, the scooter its floorboard
 *    and grips with a seated base. The bull takes only the named hand.
 *    Banking preserves both soles and thighs on the motorcycle. A peg on a
 *    different body, away from the sole or turned away from it refuses.
 * 4. Unicycle pedal sites move independently in opposing phases while the
 *    seat follows the carrier. A standing entry refuses the seated rider.
 * 5. The carrier rows replay in the same pose at out-of-order and repeated seconds.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the entry, support and timing differences between all variants.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares each exported variant on a minimal stored body and live in-memory carrier or worn runners, and reads its plan and pose by time.
 * @evidence contracts/development/testing.md#independent-expectations Uses fixed phase lengths, two metres of route, the material site's linear displacement, and the two opposing pedal phases as independent expectations.
 */
describe("riding rows", () => {
  /** Read the same closed sole and thigh placement through a turning carrier. */
  function checkAstrideRide(
    seat: vehicleRiderFixture.IFixture,
    rider: IAutoMovieMotionHumanActionContext<Riding.IHandlebarRide>,
    seated: motionActionContext.IOptions,
  ): void {
    const { body, params } = rider;
    const carrier: IAutoMovieMotionHumanProp = rider.prop(
      params.site.entity!,
    ).prop;
    const turn = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 });
    const props: readonly IAutoMovieMotionHumanProp[] = seat.props.map(
      (prop): IAutoMovieMotionHumanProp =>
        prop !== carrier
          ? prop
          : {
              ...prop,
              motion: (film): IAutoMovieRigidTransform => {
                const t: number = film - vehicleRiderFixture.OFFSET;
                return {
                  position: { x: 0, y: 0, z: t * vehicleRiderFixture.SPEED },
                  rotation: turn(18 * t),
                };
              },
            },
    );
    const banking = motionActionContext(body, params, { ...seated, props });
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "bank"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(banking, {
      phases: [{ name: "bank", length: 2, fixed: true }],
    }));
    const plan: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(banking, {
        phases,
        base: requireMotionValue(AutoMovieMotionHumanBase.ride(banking, {
          phases,
          site: params.site,
          posture: "astride",
          feet: params.feet,
        })),
        parts: [],
      }));
    checkContacts(
      plan,
      ["seat", "leftUpperLeg", "rightUpperLeg", "leftFoot", "rightFoot"],
      [],
    );
    const read = vehicleRiderFixture.prepareRead(banking, plan);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const bones = body.poseResolution.prepareBones([
      "leftUpperLeg",
      "rightUpperLeg",
      "leftFoot",
      "rightFoot",
    ]);
    const entered = bones.map(banking.entry.pose);
    for (const t of [1.75, 0, 0.5, 1.75]) {
      const rotation = turn(18 * t);
      const transform: IAutoMovieRigidTransform = {
        position: { x: 0, y: 0, z: t * vehicleRiderFixture.SPEED },
        rotation,
      };
      const point = AutoMovieEngineRigidTransform.preparePoint(transform);
      const shown = bones.map(display(read(t)));
      for (const [side, socket] of [
        ["left", "soleLeft"],
        ["right", "soleRight"],
      ] as const) {
        const sole = body.surfaces.sockets[socket];
        const peg = carrier.points[params.feet[side].site]!;
        const placed =
          AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePointNormal(
            sole,
          )(shown[AutoMovieEngineBoneIndex[sole.bone]]!);
        assert.ok(
          vclose(
            placed.point,
            point(peg.point),
            AutoMovieEngineFilmTolerance.SITE,
          ),
          `${side} sole stays on its peg at ${t} s`,
        );
        const expectedNormal = AutoMovieEngineQuaternion.rotateVector(
          rotation,
          peg.normal,
        );
        assert.ok(
          -AutoMovieEngineVector3.dot(placed.normal, expectedNormal) >=
            Math.cos(
              (AutoMovieEngineFilmTolerance.SITE_ATTITUDE * Math.PI) / 180,
            ),
          `${side} sole opposes its peg at ${t} s`,
        );
        const thigh = AutoMovieEngineBoneIndex[`${side}UpperLeg`];
        assert.ok(
          vclose(
            shown[thigh]!.worldPosition,
            point(entered[thigh]!.worldPosition),
            1e-8,
          ),
          `${side} thigh rides the seat at ${t} s`,
        );
        assert.ok(
          nclose(
            AutoMovieEngineQuaternion.angle(
              shown[thigh]!.worldRotation,
              AutoMovieEngineQuaternion.multiply(
                rotation,
                entered[thigh]!.worldRotation,
              ),
            ),
            0,
            1e-8,
          ),
          `${side} thigh banks with the carrier at ${t} s`,
        );
      }
    }

    const other = {
      ...params,
      feet: { ...params.feet, left: params.grips.left },
    };
    assert.equal(
      readMotionFinding(
        Riding.rideMotorcycle(motionActionContext(body, other, seated)),
      ).axis,
      "feet.left",
    );
    const left: string = params.feet.left.site;
    const peg = carrier.points[left]!;
    for (const changed of [
      { ...peg, point: { ...peg.point, y: peg.point.y + 0.03 } },
      { ...peg, normal: { x: 1, y: 0, z: 0 } },
    ]) {
      const bad = { ...carrier, points: { ...carrier.points, [left]: changed } };
      assert.equal(
        readMotionFinding(
          Riding.rideMotorcycle(
            motionActionContext(body, params, {
              ...seated,
              props: seat.props.map(
                (prop): IAutoMovieMotionHumanProp =>
                  prop === carrier ? bad : prop,
              ),
            }),
          ),
        ).kind,
        "reach",
      );
    }
    const moving: IAutoMovieMotionHumanProp = {
      ...carrier,
      point: (site) => (film) =>
        site === left
          ? {
              point: {
                ...peg.point,
                y: peg.point.y + 0.03 * (film - vehicleRiderFixture.OFFSET),
              },
              normal: peg.normal,
            }
          : undefined,
    };
    const dynamic: ReturnType<typeof readMotionFinding> = readMotionFinding(
      Riding.rideMotorcycle(
        motionActionContext(body, params, {
          ...seated,
          props: seat.props.map((prop): IAutoMovieMotionHumanProp =>
            prop === carrier ? moving : prop,
          ),
        }),
      ),
    );
    assert.equal(dynamic.kind, "affordance");
    assert.equal(dynamic.axis, "site");
  }

  /** Compare a named event with its authored instant. */
  function cue(
    plan: IAutoMovieMotionHumanPrepared,
    name: string,
    time: number,
  ): void {
    assert.ok(
      nclose(
        plan.events.find((event) => event.name === name)?.time ?? -1,
        time,
        1e-12,
      ),
      `${name} falls at ${time} s`,
    );
  }

  /** Check retained support and grip ownership for one row. */
  function checkContacts(
    plan: IAutoMovieMotionHumanPrepared,
    support: readonly string[],
    grip: readonly string[],
  ): void {
    assert.deepEqual(
      plan.contacts
        .filter((contact) => contact.kind !== "grip")
        .map((contact) => contact.part),
      support,
    );
    const grips = plan.contacts.filter((contact) => contact.kind === "grip");
    assert.deepEqual(
      grips.map((contact) => contact.part),
      grip,
    );
    for (const contact of grips) {
      assert.ok(
        nclose(contact.start * plan.end, 0.75, 1e-12) && contact.end === 1,
      );
      assert.ok(
        contact.support.kind === "prop" && contact.support.carries === false,
      );
    }
    assert.equal(plan.holds.length, 0);
  }

  /** Observe authored travel twice around a read at an earlier second. */
  function checkTravel(
    context: IAutoMovieMotionHumanActionContext,
    plan: IAutoMovieMotionHumanPrepared,
    name: string,
    time: number,
    repeated: IAutoMovieMotionHumanPrepared,
  ): void {
    assert.equal(plan.decisive, name);
    cue(plan, name, time);
    assert.ok(nclose(plan.end, 2, 1e-12));
    const read = vehicleRiderFixture.prepareRead(context, plan);
    const replay = vehicleRiderFixture.prepareRead(context, repeated);
    const late = read(1.5);
    const early = read(0.25);
    assert.ok(
      nclose(
        late.root.z - context.entry.posture.root.z,
        0.12,
        AutoMovieEngineFilmTolerance.SITE,
      ),
    );
    assert.ok(
      nclose(
        early.root.z - context.entry.posture.root.z,
        0.02,
        AutoMovieEngineFilmTolerance.SITE,
      ),
    );
    assert.ok(vclose(late.root, read(1.5).root, 1e-10));
    assert.ok(vclose(late.root, replay(1.5).root, 1e-10));
  }

  test("Verify the carrier, contact choices and cue times of each riding row", async () => {
    const body = await humanFixtureBody("m-average");
    const stood = motionActionContext(body, {});
    const feet = stood.entry.feet;
    const rotation = AutoMovieEngineQuaternion.identity();
    const identity: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation,
    };
    const runners = (["left", "right"] as const).map(
      (side): IAutoMovieMotionHumanProp => ({
        subject: side,
        frame: identity,
        points: {},
        worn: { subject: "skater", bone: `${side}Foot`, offset: identity },
        affordances: [
          {
            id: "wheel",
            kind: "surface",
            extent: null,
            frame: AutoMovieEngineTransform.of(
              AutoMovieEngineQuaternion.rotateVector(
                AutoMovieEngineQuaternion.inverse(feet[side].rotation),
                { x: 0, y: -feet[side].ankle.y, z: 0 },
              ),
              rotation,
            ),
          },
        ],
      }),
    );
    const centre: IAutoMovieVector3 = {
      x: (feet.left.ankle.x + feet.right.ankle.x) / 2,
      y: 0,
      z: (feet.left.ankle.z + feet.right.ankle.z) / 2,
    };
    const roll: Riding.IRollerSkate = {
      feet: {
        left: vehicleRiderFixture.site("left", "wheel"),
        right: vehicleRiderFixture.site("right", "wheel"),
      },
      path: [{ ...centre, z: centre.z + 2 }],
      speed: 1.01,
      leftPush: 0.5,
      rightPush: 0.5,
      coast: 1,
      crouch: 15,
    };
    const rollerOptions: motionActionContext.IOptions = {
      subject: "skater",
      props: runners,
    };
    const roller = motionActionContext(body, roll, rollerOptions);
    const skate: IAutoMovieMotionHumanPrepared = requireMotionValue(Riding.rollerSkate(roller));
    assert.ok(nclose(skate.end, 2, 1e-12));
    cue(skate, "push1", 0);
    cue(skate, "push2", 0.5);
    cue(skate, "coast", 1);
    function bearingAt(time: number): string[] {
      return skate.contacts
        .filter(
          ({ start, end }) =>
            start * skate.end <= time && time < end * skate.end,
        )
        .map(({ part }) => part);
    }
    assert.deepEqual(bearingAt(0.375), ["rightFoot"]);
    assert.deepEqual(bearingAt(0.875), ["leftFoot"]);
    const skateAt = vehicleRiderFixture.prepareRead(roller, skate);
    const coast: IAutoMovieVector3 = skateAt(1.5).root;
    assert.ok(
      nclose(
        coast.z - roller.entry.posture.root.z,
        1.5,
        AutoMovieEngineFilmTolerance.SITE,
      ),
    );
    assert.ok(
      nclose(
        skateAt(0.4).root.z - roller.entry.posture.root.z,
        0.4,
        AutoMovieEngineFilmTolerance.SITE,
      ),
    );
    assert.ok(vclose(skateAt(1.5).root, coast, 1e-10));
    assert.equal(
      readMotionFinding(
        Riding.rollerSkate(
          motionActionContext(body, { ...roll, speed: 0.99 }, rollerOptions),
        ),
      ).axis,
      "on.speed",
    );

    const deck = vehicleRiderFixture.create(body, false);
    const standing: motionActionContext.IOptions = {
      posture: deck.posture,
      props: deck.props,
      offset: vehicleRiderFixture.OFFSET,
      seed: "vehicle-riding",
    };
    const water: Riding.IWaterGlide = {
      feet: deck.feet,
      grips: deck.grips,
      approach: 0.75,
      duration: 1.25,
      crouch: 18,
      pull: { toward: deck.grips.right, newtons: 10 },
    };
    const glide = motionActionContext(body, water, standing);
    for (const [prepare, name] of [
      [Riding.windsurf, "boomHeld"],
      [Riding.kitesurf, "barHeld"],
      [Riding.waterSki, "towHeld"],
    ] as const) {
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(prepare(glide));
      checkTravel(
        glide,
        plan,
        name,
        0.75,
        requireMotionValue(prepare(motionActionContext(body, water, standing))),
      );
      checkContacts(plan, ["leftFoot", "rightFoot"], ["leftHand", "rightHand"]);
    }
    assert.equal(
      readMotionFinding(
        Riding.waterSki(
          motionActionContext(body, water, {
            ...standing,
            holds: { left: "other" },
          }),
        ),
      ).axis,
      "grips.left",
    );
    assert.equal(
      readMotionFinding(
        Riding.kitesurf(
          motionActionContext(
            body,
            { ...water, pull: { ...water.pull, newtons: -0.01 } },
            standing,
          ),
        ),
      ).axis,
      "on.pull.newtons",
    );

    const seat = vehicleRiderFixture.create(body, true);
    const seated: motionActionContext.IOptions = {
      posture: seat.posture,
      props: seat.props,
      base: { kind: "seated" },
      supports: [],
      offset: vehicleRiderFixture.OFFSET,
      seed: "vehicle-riding",
    };
    const carrier: Riding.ISeatRide = { site: seat.seat, duration: 2, share: 0 };
    const astride = ["seat", "leftUpperLeg", "rightUpperLeg"];
    const elephant = motionActionContext(body, carrier, seated);
    const animal: IAutoMovieMotionHumanPrepared = requireMotionValue(Riding.rideElephant(elephant));
    checkTravel(
      elephant,
      animal,
      "riding",
      0,
      requireMotionValue(Riding.rideElephant(motionActionContext(body, carrier, seated))),
    );
    checkContacts(animal, astride, []);

    const bullParams: Riding.IMechanicalBull = {
      ...carrier,
      approach: 0.75,
      duration: 1.25,
      handle: seat.grips.right,
      hand: "right",
    };
    const rodeo = motionActionContext(body, bullParams, seated);
    const buck: IAutoMovieMotionHumanPrepared = requireMotionValue(Riding.rideMechanicalBull(rodeo));
    checkTravel(
      rodeo,
      buck,
      "handleHeld",
      0.75,
      requireMotionValue(Riding.rideMechanicalBull(motionActionContext(body, bullParams, seated))),
    );
    checkContacts(buck, astride, ["rightHand"]);

    const bars: Riding.IHandlebarRide = {
      site: seat.seat,
      feet: seat.feet,
      grips: seat.grips,
      approach: 0.75,
      duration: 1.25,
    };
    const rider = motionActionContext(body, bars, seated);
    for (const [prepare, supports] of [
      [Riding.rideMotorcycle, [...astride, "leftFoot", "rightFoot"]],
      [Riding.rideScooter, ["seat", "leftFoot", "rightFoot"]],
    ] as const) {
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(prepare(rider));
      checkTravel(
        rider,
        plan,
        "barsHeld",
        0.75,
        requireMotionValue(prepare(motionActionContext(body, bars, seated))),
      );
      checkContacts(plan, supports, ["leftHand", "rightHand"]);
    }
    checkAstrideRide(seat, rider, seated);

    const pedalling: Riding.IUnicycle = {
      ...carrier,
      pedals: {
        left: vehicleRiderFixture.site("carrier", "leftPedal"),
        right: vehicleRiderFixture.site("carrier", "rightPedal"),
      },
    };
    const riderOnPedals = motionActionContext(body, pedalling, seated);
    const prop = riderOnPedals.prop("carrier");
    const makeSite: NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]> =
      (name: string): ((film: number) => IAutoMovieResult.ISuccess<IAutoMovieRigidTransform, IAutoMovieMotionError>) =>
      (film: number): IAutoMovieResult.ISuccess<IAutoMovieRigidTransform, IAutoMovieMotionError> => {
        const t: number = film - vehicleRiderFixture.OFFSET;
        const point: IAutoMovieVector3 = prop.prop.points[name]!.point;
        const swing: number = Math.sin(2 * Math.PI * t) * 0.025;
        const value: IAutoMovieRigidTransform = {
          position: {
            ...point,
            y:
              point.y +
              (name === "leftPedal"
                ? swing
                : name === "rightPedal"
                  ? -swing
                  : 0),
            z: point.z + vehicleRiderFixture.SPEED * t,
          },
          rotation,
        };
        return { success: true, value };
      };
    const movingProp: IAutoMovieMotionHumanPropReader = {
      ...prop,
      prepareSite: makeSite,
    };
    const unicycle: IAutoMovieMotionHumanActionContext<Riding.IUnicycle> = {
      ...riderOnPedals,
      prop: (subject: string): IAutoMovieMotionHumanPropReader =>
        subject === "carrier" ? movingProp : riderOnPedals.prop(subject),
    };
    const pedals: IAutoMovieMotionHumanPrepared = requireMotionValue(Riding.unicycle(unicycle));
    checkTravel(unicycle, pedals, "pedal", 0, requireMotionValue(Riding.unicycle(unicycle)));
    checkContacts(pedals, ["seat", "leftFoot", "rightFoot"], []);
    const read = vehicleRiderFixture.prepareRead(unicycle, pedals);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const footBones = body.poseResolution.prepareBones(["leftFoot", "rightFoot"]);
    const shown = footBones.map(display(read(0.25)));
    for (const [side, socket, height] of [
      ["left", body.surfaces.sockets.ballLeft, 0.025],
      ["right", body.surfaces.sockets.ballRight, -0.025],
    ] as const) {
      const opening: IAutoMovieVector3 = prop.prop.points[`${side}Pedal`]!.point;
      const ball =
        AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
          socket,
        )(shown[AutoMovieEngineBoneIndex[socket.bone]]!);
      assert.ok(
        vclose(
          ball,
          { ...opening, y: opening.y + height, z: opening.z + 0.02 },
          AutoMovieEngineFilmTolerance.SITE,
        ),
        `${side} pedal ball follows its phase`,
      );
    }
    assert.equal(
      readMotionFinding(
        Riding.unicycle(
          motionActionContext(body, pedalling, {
            ...seated,
            base: { kind: "standing" },
          }),
        ),
      ).axis,
      "base",
    );
  });
});
