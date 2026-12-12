import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IPlaygroundComposition } from "../../playground/structures/IPlaygroundComposition";
import type { IScene } from "../structures/IScene";
import { SceneBuild } from "./SceneBuild";

const { act, object, person, scene, seat, to }: typeof SceneBuild = SceneBuild;

/**
 * The place-and-stop trajectory for a two-wheeler after its rider takes the seat.
 * Each join into and out of the bend is eased over half a metre, so the
 * steering and the lean read from the curvature turn without a jump.
 */
const TWO_WHEELS: NonNullable<IPlaygroundComposition.IObject["trajectory"]> = {
  at: 4.6,
  cruise: 0.5,
  acceleration: 0.6,
  deceleration: 0.6,
  transition: 0.5,
  legs: [
    { kind: "straight", length: 1.2 },
    { kind: "turn", radius: 3, angle: 15 },
    { kind: "straight", length: 0.6 },
  ],
};

/**
 * The car seat an occupant takes, which names its seat, door handle and
 * aperture.
 */
type SceneCarRole = "driver" | "passenger";

/** One occupant of the car trip and the side it boards from. */
interface ICarRider {
  /** The performer. */
  subject: string;

  /** The scene body. */
  body: string;

  /** The seat role. */
  role: SceneCarRole;

  /** The car's side, 1 on +X. */
  side: number;

  /** The stance beside the closed door, in scene metres. */
  start: Pick<IAutoMovieVector3, "x" | "z">;

  /** The heading of the approach, degrees. */
  approach: number;

  /** Film seconds by which its door stands open at 45°. */
  open: number;

  /** The heading at the door before getting in, degrees. */
  enter: number;

  /** The hand that opens the door. */
  hand: "left" | "right";
}

/**
 * Film seconds by which each car door stands open: its swing starts as its
 * rider's hand closes on the handle and reaches 45° by 4.6 s. Each rider stands
 * in the leaf's sweep, the handle passing behind them at 45°, so each walks
 * round with it, the stance kept within the walk's fastest pace with about 10%
 * to spare. Over this swing the stance is asked at most 0.490 of that pace for
 * the driver (the third take, other bodies) and 0.529 for the passenger (the
 * first), read per tick by the leaf walk's own pace check. The share does not
 * scale with the swing's length: over a swing to 3.8 s the driver's third take
 * is asked 1.116 and loses the handle, and the passenger's clock scaled down to
 * 2.94 s loses it just after the grip in three takes.
 */
const DOOR_OPEN: number = 4.6;

/**
 * Seconds a car door takes to swing shut once its occupant is in (the authored
 * close this scene's doors have always taken).
 */
const DOOR_CLOSE: number = 0.8;

/**
 * Seconds each occupant sits on in the stopped car before the shot ends, so the
 * car stands still at the end (an authored tail).
 */
const SETTLE: number = 1;

/**
 * The longest a ride of the trip can last before the car's `stop` cuts it,
 * seconds: an upper bound the cut always falls inside.
 */
const RIDE_BOUND: number = 12;

/**
 * The car's boarding: the doors open on an authored clock, and the doors shut
 * and the car departs once both occupants are in (each `getIn`'s end), the
 * rides lasting until the car stops.
 */
