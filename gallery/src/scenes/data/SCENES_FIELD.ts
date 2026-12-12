import { AutoMovieEngineGravity } from "@automovie/engine";
import type {
  IAutoMovieMotionTarget,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanThighTrap,
  IAutoMovieVector3,
} from "@automovie/interface";

import { ArchetypeRegistry } from "../../archetypes/ArchetypeRegistry";
import type { IScene } from "../structures/IScene";
import { FIST_PUMP } from "./FIST_PUMP";
import { INSTEP_KICK } from "./INSTEP_KICK";
import { SceneBuild } from "./SceneBuild";
import { floorTumble, handspringVault } from "./tumblingCourse";

const { act, at, object, person, scene, to }: typeof SceneBuild = SceneBuild;

/**
 * The shot's aim: low inside the keeper's right post, his right lying toward
 * +X as he faces the pitch along -Z on the goal line at z 11.
 */
const SHOT_TARGET: IAutoMovieMotionTarget = {
  kind: "point",
  at: { x: 1.5, y: 0.5, z: 11 },
  frame: "world",
};

/**
 * The instep shot's launch, m/s: the ball leaves at 18 m/s horizontally, the
 * low end of the 18 to 35 m/s of a maximal instep kick (Kellis and Katis
 * 2007, J Sports Sci Med 6:154), as a small-sided shot after a trap. The
 * 1 m/s lift keeps it low (the scene's choice).
 */
const SHOT: IShotVelocity = { speed: 18, lift: 1 };

/** The striker's receiving mark for the throw-in. */
const RECEIVING_MARK: ReturnType<typeof to> = to(0, 3);

/** The striker's displayed chest mark as he faces the incoming header. */
const CHEST_MARK: IAutoMovieVector3 = { x: 0, y: 1.23, z: 2.84 };

/**
 * Where the throw-in's ball passes, world metres: a quarter metre before the
 * midfielder's forehead toward the thrower, 1.6 m up for the f1 body's
 * 1.70 m stature (the scene's choice).
 */
const THROW_AT: IAutoMovieVector3 = { x: -0.25, y: 1.6, z: 0 };

/**
 * Seconds from the throw-in's release to its ball passing {@link THROW_AT},
 * where the header meets it: 0.67 s, the scene's choice, near the flight a
 * throw-in rising at its 30 degrees takes over the 2.75 m from the thrower.
 */
const THROW_FLIGHT: number = 0.67;

/** The ball centre a radius in front of the striker at the catch. */
const NOD_TARGET: IAutoMovieVector3 = {
  ...CHEST_MARK,
  z: CHEST_MARK.z -
    ArchetypeRegistry.build("createSphericalBall", { kind: "football" }).dimensions.diameter! / 2,
};

/** The 6 m/s nod-on and its height at the authored chest mark. */
const NOD_SPEED: number = 6;
const NOD_FLIGHT: number = Math.hypot(
  NOD_TARGET.x - THROW_AT.x,
  NOD_TARGET.z - THROW_AT.z,
) / NOD_SPEED;
const NOD_LIFT: number =
  (NOD_TARGET.y - THROW_AT.y +
    AutoMovieEngineGravity.STANDARD * NOD_FLIGHT ** 2 / 2) / NOD_FLIGHT;

/**
 * One side shuffle's foot timing: each foot takes the motion defaults'
 * published `step.period`, 0.35 s, read from the 2 to 3.5 steps a second of
 * footwork (provisional).
 */
const SLIDE: ISwingWindow = {
  leadSeconds: 0.35,
  followSeconds: 0.35,
};

/**
 * The keeper's shuffle to his own left, facing the pitch along -Z: half a
 * metre, a provisional and unsourced length within the shuffle's admitted
 * range.
 */
const KEEPER_LEFT: IAutoMovieVector3 = { x: -0.5, y: 0, z: 0 };

/** The keeper's shuffle to his own right, facing the pitch along -Z. */
const KEEPER_RIGHT: IAutoMovieVector3 = { x: 0.5, y: 0, z: 0 };

/** The chest's descending touch feeds the near thigh in the same stance. */
const THIGH_UPRIGHT: IAutoMovieMotionHumanExerciseKey.IKey = {
  yaw: 0, pitch: 0, roll: 0, lift: 0, joints: {},
};
const THIGH_RAISED: IAutoMovieMotionHumanExerciseKey.IKey = {
  ...THIGH_UPRIGHT,
  joints: { rightUpperLeg: [48, 0, 0], rightLowerLeg: [72, 0, 0], rightFoot: [18, 0, 0] },
};
const THIGH_CONTROL: IAutoMovieMotionHumanThighTrap = {
  ball: "ball",
  side: "right",
  share: 0.55,
  gather: { seconds: 0.025, posture: THIGH_UPRIGHT },
  lift: { seconds: 0.04, posture: THIGH_RAISED },
  receive: { seconds: 0.015, posture: THIGH_RAISED },
  lower: { seconds: 0.24, posture: THIGH_UPRIGHT },
  settle: { seconds: 0.24, posture: THIGH_UPRIGHT },
};

