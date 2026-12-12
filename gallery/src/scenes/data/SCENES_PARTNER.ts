import type { IAutoMovieMotionHumanGraspUse, IAutoMovieVector3 } from "@automovie/interface";

import type { IPlaygroundComposition } from "../../playground/structures/IPlaygroundComposition";
import type { IScene } from "../structures/IScene";
import { READY_BOUNCE } from "./READY_BOUNCE";
import { SceneBuild } from "./SceneBuild";

const {
  act,
  at,
  counter,
  mutual,
  object,
  person,
  scene,
  seat,
  to,
}: typeof SceneBuild = SceneBuild;

/** One trooper's horse's place at the head of the squadron, metres. */
interface ITrooper {
  /** Lateral place. */
  x: number;

  /** Depth place, the front rank at 0. */
  z: number;
}

/**
 * Two ranks of three files, knee to knee: 1.8 m between files and 4 m between
 * ranks, an authored staging choice.
 */
const SQUADRON: readonly ITrooper[] = [0, 1].flatMap(
  (rank: number): ITrooper[] =>
    [-1, 0, 1].map(
      (file: number): ITrooper => ({ x: file * 1.8, z: -rank * 4 }),
    ),
);

/** Seconds the troopers take to mount before the squadron moves off. */
const CHARGE_MOUNT: number = 5;

/** Seconds each trooper rides: the trajectory's walk, trot, canter and gallop. */
const CHARGE_RIDE: number = 34;

/**
 * The film second of the trumpet cue and the riders' inert prop display.
 */
const CHARGE_CUE: number = 31;

/** The partner dance's tempo, beats a minute: the dance law's default `BPM`. */
const DANCE_BPM: number = 120;

/**
 * Beats each turn of the partner dance takes, one pivot step a beat: four, as
 * the dance captures turn (`danceCases`); no measured turn backs a default.
 */
const TURN_BEATS: number = 4;

/**
 * A work point on a bench top, just behind its front edge.
 *
 * @param x Along the bench, metres.
 * @returns The target.
 */
function work(x: number): SceneBuild.PointTarget {
  return {
    kind: "point",
    at: { x, y: SceneBuild.COUNTER_TOP, z: 0.4 },
    frame: "world",
  };
}

/**
 * A one-hand tool lying level on the workshop's bench with its working end
 * toward the far side, where a pick-up takes it by its grip. Each tool stands
 * along +Y from the butt of its handle, so it is turned a quarter turn about
 * +X, its butt at the bench top.
 *
 * @param subject The tool's id.
 * @param producer The named tool producer.
 * @param x The butt's floor point, metres.
 * @param z The butt's floor point, metres.
 * @returns The tool.
 */
function tool(
  subject: string,
  producer: string,
  x: number,
  z: number,
): ReturnType<typeof object> {
  return {
    ...object(subject, producer, undefined, x, z, 0, SceneBuild.COUNTER_TOP),
    rotation: { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 },
  };
}

/**
 * How a one-hand tool is taken up for its work, as the package's tool cases
 * take it: its `face` the working point, a hammer's line square to the forearm,
 * a saw's and a screwdriver's along it.
 *
 * @param kind The tool's kind.
 * @returns The use.
 */
function use(kind: string): IAutoMovieMotionHumanGraspUse.IUse {
  return {
    tip: "face",
    line: kind === "hammer" ? "square" : "forearm",
  };
}

/**
 * Taking up a tool lying on the bench by its grip for its work.
 *
 * @param subject The tool's id.
 * @param kind The tool's kind.
 * @returns The pick-up.
 */
function taken(subject: string, kind: string): ReturnType<typeof act> {
  return act("pickUp", { prop: subject, handle: "grip", use: use(kind) });
}

/**
 * Where the first carpenter's hammer lies on the bench and is put back, floor
 * metres.
 */
const HAMMER_A: Pick<IAutoMovieVector3, "x" | "z"> = { x: -1.13, z: 0.42 };

/**
 * Where the first carpenter's saw lies on the bench and is put back, floor
 * metres.
 */