function carRide(): IScene {
  // The instant the last occupant is in, and after it the doors shut.
  function inside(offset: number): IPlaygroundComposition.IInstant[] {
    return ["drv", "pas"].map(
      (subject: string): IPlaygroundComposition.IInstant => ({
        of: `${subject}:getIn`,
        event: "end",
        offset,
      }),
    );
  }
  // The door stays shut until its swing starts and stands open at 45° by its
  // rider's `open`.
  function door(
    swing: IPlaygroundComposition.Seconds,
    open: number,
  ): IPlaygroundComposition.IJointKey[] {
    return [
      { seconds: 0, value: 0 },
      { seconds: swing, value: 0 },
      { seconds: open, value: 45 },
      { seconds: inside(0), value: 45 },
      { seconds: inside(DOOR_CLOSE), value: 0 },
    ];
  }
  const car: IPlaygroundComposition.IObject = {
    ...object("car", "createCar", "sedan", 0, 0),
    joints: {
      // Each door swings once its rider's hand has closed on its handle
      // (`gripClosed`), as the doors shut once both are in; a slower
      // performer's grip closes later, so a door keyed at a fixed second
      // would leave before the hand holds it.
      driverDoor: door(
        [{ of: "drv:openDoor", event: "gripClosed" }],
        DOOR_OPEN,
      ),
      passengerDoor: door(
        [{ of: "pas:openDoor", event: "gripClosed" }],
        DOOR_OPEN,
      ),
    },
    trajectory: {
      ...TWO_WHEELS,
      at: inside(DOOR_CLOSE),
      cruise: 0.6,
      legs: [
        { kind: "straight", length: 1.1 },
        { kind: "turn", radius: 7, angle: 10 },
        { kind: "straight", length: 0.6 },
      ],
    },
  };
  const riders: readonly ICarRider[] = [
    {
      subject: "drv",
      body: "m1",
      role: "driver",
      side: 1,
      // A step back from the door: 0.35 m from the handle the opening
      // forearm folds into the driver's own torso at the grip on every body,
      // and 5-15 cm farther out clears it (door-environment's measurement).
      start: { x: 1.37, z: -0.08 },
      approach: 270,
      enter: 90,
      open: DOOR_OPEN,
      hand: "right",
    },
    {
      subject: "pas",
      body: "f1",
      role: "passenger",
      side: -1,
      // The driver's mirror: her handle lies to her left, so her left hand
      // opens it (the right forearm would cross her hips), and she stands
      // where the driver stands, mirrored across the car (at 0.23 m from
      // the handle either forearm folds into her body; at z -0.2 the hand
      // lies inside her hip line and her stepping thigh passes through it
      // as she walks back round the door; door-environment's measurements).
      start: { x: -1.37, z: -0.08 },
      approach: 90,
      enter: 270,
      open: DOOR_OPEN,
      hand: "left",
    },
  ];
  return scene(
    {
      id: "car-trip",
      title: "A short car trip",
      summary:
        "A driver and passenger board together, take a gentle bend and come to a stop.",
      setting: "ride",
      roles: { drv: "driver", pas: "passenger" },
      needs: [],
    },
    "car-trip",
    riders.map(
      ({
        subject,
        body,
        role,
        side,
        start,
        approach,
        enter,
        open,
        hand,
      }: ICarRider): SceneBuild.Performer => {
        const ride = (duration: number) =>
          ({
            on: "car",
            duration,
            seat: role + "Seat",
            placeFeet: true,
            ...(role === "driver"
              ? {
                  hands: { right: "rightSteeringGrip" },
                  feet: { left: "driverLeftRest", right: "accelerator" },
                }
              : {
                  feet: {
                    left: "passengerLeftRest",
                    right: "passengerRightRest",
                  },
                }),
          }) as const;
        return person(subject, body, start.x, start.z, approach, [
          act(
            "openDoor",
            {
              door: "car",
              handle: role + "DoorHandle",
              duration: open,
              hand,
            },
            { anchor: `${subject}:openDoor` },
          ),
          act("walk", { to: to(0.75 * side, -0.2), face: enter }),
          act(
            "getIn",
            {
              seat: seat("car", role + "Seat"),
              through: { $aperture: "car", id: role + "Aperture" },
            },
            { anchor: `${subject}:getIn` },
          ),
          act("rideSeated", ride(RIDE_BOUND), {
            until: { type: "anchor-event", of: "car:trajectory", event: "stop" },
          }),
          act("rideSeated", ride(SETTLE)),
        ]);
      },
    ),
    [car],
  );
}

/**
 * A two-wheeler the ride scenes stage: a city bicycle or a motorcycle
 * producer's kind.
 */
type SceneTwoWheeler = "city" | "scooter" | "motorcycle";

/** The vehicle's named foot supports, one per side. */
interface ISceneRideFeet {
  /** The left sole's support point. */
  left: string;

  /** The right sole's support point. */
  right: string;
}