/** World-space centre and dimensions of the Swim Strokes pool, in metres. */
const SWIM_POOL: Readonly<IPoolLane> = { x: 1.2, z: 0.5, water: 1.1, length: 13, edgeWidth: 2.5, freeboard: 0.3 };

/** The sport scenes of football, basketball, gymnastics and swimming. */
export const SCENES_FIELD: readonly IScene[] = [
  scene(
    {
      id: "five-a-side",
      title: "Throw-in and goal",
      summary:
        "A throw-in is headed on and chest-trapped, and the striker scores past a diving keeper.",
      setting: "sport",
      roles: {
        ali: "winger",
        bea: "midfielder",
        cyr: "striker",
        dag: "goalkeeper",
      },
      needs: [],
    },
    "five-a-side",
    [
      person("ali", "m1", -3, -5.4, 0, [
        act("jog", { to: to(-3, 0), face: 90 }),
        act("pickUp", { prop: "ball", handle: "grip", lift: 0.15 }),
        act("look", { recruit: "trunk", target: at("bea", "face") }),
        act("gesture", {
          kind: "point",
          target: {
            kind: "point",
            frame: "world",
            at: { ...RECEIVING_MARK, y: 1.4 },
          },
        }),
        act(
          "throwIn",
          { prop: "ball", at: THROW_AT, flightDuration: THROW_FLIGHT },
          { anchor: "fs-throw" },
        ),
        act("jog", { to: to(-1.5, 1.5) }),
        act("gesture", { kind: "cheer" }),
      ]),
      // She faces between the thrower and the striker, so the nod-on turns
      // the ball through her heading.
      person("bea", "f1", 2.5, -2, 270, [
        act("jog", { to: to(0.5, -3) }),
        act("jog", { to: to(0, 0), face: 315 }),
        act("gesture", { kind: "raiseHand", hand: "left" }),
        act(
          "header",
          {
            ball: "ball",
            target: { kind: "point", at: NOD_TARGET, frame: "world" },
            // The header test's own lean and recovery spans.
            impact: 0.4,
            recovery: 0.5,
            speed: NOD_SPEED,
            lift: NOD_LIFT,
          },
          {
            anchor: "fs-header",
            sync: {
              of: "fs-throw",
              event: "stroke",
              align: "stroke",
              offset: THROW_FLIGHT,
            },
          },
        ),
        act("jog", { to: to(0.9, 2.6) }),
        act("gesture", { kind: "cheer" }),
      ]),
      person("cyr", "m2", 2, 1, 0, [
        act("jog", { to: to(2.3, 4) }),
        act("jog", { to: RECEIVING_MARK, face: 180 }),
        act("gesture", { kind: "raiseHand", hand: "left" }),
        act(
          "chestTrap",
          { ball: "ball", point: CHEST_MARK, impact: 0.28, recovery: 0.035 },
          {
            sync: {
              of: "fs-header",
              event: "stroke",
              align: "trap",
              offset: NOD_FLIGHT,
            },
          },
        ),
        act("thighTrap", THIGH_CONTROL),
        act("walk", { to: to(-0.02, 2.18), via: [to(-0.55, 2.84), to(-0.55, 2.2)], face: 0 }),
        act(
          "kickLeft",
          {
            ball: "ball",
            target: SHOT_TARGET,
            speed: SHOT.speed,
            lift: SHOT.lift,
            ...INSTEP_KICK,
          },
          { anchor: "shot" },
        ),
        act("gesture", { kind: "fistPump", count: 3, pump: FIST_PUMP }),
      ]),
      person("dag", "m1", 0, 11, 180, [
        act("gesture", { kind: "clap", count: 2 }),
        act("gesture", { kind: "point", target: at("bea", "face") }),
        // The keeper shuffles across the goal mouth half a metre at a time.
        act("sideShuffle", { travel: KEEPER_LEFT, ...SLIDE }),
        act("sideShuffle", { travel: KEEPER_RIGHT, ...SLIDE }),
        act("sideShuffle", { travel: KEEPER_RIGHT, ...SLIDE }),
        act("sideShuffle", { travel: KEEPER_LEFT, ...SLIDE }),
        act("gesture", { kind: "clap", count: 2 }),
        act("gesture", { kind: "stopPalm" }),
        act("sideShuffle", { travel: KEEPER_RIGHT, ...SLIDE }),
        act("sideShuffle", { travel: KEEPER_LEFT, ...SLIDE }),
        act("goalkeeperDiveRight", {
          feet: "both", push: 0.21, velocity: { x: 2.65, y: 1.36, z: -0.1 },
          friction: 0.55, settle: 0.62,
        }, { sync: { of: "shot", event: "stroke" } }),
        act("getUp"),
      ]),
    ],
    // The ball on the touchline before the thrower's feet; the traps carry
    // it on to the striker's.
    [object("ball", "createSphericalBall", "football", -2.55, 0)],
  ),
  scene(
    {
      id: "shoot-around",
      title: "Shoot-around",
      summary:
        "A guard passes to a forward, contests his shot at the rim and shakes her head.",
      setting: "sport",
      roles: { eli: "guard", fen: "forward" },
      needs: [],
    },
    "shoot-around",
    [
      person("eli", "f2", 0, -0.6, 0, [
        act("gesture", { kind: "clap", count: 3 }),
        act("jog", { to: to(0, 1.2), face: 0 }),
        act("pickUp", { prop: "ball", handle: "grip", lift: 0.15 }),
        act("look", { recruit: "trunk", target: at("fen", "face") }),
        act(
          "chestPass",
          {
            prop: "ball",
            at: { x: 0, y: 1.3, z: 3.45 },
            flightDuration: 0.42,
          },
          { anchor: "chest" },
        ),
        // A defensive slide: one sideways step and its follow.
        act("sideShuffle", {
          travel: { x: 0.5, y: 0, z: 0 },
          leadSeconds: 0.3,
          followSeconds: 0.3,
        }),
        act(
          "highHandContest",
          { at: { x: 0, y: 1.9, z: 4 } },
          {
            anchor: "contest",
            sync: {
              of: "chest",
              event: "stroke",
              align: "stroke",
              offset: 3.18,
            },
          },
        ),
        act("look", {
          recruit: "trunk",
          cue: "seen",
          target: {
            kind: "point",
            frame: "world",
            at: { x: 0, y: 3.05, z: -0.474 },
          },
        }),
        act("gesture", { kind: "shakeHead" }),
      ]),
      person("fen", "m1", 2.4, 5.2, 270, [
        act("jog", { to: to(1.6, 6.6) }),
        act("jog", { to: to(0, 4), face: 180 }),
        act("gesture", { kind: "raiseHand", hand: "left" }),
        act(
          "stageCatch",
          {
            partner: "chest",
            ball: "ball",
            hands: ["left", "right"],
            intercept: 0.42,
          },
          { sync: { of: "chest" } },
        ),
        // Both players' strokes use the same pass cue. The ring centre is
        // 0.151 m of clearance and half the 0.45 m opening from the board.
        act(
          "setShot",
          {
            prop: "ball",
            at: { x: 0, y: 3.05, z: -0.474 },
            flightDuration: 1.12,
          },
          {
            anchor: "basket-shot",
            sync: {
              of: "chest",
              event: "stroke",
              align: "stroke",
              offset: 3.18,
            },
          },
        ),
        act("gesture", { kind: "fistPump", count: 3, pump: FIST_PUMP }),
      ]),
    ],
    [
      object("ball", "createSphericalBall", "basketball", 0, 1.69),
      {
        ...object("hoop", "createBasketballHoop", undefined, 0, -0.85, 0, 0, {
          ring: 0.45,
          thickness: 0.013,
        }),
        fixed: true,
      },
      {
        // The pier meets the back of the board, beside the ball's path.
        ...object("hoop-pier", "createWall", "low", 0.8, -0.962, 0, 1.5, {
          height: 0.43,
          length: 3,
          thickness: 0.2,
        }),
        fixed: true,
        rotation: { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 },
      },
    ],
  ),
  scene(
    {
      id: "vault-hall",
      title: "Vault hall",
      summary:
        "One gymnast tumbles a floor line; the other vaults the box twice onto a mat.",
      setting: "sport",
      roles: { eun: "gymnast", flo: "gymnast" },
      needs: [],
      view: "side",
    },
    "vault-hall",
    [
      person("eun", "f1", -3, -3.5, 90, [
        act("gesture", { kind: "raiseHand" }),
        act("tumble", floorTumble("cartwheel", "right", -3, -3.5, 90)),
        act("tumble", floorTumble("roundOff", "right", -3, -1.89, 90)),
        act("stand", { hold: 0.3 }),
        act("tumble", floorTumble("frontHandspring", "right", -0.8, -1.89, 270)),
        act("handstand", { hold: 0.5 }),
        act("gesture", { kind: "cheer" }),
      ]),
      person("flo", "f2", -1.5, 1, 90, [
        act("gesture", { kind: "raiseHand" }),
        act("tumble", handspringVault("box", "mat")),
        act("jog", { to: to(-0.3, 2.2) }),
        act("jog", { to: to(-1.5, 1), face: 90 }),
        act("tumble", handspringVault("box", "mat")),
        act("gesture", { kind: "raiseHand" }),
      ]),
    ],
    [
      { ...object("box", "createPlyoBox", "wood", 0, 1, 90), fixed: true },
      { ...object("mat", "createExerciseMat", "gym", 1.4, 1, 90), fixed: true },
    ],
  ),
  scene(
    {
      id: "swim-strokes",
      title: "Swim strokes",
      summary:
        "Five swimmers switch between breaststroke, backstroke, crawl, treading water and floating.",
      setting: "sport",
      roles: {
        hed: "swimmer",
        ivo: "swimmer",
        jul: "swimmer",
        kip: "swimmer",
        lum: "swimmer",
      },
      needs: [],
    },
    "swim-strokes",
    [
      person("hed", "f1", -1.2, -4.5, 0, [
        act("breaststroke", { count: 6, water: SWIM_POOL.water }),
        act("treadWater", { cycles: 3, water: SWIM_POOL.water }),
        act("backstroke", { count: 3, water: SWIM_POOL.water }),
      ]),
      person("ivo", "m1", 0, 4.5, 0, [
        act("backstroke", { count: 6, water: SWIM_POOL.water }),
        act("treadWater", { cycles: 2, water: SWIM_POOL.water }),
        act("frontCrawl", { count: 3, water: SWIM_POOL.water }),
      ]),
      // A surface stroke ends immersed, so treading and floating, which
      // start immersed, follow it directly.
      person("jul", "f2", 1.2, -4.5, 0, [
        act("breaststroke", { count: 2, water: SWIM_POOL.water }),
        act("treadWater", { cycles: 2, water: SWIM_POOL.water }),
        act("floating", { cycles: 3, water: SWIM_POOL.water }),
        act("treadWater", { cycles: 2, water: SWIM_POOL.water }),
        act("breaststroke", { count: 2, water: SWIM_POOL.water }),
      ]),
      person("kip", "m2", 2.4, -4.5, 0, [
        act("frontCrawl", { count: 6, water: SWIM_POOL.water }),
        act("treadWater", { cycles: 2, water: SWIM_POOL.water }),
        act("backstroke", { count: 3, water: SWIM_POOL.water }),
      ]),
      person("lum", "f1", 3.6, -4.5, 0, [
        act("frontCrawl", { count: 2, water: SWIM_POOL.water }),
        act("treadWater", { cycles: 3, water: SWIM_POOL.water }),
        act("frontCrawl", { count: 3, water: SWIM_POOL.water }),
        act("treadWater", { cycles: 5, water: SWIM_POOL.water }),
      ]),
    ],
    [
      object(
        "water",
        "createPoolWater",
        undefined,
        SWIM_POOL.x,
        SWIM_POOL.z,
        0,
        SWIM_POOL.water,
        {
          width: 3 * SWIM_POOL.edgeWidth,
          length: SWIM_POOL.length,
        },
      ),
      ...([-1, 1] as const).flatMap(
        (end: -1 | 1): ReturnType<typeof object>[] =>
          [-1, 0, 1].map(
            (segment: number): ReturnType<typeof object> =>
              object(
                `deck-${end < 0 ? "south" : "north"}-${segment + 2}`,
                "createPoolEdge",
                "deckEdge",
                SWIM_POOL.x + segment * SWIM_POOL.edgeWidth,
                SWIM_POOL.z + (end * SWIM_POOL.length) / 2,
                end < 0 ? 0 : 180,
                SWIM_POOL.water + SWIM_POOL.freeboard,
                { width: SWIM_POOL.edgeWidth, freeboard: SWIM_POOL.freeboard },
              ),
          ),
      ),
    ],
  ),
];

interface IShotVelocity {
  speed: number;
  lift: number;
}

interface ISwingWindow {
  leadSeconds: number;
  followSeconds: number;
}

interface IPoolLane {
  x: number;
  z: number;
  water: number;
  length: number;
  edgeWidth: number;
  freeboard: number;
}
