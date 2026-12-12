import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineKinematics, AutoMovieEngineQuaternion, AutoMovieEngineEntity } from "@automovie/engine";
import type { IAutoMovieArticulatedRigReader, IAutoMovieEntity, IAutoMovieMotionCycle, IAutoMovieMotionEntityPlan, IAutoMovieMotionProfile, IAutoMovieMotionProfileBraked, IAutoMovieMotionProfilePendulum, IAutoMovieMotionProp, IAutoMoviePhysicalShape, IAutoMovieTransform, IAutoMovieVector3, IAutoMovieAffordance, IAutoMovieArticulatedRig, IAutoMovieMotionEntityReader, IAutoMovieMotionHumanAquaticCrew, IAutoMovieMotionHumanBody, IAutoMovieMotionTrajectory, IAutoMovieMotionVehicleDrive, IAutoMovieRigidTransform, IAutoMovieSite, IAutoMovieVehicle } from "@automovie/interface";
import { fixtureEntities } from "../../test/motions/fixtureEntities";
import { articulate as propArticulate } from "./articulate";
import { AutoMovieArchetypeCanoe, AutoMovieArchetypeCanoePaddle, AutoMovieArchetypeDinghy, AutoMovieArchetypeKayak, AutoMovieArchetypeKayakPaddle } from "@automovie/archetypes";
import { AutoMovieMotionHumanAquaticCrew } from "../../../index";
import { motionHumanBody } from "../../test/human/motionHumanBody";
import { vehicleEntities } from "../../test/motions/vehicleEntities";
import { drive as vehicleDrive } from "../../nonhuman-transport/vehicle-motion/drive";
import { requireArchetypeFixture } from "../../test/requireArchetypeFixture";

/** Assert a condition, naming the check. */
function predicate(title: string, condition: boolean): void {
  assert.ok(condition, title);
}

/** Assert deep equality, naming the check. */
function equals<T>(title: string, actual: T, expected: T): void {
  assert.deepEqual(actual, expected, title);
}

/**
 * `propArticulate` moves an entity's own joints on closed
 * profiles, chains a link's tracks, publishes launches and pendulum cycles, and
 * a link's colliders move with its joint (G16).
 *
 * Scenarios:
 *
 * 1. A door opened by hand on the minimum-jerk profile to 90 degrees, then
 *    released onto its closer, reads `to + (from − to)(1 + ω τ) e^(−ω τ)` with
 *    `ω = 2π f` after the release. The first track supplies the pose before it
 *    starts. The last-authored track supplies the pose at a shared start.
 * 2. The leaf's collider, read through the rig's forward kinematics at the planned
 *    pose, sits half the leaf's width from the hinge at the door's angle about
 *    `+Y`: `(d cos θ, 1, −d sin θ)`.
 * 3. A pendulum track publishes `swing:leaf` at the profile's exact period, and
 *    its launch value is published at the first second the leaf reaches it.
 * 4. A track that begins away from where its link's track before it ends is
 *    refused, as is one that begins before that track ends.
 * 5. A locked door's leaf swung while its bolt is out is refused at the second the
 *    rig refuses it; turned by its key first, which retracts the bolt by its
 *    coupling, the same swing is planned; a swing past the hinge's limit is
 *    refused.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the door, its closer, collider, pendulum, launch and lock, and the chaining and limit refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Plans real props through `propArticulate` and reads only their poses, colliders through the rig's forward kinematics, cycles, instants and refusals.
 * @evidence contracts/development/testing.md#independent-expectations The closer's critically damped return, the collider at `(d cos θ, 1, −d sin θ)` and the pendulum's exact period come from closed forms; a lagging collider, a wrong period or a swing through the bolt fails them.
 */