/** Board a two-wheeler, pick up its controls and stay supported through a stop. */
function twoWheelRide(
  kind: SceneTwoWheeler,
  id: string,
  title: string,
  summary: string,
  feet: ISceneRideFeet,
): IScene {
  const bicycle: boolean = kind === "city";
  const seatName: string = bicycle ? "saddle" : "seat";
  const support: IPlaygroundComposition.IObject = {
    ...object(
      "vehicle",
      bicycle ? "createBicycle" : "createMotorcycle",
      bicycle ? undefined : kind,
      0,
      0,
    ),
    trajectory: bicycle ? { ...TWO_WHEELS, at: 5.6 } : TWO_WHEELS,
    // A saddle that lets both casts maintain sole contact at bottom dead center,
    // and a bar wide enough that a forearm on its grip clears the thigh as the
    // knee comes up: seeded narrower, m1's right thigh, raised 1 mm on the pedal
    // by the corrected sole, met the forearm 1.1 mm deep.
    ...(bicycle
      ? { params: { saddleHeight: 0.62, handlebarWidth: 0.48 } }
      : {}),
  };
  const enter: SceneBuild.Action = bicycle
    ? act("bikeTransfer", {
        on: support.subject,
        mode: "mount",
        line: { x: 0, z: -0.6, heading: 0 },
      })
    : act("everydaySit", {
        seat: seat(support.subject, seatName),
        hold: 0.25,
      });
  const leave: SceneBuild.Action = act("bikeTransfer", {
    on: support.subject,
    mode: "dismount",
    line: { x: 0.26, z: 3.25, heading: 15 },
  });
  return scene(
    {
      id,
      title,
      summary,
      setting: "ride",
      roles: { rider: "rider" },
      needs: [],
    },
    id,
    [
      person("rider", "m1", bicycle ? 0.6 : 0.25, bicycle ? -0.2 : 0.2, 0, [
        enter,
        act("rideSeated", {
          on: support.subject,
          duration: 10,
          seat: seatName,
          hands: { left: "leftGrip", right: "rightGrip" },
          feet,
          ...(kind === "scooter" ? { placeFeet: true } : {}),
        }),
        ...(bicycle ? [leave] : []),
      ]),
    ],
    [support],
  );
}

/** Representative occupied vehicle takes with their native controls. */
export const SCENES_VEHICLES: readonly IScene[] = [
  carRide(),
  scene(
    {
      id: "park-a-cart",
      title: "Park a cart",
      summary:
        "A shopper takes the cart's bar, pushes it along the aisle and lets it come to rest.",
      setting: "ride",
      roles: { pusher: "shopper" },
      needs: [],
    },
    "trolley",
    [
      // The trolley's push bar lies 0.56 m behind its centre; the shopper
      // stands 0.35 m behind it and steps up to take it.
      person("pusher", "m1", 0, -0.91, 0, [
        act("approachCart", { cart: "cart" }),
        // The empty trolley's 23 kg, the middle of its mass band, rolling at
        // a coefficient of 0.02 (provisional); shopper and trolley both go
        // 0.35 m on.
        act("pushCart", {
          carrier: "cart",
          handles: [
            { side: "left", site: "leftHandle" },
            { side: "right", site: "rightHandle" },
          ],
          resistance: { type: "weight", coefficient: 0.02, load: 23 },
          arrival: {
            position: { x: 0, y: 0, z: 0.35 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
        }),
        act("stand", { hold: 0.8 }),
      ]),
    ],
    [object("cart", "createCart", "trolley", 0, 0)],
  ),
  twoWheelRide(
    "city",
    "a-bicycle-ride",
    "A bicycle ride",
    "A cyclist mounts a stopped bicycle, pedals around a bend and dismounts after stopping.",
    { left: "leftPedal", right: "rightPedal" },
  ),
  twoWheelRide(
    "scooter",
    "a-scooter-ride",
    "A scooter ride",
    "A rider takes the grips and floorboard of a scooter, follows a bend and stops.",
    { left: "leftFloorboard", right: "rightFloorboard" },
  ),
  twoWheelRide(
    "motorcycle",
    "a-motorcycle-ride",
    "A motorcycle ride",
    "A rider mounts a motorcycle, takes the footrests and grips, and rides a gentle bend.",
    { left: "leftFootrest", right: "rightFootrest" },
  ),
];