const SAW_A: Pick<IAutoMovieVector3, "x" | "z"> = { x: -1.03, z: 0.42 };

/**
 * Where the second carpenter's hammer lies on the bench and is put back, floor
 * metres.
 */
const HAMMER_B: Pick<IAutoMovieVector3, "x" | "z"> = { x: -0.23, z: 0.42 };

/** The step's authored dimensions shared with the performer's footing. */
interface IEntryStep extends IPlaygroundComposition.IObjectParameters {
  /** Riser height, in metres. */
  height: number;
  /** Tread depth, in metres. */
  depth: number;
}

/** The residential rise and tread of `createKerb`'s step, in metres. */
const GOODNIGHT_STEP: IEntryStep = {
  height: 0.196,
  depth: 0.254,
};

/** The partner, riding and work scenes of #3392. */
export const SCENES_PARTNER: readonly IScene[] = [
  scene(
    {
      id: "shoulder-greeting",
      title: "Shoulder greeting",
      summary:
        "Two friends wave, shake hands, chat and clasp each other's shoulder.",
      setting: "partner",
      roles: { a: "guest", b: "guest" },
      needs: [],
    },
    "shoulder-greeting",
    [
      person("a", "m1", 0, -4, 0, [
        act(
          "look",
          {
            target: {
              kind: "point",
              frame: "world",
              at: { x: 0, y: 1.7, z: 0.45 },
            },
            duration: 0.8,
          },
          { anchor: "greet-seen" },
        ),
        act("gesture", { kind: "wave" }, { anchor: "greet-wave" }),
        act("walk", { to: to(0, -0.45), face: 0 }),
        // Arrived, a waits for b to finish beckoning, then they shake.
        act("handshake", { partner: "b" }, { sync: { of: "greet-shake" } }),
        act("gesture", { kind: "palmsUp" }),
        act("gesture", { kind: "nod" }),
        // Leave the handshake at arm's length, then close for the clasp.
        act("walk", { to: to(0, -0.3), face: 0 }),
      ]),
      // Their reciprocal right-to-left grips stay on opposite sides of one
      // shared centreline when the two bodies face each other.
      person("b", "m1", 0, 0.45, 180, [
        act("look", { target: at("a", "face"), duration: 0.6 }),
        act(
          "gesture",
          { kind: "wave", hand: "left" },
          { sync: { of: "greet-wave", event: "strokeStart", offset: 0.1 } },
        ),
        act("gesture", { kind: "beckon" }),
        act("handshake", { partner: "a" }, { anchor: "greet-shake" }),
        act("gesture", { kind: "shrug" }),
        act("gesture", { kind: "nod" }),
      ]),
    ],
    [],
    [mutual({ name: "shoulderClasp", cast: { one: "a", other: "b" }, params: { hold: 1 } })],
  ),
  scene(
    {
      id: "partner-dance",
      title: "Partner dance",
      summary:
        "A couple spins, she turns under his arm, they walk a promenade and she closes in.",
      setting: "partner",
      roles: { lea: "lead", fol: "follower" },
      needs: [],
      featured: 9,
    },
    "dance",
    [
      person("lea", "m1", 0, 0, 0, [
        act("workout", { kind: "closedHold", hold: 0.4 }),
        act("dance", { kind: "spin", count: TURN_BEATS, bpm: DANCE_BPM }),
        // The arch stays up while she turns under it, one beat a pivot step.
        act(
          "gesture",
          {
            kind: "raiseHand",
            hand: "left",
            hold: (TURN_BEATS * 60) / DANCE_BPM,
            effort: { time: -0.5 },
          },
          { anchor: "dance-arch" },
        ),
        act(
          "walk",
          { to: to(0, 2.2), pace: "slow" },
          { anchor: "dance-walk" },
        ),
        act("handOnHeart"),
        act("gesture", { kind: "nod" }),
      ]),
      person("fol", "f1", 0, 0.45, 180, [
        act("workout", { kind: "closedHold", hold: 0.4 }),
        act("dance", { kind: "spin", count: TURN_BEATS, bpm: DANCE_BPM }),
        // She turns under his raised left hand, her own right raised to it.
        act(
          "dance",
          {
            kind: "underarmTurn",
            count: TURN_BEATS,
            bpm: DANCE_BPM,
            side: "right",
          },
          { sync: { of: "dance-arch", event: "strokeStart" } },
        ),
        act("step", { direction: "left", steps: 1 }),
        act(
          "walk",
          { to: to(-0.5, 2), face: 0 },
          { sync: { of: "dance-walk", event: "start" } },
        ),
        act("approach", {
          target: at("lea", "upperArmRight"),
          from: "right",
          at: 0.2,
        }),
        act("touch", {
          target: at("lea", "shoulderRight"),
          effector: "palm",
          kind: "hold",
          hold: 1.5,
          hand: "left",
        }),
      ]),
    ],
  ),
  scene(
    {
      id: "goodnight",
      title: "Goodnight",
      summary:
        "A parent steps up to the door, kisses his grown child's forehead and they wave goodnight.",
      setting: "partner",
      roles: { par: "parent", kid: "grown child" },
      needs: [],
    },
    "goodnight",
    [
      person("par", "m1", 0, -3.4, 0, [
        act("walk", { to: to(0, 0) }),
        act("climbStairs", {
          count: 1,
          riser: GOODNIGHT_STEP.height,
          tread: GOODNIGHT_STEP.depth,
          start: 0.05,
          on: "entryStep",
        }),
        act("foreheadKiss", { partner: "kid" }),
        act(
          "look",
          {
            recruit: "trunk",
            cue: "seen",
            target: {
              kind: "point",
              frame: "world",
              at: { x: 0.8, y: 1.75, z: 0.54 },
            },
          },
        ),
        act("checkWatch", {}, { anchor: "goodnight-watch" }),
        act("look", {
          target: {
            kind: "point",
            frame: "world",
            at: { x: 0, y: 1.6, z: 0.9 },
          },
          duration: 1,
        }),
        act("gesture", { kind: "wave" }, { anchor: "goodnight-wave" }),
      ]),
      person("kid", "f2", 0, 0.9, 180, [
        act("look", { target: at("par", "face"), cue: "seen", duration: 1 }),
        act("gesture", { kind: "wave" }),
        act("stand", { hold: 2.5, sway: 0 }),
        act(
          "flickOff",
          { target: at("par", "shoulderLeft") },
          {
            sync: { of: "goodnight-watch", event: "end" },
          },
        ),
        act(
          "gesture",
          { kind: "wave", hand: "left" },
          {
            sync: {
              of: "goodnight-wave",
              event: "strokeStart",
              offset: 0.3,
            },
          },
        ),
      ]),
    ],
    [object("entryStep", "createKerb", "step", 0, 0.31, 0, 0, GOODNIGHT_STEP)],
  ),
  scene(
    {
      id: "carried-off",
      title: "Carried off",
      summary:
        "A guest wilts in the heat, and a firefighter hurries over and carries her off.",
      setting: "partner",
      roles: { fir: "firefighter", gst: "guest" },
      needs: [],
    },
    "carried-off",
    [
      person("fir", "m2", 0, -4.5, 0, [
        act(
          "look",
          {
            target: {
              kind: "point",
              frame: "world",
              at: { x: 0, y: 1.3, z: 0.35 },
            },
            recruit: "trunk",
            cue: "seen",
          },
          { anchor: "faint-seen" },
        ),
        // Stop 0.55 m from her, so the comforting arm clears her body; the
        // carry then lifts her from where she stands.
        act("hurry", { to: to(0, -0.2) }),
        // A hand on the outside of her upper arm, the forearm down her side.
        act("comfort", { target: at("gst", "upperArmLeft") }),
        act(
          "walk",
          { to: to(0, -5.5) },
          {
            anchor: "carry",
            over: [
              act("bearing", { carry: "overShoulder", of: "gst", hold: 6.5 }),
            ],
          },
        ),
      ]),
      person("gst", "f1", 0, 0.35, 180, [
        act("gesture", { kind: "wave", count: 6 }),
        act("gesture", { kind: "touchFace", region: "forehead" }),
        act("flinch", { intensity: 0.4 }),
        act(
          "borne",
          { partner: "fir", carry: "overShoulder", hold: 6.5, lift: 1 },
          { sync: { of: "carry" } },
        ),
      ]),
    ],
  ),
  scene(
    {
      id: "judo-randori",
      title: "Judo screen rehearsal",
      summary:
        "Two performers bow, square off and rehearse a turn and a separate floor reaction.",
      setting: "partner",
      roles: { tor: "tori", uke: "uke" },
      needs: [],

    },
    "judo",
    [
      person("tor", "m2", 0, -0.27, 8, [
        act("gesture", { kind: "bow", depth: 30 }),
        act("selfAction", { kind: "shoulderRoll" }),
        act("selfAction", { kind: "neckRoll" }),
        act("gesture", { kind: "squareShoulders" }),
        act("stand", { hold: 1.5, sway: 0 }),
      ]),
      person("uke", "m1", 0.09, 0.27, 188, [
        act("gesture", { kind: "bow", depth: 30 }),
        act("selfAction", { kind: "neckRoll" }),
        act("selfAction", { kind: "shoulderRoll" }),
        act("gesture", { kind: "squareShoulders" }),
        act("stand", { hold: 1.5, sway: 0 }),
      ]),
    ],
    // The tiles' tops are flush with the exchange's ground support plane.
    [-0.6096, 0, 0.6096].flatMap((x: number, column: number) =>
      [-0.65, 1.22].map((z: number, row: number) => ({
        ...object(
          `mat-${column}-${row}`,
          "createExerciseMat",
          "gym",
          x,
          z,
          0,
          -0.0127,
          {
            length: 1.87,
            width: 0.6096,
          },
        ),
        fixed: true,
      })),
    ),
    [
      mutual({
        name: "grappling",
        cast: { initiator: "tor", receiver: "uke" },
        params: { kind: "seoiNage", outcome: "complete", side: "right" },
      }),
    ],
  ),
  scene(
    {
      id: "wrestling-reset",
      title: "Wrestling reset",
      summary:
        "Two wrestlers shake hands and rehearse a low cue and a standing reaction.",
      setting: "partner",
      roles: { red: "initiator", blue: "defender" },
      needs: [],

      // The alternate cast cannot reach the staged grip at these marks.
      bodySwap: false,
    },
    "exercise-grapple-singleLeg",
    [
      person("red", "m1", 0, -2, 0, [
        act("dance", { kind: "bounce", excursion: READY_BOUNCE, count: 7 }),
        act("walk", { to: to(0, -0.21), face: 0 }),
        act("handshake", { partner: "blue" }, { anchor: "wr-shake" }),
        act("crouch", { hold: 0.6 }),
        act("stand", { hold: 0.3, sway: 0 }),
      ]),
      person("blue", "m2", -0.46, 0.82, 165, [
        act("selfAction", { kind: "shoulderRoll" }),
        act("selfAction", { kind: "neckRoll" }),
        act("handshake", { partner: "red" }, { sync: { of: "wr-shake" } }),
        act("crouch", { hold: 0.6 }),
        act("stand", { hold: 0.3, sway: 0 }),
      ]),
    ],
    [],
    [
      mutual({
        name: "grappling",
        cast: { initiator: "red", receiver: "blue" },
        params: { kind: "singleLeg", outcome: "denied" },
      }),
    ],
  ),
  scene(
    {
      id: "rescue",
      title: "Rescue",
      summary:
        "A hurt woman waves for help; a rescuer hurries over, kneels and carries her off.",
      setting: "partner",
      roles: { res: "rescuer", hur: "the hurt" },
      needs: [],
    },
    "rescue",
    [
      person("res", "m2", 0, -3.5, 0, [
        act(
          "look",
          {
            target: {
              kind: "point",
              frame: "world",
              at: { x: 0, y: 1.2, z: 1.6 },
            },
            recruit: "trunk",
            cue: "seen",
          },
          { anchor: "rescue-seen" },
        ),
        act("hurry", { to: to(0, 1) }),
        act("kneelBriefly"),
        act(
          "walk",
          { to: to(0, -4.3) },
          {
            anchor: "carry",
            over: [
              act("bearing", { carry: "overShoulder", of: "hur", hold: 5.8 }),
            ],
          },
        ),
      ]),
      person("hur", "f1", 0, 1.6, 180, [
        act("flinch", { intensity: 0.4 }),
        act("touch", {
          target: { kind: "self", region: "hipRight" },
          kind: "hold",
          hold: 1,
        }),
        // Three waves leave the hurt time to let go of her hip before the
        // fastest rescuer the takes cast reaches her: `borne` starts on the
        // rescuer's clock, and a hold cannot be cut into it.
        act("gesture", { kind: "wave", count: 3 }),
        act("flinch", { intensity: 0.4 }),
        act("touch", {
          target: { kind: "self", region: "hipRight" },
          kind: "hold",
          hold: 0.3,
        }),
        act(
          "borne",
          { partner: "res", carry: "overShoulder", hold: 5.8, lift: 1 },
          { sync: { of: "carry" } },
        ),
      ]),
    ],
  ),
  scene(
    {
      id: "ride-out",
      title: "Ride out",
      summary:
        "A rider mounts a standing horse, looks out, waves, points ahead and cheers.",
      setting: "ride",
      roles: { rid: "rider" },
      needs: [],
      view: "side",
    },
    "ride",
    [
      person("rid", "f1", 0, -0.6, 90, [
        // Mount astride from the near side, then ride seated.
        act("sitCarried", { seat: seat("horse") }),
        act(
          "rideSeated",
          { on: "horse", duration: 10 },
          {
            over: [
              act("look", {
                target: {
                  kind: "point",
                  frame: "world",
                  at: { x: 3, y: 2, z: 3 },
                },
                recruit: "head",
                duration: 1.5,
              }),
              act("gesture", { kind: "wave", count: 3 }),
              act("gesture", {
                kind: "point",
                target: {
                  kind: "point",
                  frame: "world",
                  at: { x: 6, y: 1.5, z: -1 },
                },
                hold: 0.8,
              }),
              act("gesture", { kind: "cheer" }),
            ],
          },
        ),
      ]),
    ],
    // Wintec's largest, 18 in seat: a seed-drawn smaller seat left the rider's
    // pelvis no clear bearing region on it. The treads hang at the stirrup
    // band's middle, 0.675 m (1.35 m leathers), for this rider of middling
    // height (1.70 m), rather than a seed-drawn length that may not fit her leg.
    [
      object("horse", "createHorse", undefined, 0, 0, 90, 0, {
        seat: "18in",
        stirrupDrop: 0.675,
      }),
    ],
  ),
  scene(
    {
      id: "cavalry-charge",
      title: "Cavalry squadron, walk to charge",
      summary:
        "Two ranks advance from walk to gallop, lifting padded rehearsal props together at the trumpet cue.",
      setting: "ride",
      roles: Object.fromEntries(
        SQUADRON.map((_: ITrooper, k: number) => [
          `r${k}`,
          `trooper ${k + 1}`,
        ]),
      ),
      needs: [],
      view: "side",
    },
    "ride",
    SQUADRON.map((trooper: ITrooper, k: number) =>
      person(
        `r${k}`,
        k % 2 === 0 ? "m1" : "f1",
        // On the near side, the horse's left, where a horse is mounted from.
        trooper.x + 0.6,
        trooper.z - 0.2,
        0,
        [
          act("pickUp", { prop: `s${k}`, handle: "grip", hand: "right" }),
          act("sitCarried", { seat: seat(`h${k}`) }),
          act(
            "rideSeated",
            { on: `h${k}`, duration: CHARGE_RIDE, hands: { left: "leftRein" } },
            { over: [act("propCue", {
              prop: `s${k}`,
              hand: "right",
              pose: {
                position: { x: -0.28, y: 1.08, z: 0.25 },
                rotation: { x: 0, y: 0, z: 0, w: 1 },
              },
              approach: 0.6,
              hold: 0.5,
              recover: 0.6,
            }, { anchor: `display-${k}`, sync: { of: "charge", event: "charge", align: "accent" } })] },
          ),
        ],
      ),
    ),
    [
      ...SQUADRON.map((trooper: ITrooper, k: number) =>
        // Within a clear reach ahead of the standing trooper's right hand.
        object(
          `s${k}`,
          "createStagePracticeSwordProp",
          undefined,
          trooper.x + 0.35,
          trooper.z + 0.1,
          0,
          0.9,
        ),
      ),
      ...SQUADRON.map((trooper: ITrooper, k: number) => ({
        ...object(`h${k}`, "createHorse", undefined, trooper.x, trooper.z, 0),
        trajectory: {
          at: CHARGE_MOUNT,
          legs: [
            { kind: "straight" as const, length: 12, gait: "walk" },
            { kind: "straight" as const, length: 16, gait: "trot" },
            { kind: "straight" as const, length: 30, gait: "canter" },
            { kind: "straight" as const, length: 40, gait: "gallop" },
          ],
          cruise: 8,
          speeds: [1.6, 3.4, 5.5, 8],
          acceleration: 1.2,
          deceleration: 1.2,
          startFromStanding: true as const,
        },
      })),
    ],
    [],
    [],
    { charge: [{ name: "charge", seconds: CHARGE_CUE }] },
  ),
  scene(
    {
      id: "into-a-car",
      title: "Into a car",
      summary:
        "A driver and a passenger open the front doors, duck in to sit and nod.",
      setting: "ride",
      roles: { drv: "driver", pas: "passenger" },
      needs: [],
    },
    "into-a-car",
    [
      person("drv", "m1", 1.6, -3.4, 0, [
        act("checkWatch"),
        act("walk", { to: to(1.15, -0.2), face: 270 }),
        act("openDoor", {
          door: "car",
          handle: "driverDoorHandle",
          duration: 0.9,
        }),
        act("walk", { to: to(0.75, -0.2), face: 90 }),
        act("getIn", {
          seat: seat("car", "driverSeat"),
          through: { $aperture: "car", id: "driverAperture" },
        }),
        act("gesture", { kind: "nod" }),
      ]),
      person("pas", "f1", -1.6, -3.4, 0, [
        act("checkPhone", { hold: 2 }),
        act("walk", { to: to(-1.15, -0.2), face: 90 }),
        act("openDoor", {
          door: "car",
          handle: "passengerDoorHandle",
          duration: 0.9,
        }),
        act("walk", { to: to(-0.75, -0.2), face: 270 }),
        act("getIn", {
          seat: seat("car", "passengerSeat"),
          through: { $aperture: "car", id: "passengerAperture" },
        }),
        act("gesture", { kind: "nod" }),
      ]),
    ],
    [object("car", "createCar", "sedan", 0, 0)],
  ),
  scene(
    {
      id: "workshop",
      title: "Workshop",
      summary:
        "Two carpenters hammer and saw at a bench while two porters carry and haul loads.",
      setting: "work",
      roles: { w1: "carpenter", w2: "carpenter", w3: "porter", w4: "porter" },
      needs: [],
    },
    "workshop",
    [
      // A step back from the bench's front edge: at 0.12 m the hips stood at
      // it, and a hand opening on a tool it lays back there swept a finger
      // into them.
      person("w1", "m2", -0.95, 0, 0, [
        taken("hammerA", "hammer"),
        act("useTool", { tool: "hammer", prop: "hammerA", on: work(-1.05) }),
        act("putDown", {
          prop: "hammerA",
          to: { ...HAMMER_A, y: SceneBuild.COUNTER_TOP },
        }),
        taken("sawA", "saw"),
        act("useTool", {
          tool: "saw",
          prop: "sawA",
          on: work(-1.05),
          count: 5,
        }),
        act("putDown", {
          prop: "sawA",
          to: { ...SAW_A, y: SceneBuild.COUNTER_TOP },
        }),
        taken("hammerA", "hammer"),
        act("useTool", { tool: "hammer", prop: "hammerA", on: work(-1.05) }),
        act("putDown", {
          prop: "hammerA",
          to: { ...HAMMER_A, y: SceneBuild.COUNTER_TOP },
        }),
      ]),
      person("w2", "f1", -0.05, 0.12, 0, [
        taken("hammerB", "hammer"),
        act("useTool", { tool: "hammer", prop: "hammerB", on: work(-0.15) }),
        act("putDown", {
          prop: "hammerB",
          to: { ...HAMMER_B, y: SceneBuild.COUNTER_TOP },
        }),
        act("wipe", { on: work(-0.05), count: 4 }),
        act("gesture", { kind: "touchFace", region: "forehead" }),
        taken("hammerB", "hammer"),
        act("useTool", { tool: "hammer", prop: "hammerB", on: work(-0.15) }),
      ]),
      // The hauling porter stands 0.35 m behind the trolley's push bar, which
      // lies 0.56 m behind its centre, as in park-a-cart, and pushes it 1.2 m
      // on: the empty trolley's 23 kg rolling at a coefficient of 0.02
      // (provisional).
      person("w3", "m2", 1.5, -1, 0, [
        act("pushCart", {
          carrier: "trolley",
          handles: [
            { side: "left", site: "leftHandle" },
            { side: "right", site: "rightHandle" },
          ],
          resistance: { type: "weight", coefficient: 0.02, load: 23 },
          to: to(1.5, 0.2),
          arrival: {
            position: { x: 1.5, y: 0, z: 1.11 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
        }),
        act("gesture", { kind: "nod" }),
      ]),
      // The carrying porter takes a basket by its handle from the counter
      // ahead, turns and carries it to the counter behind, setting it down in
      // line with the right shoulder.
      person("w4", "f2", -2.5, 1, 0, [
        act("pickUp", { prop: "basket", handle: "handle" }),
        act("walk", { to: to(-2.5, -0.6), face: 180 }),
        act("putDown", {
          prop: "basket",
          to: { x: -2.32, y: SceneBuild.COUNTER_TOP, z: -0.9 },
        }),
        act("gesture", { kind: "touchFace", region: "forehead" }),
      ]),
    ],
    [
      object("bench", "createTable", "counter", -0.5, 0.65, 180),
      tool("hammerA", "createHammer", HAMMER_A.x, HAMMER_A.z),
      tool("sawA", "createHandSaw", SAW_A.x, SAW_A.z),
      tool("hammerB", "createHammer", HAMMER_B.x, HAMMER_B.z),
      object("trolley", "createCart", "trolley", 1.5, -0.09),
      ...counter(
        "basket-counter",
        "basket",
        "createCarryBasket",
        undefined,
        -2.5,
        1,
      ),
      object("shelf", "createTable", "counter", -2.5, -1.13),
    ],
  ),
  scene(
    {
      id: "driving-a-screw",
      title: "Driving a screw",
      summary:
        "A carpenter takes a screwdriver up from the bench in line with the forearm and drives a screw into the bench top.",
      setting: "work",
      roles: { w5: "carpenter" },
      needs: [],
    },
    "driving-a-screw",
    [
      person("w5", "f1", 0, 0, 0, [
        taken("driver", "screwdriver"),
        act("useTool", {
          tool: "screwdriver",
          prop: "driver",
          on: { kind: "prop", subject: "bench", point: "top" },
        }),
      ]),
    ],
    [
      object("bench", "createTable", "workbench", -0.1, 0.52, 180, 0, {
        height: 0.9,
      }),
      { ...tool("driver", "createScrewdriver", -0.18, 0.4), y: 0.9 },
    ],
  ),
];