describe("entity prop articulate", () => {
  test("propArticulate moves an entity's own joints on closed", () => {
    const entity: IAutoMovieEntity<"frame" | "leaf"> = fixtureEntities.door();
    const opening: IAutoMovieMotionProfile = {
      type: "minimum-jerk",
      from: 0,
      to: 90,
      start: 1,
      end: 2.5,
    };
    const held: number = 90 + 1e-8;
    const stop: IAutoMovieMotionProfileBraked = {
      type: "braked",
      from: 90,
      to: 90,
      start: 3,
      rate: 1,
    };
    const closing: IAutoMovieMotionProfile = {
      type: "damped",
      from: held,
      to: 0,
      start: 4,
      frequency: 0.8,
    };
    const door: IAutoMovieMotionEntityPlan<"frame" | "leaf"> = plan({
      entity,
      placement: fixtureEntities.ORIGIN,
      tracks: [
        { link: "leaf", profile: opening },
        { link: "leaf", profile: stop },
        // The accepted join tolerance lets the pose distinguish these stops.
        { link: "leaf", profile: { ...stop, from: held, to: held } },
        { link: "leaf", profile: closing },
      ],
    });

    // 1. The closer's closed form.
    const omega: number = 2 * Math.PI * 0.8;
    for (const tau of [0, 0.3, 1, 2.5]) {
      const expected: number = held * (1 + omega * tau) * Math.exp(-omega * tau);
      predicate(
        `closer after ${tau} s`,
        nclose(door.pose(4 + tau).travels.leaf!, expected, 1e-9),
      );
    }
    equals(
      "the first track holds before opening and the last coincident stop owns its exact start",
      [0.5, 3 - 1e-12, 3, 3.5].map(
        (seconds: number): number | undefined => door.pose(seconds).travels.leaf,
      ),
      [0, 90, held, held],
    );
    equals("a closer never settles", door.end, Infinity);

    // 2. The collider moves with the leaf.
    const reader: IAutoMovieArticulatedRigReader<"frame" | "leaf"> =
      AutoMovieEngineKinematics.prepareArticulatedRig(entity.rig);
    const leafSlot: number = reader.bones.indexOf("leaf");
    const leafDemand: IAutoMovieArticulatedRigReader.IDemand = reader.demand([
      "leaf",
    ]);
    const panel: IAutoMoviePhysicalShape = entity.bodies[0]!.shapes[0]!;
    for (const seconds of [0.5, 1.7, 3, 4.6]) {
      const theta: number = door.pose(seconds).travels.leaf!;
      const travels: (number | undefined)[] = [];
      travels[leafSlot] = theta;
      const positioned: IAutoMovieArticulatedRigReader.IScalarResult = leafDemand.read(
        undefined,
        undefined,
        travels,
        [leafSlot],
      );
      assert.ok(positioned.success);
      const leaf: IAutoMovieTransform = positioned.value[leafSlot]!;
      const turned: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        leaf.rotation,
        panel.transform.position,
      );
      const centre: IAutoMovieVector3 = {
        x: leaf.translation.x + turned.x,
        y: leaf.translation.y + turned.y,
        z: leaf.translation.z + turned.z,
      };
      const d: number = fixtureEntities.LEAF / 2;
      const radians: number = (theta / 180) * Math.PI;
      predicate(
        `collider with the leaf at ${seconds}`,
        vclose(
          centre,
          { x: d * Math.cos(radians), y: 1, z: -d * Math.sin(radians) },
          1e-9,
        ),
      );
    }

    // 3. A pendulum and its launch.
    const pendulum: IAutoMovieMotionProfilePendulum = {
      type: "pendulum",
      release: 80,
      start: 0,
      // Hung at rest half open, so it swings between 20 and 80 degrees, inside
      // the hinge's 0 to 110.
      pendulum: { moment: 8, mass: 30, arm: 0.45, rest: 50 },
    };
    const swinging: IAutoMovieMotionEntityPlan<"frame" | "leaf"> = plan({
      entity,
      placement: fixtureEntities.ORIGIN,
      tracks: [{ link: "leaf", profile: pendulum, launch: 60 }],
    });
    const cycle: IAutoMovieMotionCycle = swinging.cycles.find(
      (candidate: IAutoMovieMotionCycle): boolean =>
        candidate.name === "swing:leaf",
    )!;
    // 4 K(sin(15 degrees)) / sqrt(mass * g * arm / moment), with K from
    // https://dlmf.nist.gov/19.5.E1 and g = 9.80665 m/s².
    predicate(
      "the swing cycle's period is the pendulum's",
      nclose(cycle.period(0.5), 1.5714230836939553, 1e-12),
    );
    const launch: IAutoMovieMotionEntityPlan.IInstant = swinging.instants.find(
      (instant: IAutoMovieMotionEntityPlan.IInstant): boolean =>
        instant.name === "launch:leaf",
    )!;
    predicate(
      "launch where the leaf first reaches 60 degrees",
      nclose(swinging.pose(launch.time).travels.leaf!, 60, 1e-9) &&
        swinging.pose(launch.time * 0.99).travels.leaf! > 60,
    );

    // 4. Refusals.
    const gap: IAutoMovieMotionProp.IArticulateResult =
      propArticulate({
        entity,
        placement: fixtureEntities.ORIGIN,
        tracks: [
          { link: "leaf", profile: opening },
          { link: "leaf", profile: { ...closing, from: 80 } },
        ],
      });
    predicate(
      "a track away from the last value is refused",
      !gap.success && gap.errors[0]!.axis === "tracks[1].profile",
    );
    const overlap: IAutoMovieMotionProp.IArticulateResult =
      propArticulate({
        entity,
        placement: fixtureEntities.ORIGIN,
        tracks: [
          { link: "leaf", profile: opening },
          { link: "leaf", profile: { ...closing, start: 2 } },
        ],
      });
    predicate(
      "an overlapping track is refused",
      !overlap.success && overlap.errors[0]!.axis === "tracks[1].profile.start",
    );

    // 5. A locked door.
    const locked: IAutoMovieEntity<"frame" | "leaf" | "key" | "bolt"> =
      fixtureEntities.lockedDoor();
    const swing: IAutoMovieMotionProfile = {
      type: "minimum-jerk",
      from: 0,
      to: 80,
      start: 1,
      end: 2.5,
    };
    const forced: IAutoMovieMotionProp.IArticulateResult =
      propArticulate({
        entity: locked,
        placement: fixtureEntities.ORIGIN,
        tracks: [{ link: "leaf", profile: swing }],
      });
    predicate(
      "a locked leaf does not swing",
      !forced.success &&
        forced.errors[0]!.axis === "tracks" &&
        forced.errors[0]!.reason.includes("locked"),
    );
    const unlocked:
      IAutoMovieMotionProp.IArticulateResult = propArticulate({
      entity: locked,
      placement: fixtureEntities.ORIGIN,
      tracks: [
        {
          link: "key",
          profile: { type: "minimum-jerk", from: 0, to: 90, start: 0, end: 0.6 },
        },
        { link: "leaf", profile: swing },
      ],
    });
    predicate("unlocked first, it swings", unlocked.success);
    const beyond: IAutoMovieMotionProp.IArticulateResult =
      propArticulate({
        entity: fixtureEntities.door(),
        placement: fixtureEntities.ORIGIN,
        tracks: [
          { link: "leaf", profile: { ...swing, to: 100, end: 2 } },
          {
            link: "leaf",
            profile: {
              type: "minimum-jerk",
              from: 100,
              to: 130,
              start: 3,
              end: 4,
            },
          },
        ],
      });
    predicate(
      "a swing past the hinge is refused",
      !beyond.success && beyond.errors[0]!.axis === "tracks",
    );
  });


  /* Plan a movement, failing the case on a refusal. */
  function plan(
    props: IAutoMovieMotionProp.IArticulateProps<"frame" | "leaf">,
  ): IAutoMovieMotionEntityPlan<"frame" | "leaf"> {
    const result:
      IAutoMovieMotionProp.IArticulateResult<"frame" | "leaf"> = propArticulate(props);
    if (!result.success)
      throw new Error(
        `the movement is refused: ${result.errors[0]!.axis}: ${result.errors[0]!.reason}`,
      );
    return result.value;
  }
});

/**
 * Verify crew contacts and equipment on moving aquatic rigs.
 *
 * Scenarios:
 *
 * 1. Both scull stations and their oars read the same placed stroke on
 *    straight and turning parts of the course, and duplicate crew refuses.
 * 2. Canoe and kayak supports and paddle ends retain their distinct geometry.
 * 3. Crossing and reversing control tracks move the dinghy controls while
 *    the crew decks and sheet block stay fixed.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify each hull and the contact, placement or control behavior it pins.
 * @evidence contracts/development/testing.md#behavioral-verification The cases prepare and read public hull and articulated-prop plans on their native and placed clocks.
 * @evidence contracts/development/testing.md#independent-expectations Authored geometry, constant-speed course equations, distinct site ids and symmetric control travel determine the expected outcomes.
 */
describe("sport aquatic crew closeout", () => {
  test("propArticulate moves an entity's own joints on closed profiles, chains a link's tracks, publishes launches and pendulum cycles, and a link's colliders move with its joint (G16)", () => {
    scullStations();
    paddleEquipment();
    dinghyControls();
  });


  /**
   * Read both scull stations and every oar from one moving hull through a turn.
   *
   * Scenarios:
   *
   * 1. The shell leaves a straight and turns at 1 m/s. Stroke 1 is on the
   *    straight and stroke 4 is inside the turn. With film placement, both
   *    stations enter, extract and recover on the distance-driven clock.
   * 2. In drive and recovery, the crew frames match the independent entity
   *    site's frames. The blade tips cross the same waterline. Reverse queries
   *    preserve the seat, sole, grip and blade results.
   * 3. One performer cannot occupy both stations.
   */
  function scullStations(): void {
    const body: IAutoMovieMotionHumanBody = motionHumanBody("m-average");
    const { hull, crew } = scull(body);
    const read = AutoMovieEngineEntity.prepareReader(hull);
    const props: IAutoMovieMotionHumanAquaticCrew.IProps = {
      hull,
      crew,
      stroke: 1,
      waterline: 0,
      placement: { offset: 7, scale: 1.5 },
    };
    for (const stroke of [1, 4]) {
      const result = AutoMovieMotionHumanAquaticCrew.prepareScull({ ...props, stroke });
      if (!result.success) throw new Error(result.errors[0]!.reason);
      const prepared = result.value;
      // Two metres at one metre per second. At 30 strokes/min the drive
      // lasts 49 percent of each cycle.
      const start: number = 2 + 2 * stroke;
      predicate(
        `stroke ${stroke} uses the placed distance clock`,
        nclose(prepared.catch, 7 + 1.5 * start, 1e-9) &&
          nclose(prepared.extraction, 7 + 1.5 * (start + 0.98), 1e-9) &&
          nclose(prepared.nextCatch, 7 + 1.5 * (start + 2), 1e-9),
      );
      for (const driving of [true, false, true]) {
        const local: number = start + (driving ? 0.49 : 1.49);
        const film: number = 7 + 1.5 * local;
        const placed: ReturnType<typeof prepared.at> = prepared.at(film);
        assert.ok(placed.success);
        const frame: typeof placed.value = placed.value;
        const root: IAutoMovieRigidTransform = read.root(local);
        const distance: number = local - 2;
        const turn: number = Math.max(0, distance - 6) / 4;
        predicate(
          "hull follows the straight or circular course at the same second",
          vclose(root.position, {
            x: 3 + 4 * (1 - Math.cos(turn)),
            y: 0,
            z: 10 + Math.min(distance, 6) + 4 * Math.sin(turn),
          }) &&
            vclose(
              AutoMovieEngineQuaternion.rotateVector(root.rotation, {
                x: 0,
                y: 0,
                z: 1,
              }),
              { x: Math.sin(turn), y: 0, z: Math.cos(turn) },
            ),
        );
        for (const [role, station] of [
          ["bow", 1],
          ["stroke", -1],
        ] as const) {
          const actual = frame[role];
          const ids = prepared.crew[role];
          for (const contact of [
            "seat",
            "leftFoot",
            "rightFoot",
            "leftGrip",
            "rightGrip",
            "leftBlade",
            "rightBlade",
          ] as const) {
            const expected: IAutoMovieRigidTransform = read.site(ids[contact])(
              local,
            );
            const target = actual[contact];
            const world: IAutoMovieRigidTransform =
              "frame" in target ? target.frame : target;
            predicate(
              `${role} ${contact} matches its site at film second ${film}`,
              vclose(world.position, expected.position) &&
                qclose(world.rotation, expected.rotation),
            );
          }
          predicate(
            `${role} keeps its seat centre and both blades follow immersion`,
            vclose(actual.seatPoint, {
              x: root.position.x + station * Math.sin(turn),
              y: 0.15,
              z: root.position.z + station * Math.cos(turn),
            }) &&
              actual.leftBlade.inWater === driving &&
              actual.rightBlade.inWater === driving,
          );
        }
      }
    }
    const refusal = AutoMovieMotionHumanAquaticCrew.prepareScull({
      ...props,
      crew: {
        ...crew,
        stroke: { ...crew.stroke, performer: crew.bow.performer },
      },
    });
    const finding = refusal.success ? undefined : refusal.errors[0];
    equals(
      "crew stations cannot share a performer",
      [refusal.success, refusal.value, finding?.kind, finding?.path, finding?.value],
      [false, null, "participant", "crew.stroke", "bowRower"],
    );
  }

  /**
   * Preserve the distinct canoe and kayak equipment frames as the hulls turn.
   *
   * Scenarios:
   *
   * 1. A canoe thwart and floor move together through a quarter turn. The
   *    floor sits below the thwart and the canoe paddle has one blade tip.
   * 2. The kayak's two symmetrical braces stay ahead of its seat on the same
   *    course, with two opposing working ends on its paddle.
   */
  function paddleEquipment(): void {
    const canoe = requireArchetypeFixture(AutoMovieArchetypeCanoe.create({ id: "canoe" }, 7));
    const kayak = requireArchetypeFixture(AutoMovieArchetypeKayak.create({ id: "kayak" }, 7));
    const course = vehicleEntities.plan({
      start: { x: 2, z: 3, heading: 0 },
      legs: [{ kind: "turn", radius: 4, angle: 90 }],
      time: 9,
      cruise: 1,
      startSpeed: 1,
      endSpeed: 1,
    });
    const canoePlan = drive(AutoMovieEngineEntity.fromModel(canoe), course, {
      type: "hull",
      samples: WATERLINE,
    });
    const kayakPlan = drive(AutoMovieEngineEntity.fromModel(kayak), course, {
      type: "hull",
      samples: WATERLINE,
    });
    equals(
      "distinct moving hulls",
      [canoePlan.entity.id, kayakPlan.entity.id],
      ["canoe", "kayak"],
    );
    const c = AutoMovieEngineEntity.prepareReader(canoePlan);
    const k = AutoMovieEngineEntity.prepareReader(kayakPlan);
    const end: number = 9 + 2 * Math.PI;
    const floor = c.site("floor");
    const thwart = c.site("thwart0");
    const seat = k.site("seat");
    const left = k.site("leftFoot");
    const right = k.site("rightFoot");
    predicate(
      "the canoe support surfaces keep their heights and turn with the hull",
      floor(end).position.y < thwart(end).position.y &&
        nclose(floor(end).position.y, floor(9).position.y) &&
        nclose(thwart(end).position.y, thwart(9).position.y) &&
        vclose(c.root(end).position, { x: 6, y: 0, z: 7 }),
    );
    predicate(
      "the kayak's braces lead the seat along the new course heading",
      left(end).position.x > seat(end).position.x &&
        nclose(left(end).position.x, right(end).position.x) &&
        nclose(left(end).position.y, right(end).position.y) &&
        left(end).position.z < seat(end).position.z &&
        right(end).position.z > seat(end).position.z,
    );
    const single = requireArchetypeFixture(AutoMovieArchetypeCanoePaddle.create({}, 7));
    const double = requireArchetypeFixture(AutoMovieArchetypeKayakPaddle.create({}, 7));
    equals(
      "one blade and two distinct grips on the canoe paddle",
      single.affordances.map(({ id }) => id).sort((a, b) => a.localeCompare(b)),
      ["bladeTip", "shaftGrip", "topGrip"],
    );
    equals(
      "two blades and two distinct grips on the kayak paddle",
      double.affordances.map(({ id }) => id).sort((a, b) => a.localeCompare(b)),
      ["leftGrip", "leftTip", "rightGrip", "rightTip"],
    );
  }

  /**
   * Read the dinghy's controls against the same clock as its two crew decks.
   *
   * Scenarios:
   *
   * 1. An authored control track moves from port through centre to starboard.
   *    The clew, tiller and sheet move to opposite sides while both crew decks
   *    and the sheet block stay fixed to the hull.
   * 2. Reversing from centre instead restores the first control state on the
   *    same hull. Scrubbing across the branch point preserves its neutral pose.
   */
  function dinghyControls(): void {
    const dinghy = requireArchetypeFixture(AutoMovieArchetypeDinghy.create({ id: "dinghy" }, 7));
    const entity = AutoMovieEngineEntity.fromModel(dinghy);
    const placement: IAutoMovieRigidTransform = {
      position: { x: 2, y: 0.1, z: 4 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    const controls = [
      ["boom", 30],
      ["rudder", 15],
      ["sheetSwing", 20],
    ] as const;
    function plan(abort: boolean): IAutoMovieMotionEntityReader {
      const result = propArticulate({
        entity,
        placement,
        tracks: controls.flatMap(([link, port]) => [
          {
            link,
            profile: {
              type: "minimum-jerk" as const,
              start: 10,
              end: 11,
              from: port,
              to: 0,
            },
          },
          {
            link,
            profile: {
              type: "minimum-jerk" as const,
              start: 11,
              end: 12,
              from: 0,
              to: abort ? port : -port,
            },
          },
        ]),
      });
      if (!result.success) throw new Error(result.errors[0]!.reason);
      return AutoMovieEngineEntity.prepareReader(result.value);
    }
    const crossed: IAutoMovieMotionEntityReader = plan(false);
    const returned: IAutoMovieMotionEntityReader = plan(true);
    equals(
      "both control outcomes use one dinghy",
      [crossed.entity, returned.entity],
      ["dinghy", "dinghy"],
    );
    for (const site of ["clew", "tiller", "mainSheet"] as const) {
      const read = crossed.site(site);
      const rewind = returned.site(site);
      const plus = read(10).position;
      const center = read(11).position;
      const minus = read(12).position;
      predicate(
        `${site} follows its own signed control travel`,
        Math.abs(plus.x - center.x) > 0.02 &&
          nclose(plus.x + minus.x, 2 * center.x) &&
          nclose(plus.y, minus.y) &&
          nclose(plus.z, minus.z) &&
          vclose(rewind(12).position, plus) &&
          vclose(rewind(11).position, center) &&
          vclose(read(11).position, center),
      );
    }
    for (const site of ["helmDeck", "crewDeck", "sheetBlock"] as const) {
      const read = crossed.site(site);
      const point = read(10).position;
      predicate(
        `${site} stays fixed through both control outcomes`,
        vclose(read(12).position, point) &&
          vclose(read(11).position, point) &&
          vclose(returned.site(site)(12).position, point),
      );
    }
    predicate(
      "the crew deck stays forward of the helm deck",
      crossed.site("crewDeck")(11).position.z >
        crossed.site("helmDeck")(11).position.z,
    );
  }

  const WATERLINE: IAutoMovieVector3[] = [
    { x: -0.1, y: 0, z: 0 },
    { x: 0.1, y: 0, z: 0 },
    { x: 0, y: 0, z: 1 },
  ];

  /** Build a level shell with blades calibrated to tip through Y = 0. */
  function scull(body: IAutoMovieMotionHumanBody): {
    hull: IAutoMovieMotionEntityPlan;
    crew: IAutoMovieMotionHumanAquaticCrew.IProps["crew"];
  } {
    const bones: IAutoMovieArticulatedRig.IBone<string>[] = [
      { bone: "hull", parent: null, rest: at(0, 0, 0), joint: { type: "fixed" } },
    ];
    const sites: IAutoMovieSite[] = [];
    const slots: IAutoMovieEntity["slots"] = [];
    const sweep: string[] = [];
    const lift: string[] = [];
    const touch: number = 10;
    const angle: number = (touch * Math.PI) / 180;
    const depth: number = -(0.52 + Math.sin(angle)) / Math.cos(angle);

    function site(
      id: string,
      link: string,
      kind: IAutoMovieAffordance["kind"],
      frame: IAutoMovieTransform,
    ): string {
      sites.push({
        id,
        link,
        affordance: { id, kind, frame, extent: null, depth: 0.2 },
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
      z: number,
    ): IAutoMovieMotionHumanAquaticCrew.IStation {
      function gear(side: string, sign: number): readonly [string, string, string] {
        const name: string = role + side;
        const lock: string = name + "Lock";
        const dip: string = name + "Dip";
        sweep.push(lock);
        lift.push(dip);
        bones.push(
          {
            bone: lock,
            parent: "hull",
            rest: at(sign * 0.26, 0.52, z - 0.12),
            joint: {
              type: "revolute",
              axis: { x: 0, y: 1, z: 0 },
              limit: { type: "range", min: -30, max: 30 },
            },
          },
          {
            bone: dip,
            parent: lock,
            rest: at(0, 0, 0),
            joint: {
              type: "revolute",
              axis: { x: 0, y: 0, z: sign },
              limit: { type: "range", min: -5, max: 20 },
            },
          },
        );
        return [
          site(name + "Foot", "hull", "surface", at(sign * 0.1, -0.07, z - 0.52)),
          site(name + "Grip", dip, "handle", at(-sign * 0.1, 0, 0)),
          site(name + "Blade", dip, "surface", at(sign, depth, 0)),
        ];
      }
      const seat = at(0, 0.15, z - 0.1);
      seat.rotation = { x: 0, y: 1, z: 0, w: 0 };
      const [leftFoot, leftGrip, leftBlade] = gear("Left", -1);
      const [rightFoot, rightGrip, rightBlade] = gear("Right", 1);
      return {
        body,
        performer: role + "Rower",
        seat: site(role + "Seat", "hull", "seat", seat),
        leftFoot,
        rightFoot,
        leftGrip,
        rightGrip,
        leftBlade,
        rightBlade,
      };
    }

    const crew = { bow: station("bow", 1), stroke: station("stroke", -1) };
    const hull = drive(
      {
        id: "shell",
        profile: null,
        rig: { id: "shell", bones },
        bodies: [],
        sites,
        slots,
        effectors: [],
      },
      vehicleEntities.plan({
        start: { x: 3, z: 10, heading: 0 },
        legs: [
          { kind: "straight", length: 6 },
          { kind: "turn", radius: 4, angle: 90 },
        ],
        time: 2,
        cruise: 1,
        startSpeed: 1,
        endSpeed: 1,
      }),
      {
        type: "hull",
        samples: WATERLINE,
        oars: {
          sweep,
          lift,
          stroke: 2,
          catch: 20,
          finish: 20,
          touch,
          clear: 15,
          slip: { catch: 5, finish: 5 },
          rhythm: { slope: 0.008, intercept: 0.25, minimum: 26, maximum: 36 },
        },
      },
    );
    return { hull, crew };
  }

  /** Prepare a vehicle at its native film origin or report its admission error. */
  function drive<Link extends string>(
    entity: IAutoMovieEntity<Link>,
    trajectory: IAutoMovieMotionTrajectory.IPlan,
    vehicle: IAutoMovieVehicle<Link>,
  ): IAutoMovieMotionEntityPlan<Link> {
    const result: IAutoMovieMotionVehicleDrive.IResult<Link> =
      vehicleDrive({ entity, trajectory, vehicle });
    if (!result.success) throw new Error(result.errors[0]!.reason);
    return result.value;
  }

  /** A level rigid frame before hull placement. */
  function at(x: number, y: number, z: number): IAutoMovieTransform {
    return {
      translation: { x, y, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
  }
});
