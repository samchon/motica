import {
  AutoMovieArchetypeCar,
  type AutoMovieArchetypeDoubleScull,
  AutoMovieArchetypeDoor,
} from "@automovie/archetypes";
import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanStepMediumWater,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { ArchetypeRegistry } from "../../archetypes/ArchetypeRegistry";
import type { IPlaygroundComposition } from "../../playground/structures/IPlaygroundComposition";
import type { IScene } from "../structures/IScene";
import { SceneBuild } from "./SceneBuild";
import { SCENE_BREAKAWAY } from "./SCENE_BREAKAWAY";
import { SCENE_CLOTH_AND_ROPE } from "./SCENE_CLOTH_AND_ROPE";
import { SCENE_FINGERS } from "./SCENE_FINGERS";
import { SCENE_SHOVE_AND_TOPPLE } from "./SCENE_SHOVE_AND_TOPPLE";
import { SCENE_TUG_OF_WAR } from "./SCENE_TUG_OF_WAR";
import { TAKE_OFF } from "./TAKE_OFF";

const {
  act,
  at,
  counter,
  fitted,
  mutual,
  object,
  person,
  planned,
  scene,
  seat,
  sheathed,
  to,
}: typeof SceneBuild = SceneBuild;

/** The film second the shot rings out in the square. */
const SHOT: number = 4;

/** Where the shot rings out: a window across the square, world metres. */
const REPORT: SceneBuild.PointTarget = {
  kind: "point",
  at: { x: -7, y: 3.5, z: 6 },
  frame: "world",
};

/** The film second the rabble sees the threat at the street's end. */
const THREAT: number = 1.5;

/** The threat the rabble flees: at the street's end behind them. */
const THREAT_POINT: SceneBuild.PointTarget = {
  kind: "point",
  at: { x: 0, y: 1.6, z: -6 },
  frame: "world",
};

/**
 * One of the rabble: facing the threat, they turn and run from it at their
 * own pace after their own reaction time, glancing back at it as they go.
 *
 * @param subject The performer.
 * @param body Their body.
 * @param x Starting floor point, metres.
 * @param z Starting floor point, metres.
 * @param pace Their running pace.
 * @param via The floor points they scatter through.
 * @param end Where they stop.
 * @returns The performer.
 */
function fleeing(
  subject: string,
  body: string,
  x: number,
  z: number,
  pace: "jog" | "run" | "sprint",
  via: IAutoMovieVector3[],
  end: IAutoMovieVector3,
): SceneBuild.Performer {
  return person(subject, body, x, z, 180, [
    act("stand", { hold: 1 }),
    act(
      "run",
      { to: end, via, pace },
      {
        sync: { of: "street", event: "threat", latency: "reaction" },
        over: [
          act("look", { target: THREAT_POINT, cue: "seen", duration: 0.8 }),
        ],
      },
    ),
  ]);
}

/**
 * The carriage's route up the middle of the street, its horses' alike: a
 * trot from a standstill along +Z.
 */
const CARRIAGE_ROUTE: NonNullable<IPlaygroundComposition.IObject["trajectory"]> =
  {
    at: 0,
    cruise: 2.4,
    acceleration: 1,
    deceleration: 1,
    legs: [{ kind: "straight", length: 30 }],
  };

/** The carriage's seat, which the pedestrians watch as it nears. */
const CARRIAGE: SceneBuild.PropTarget = {
  kind: "prop",
  subject: "carriage",
  point: "seat",
};

interface IKerbPath {
  entry: IAutoMovieVector3;
  exit: IAutoMovieVector3;
}

/**
 * A pedestrian: they step aside to the kerb, watch the carriage come, walk on
 * along the kerb as it passes, and close back into the street behind it.
 *
 * @param subject The performer.
 * @param body Their body.
 * @param x Starting floor point, metres.
 * @param z Starting floor point, metres.
 * @param yaw Their heading, degrees.
 * @param aside The point at the kerb, then the point they walk to along it.
 * @param end Where they close back into the street.
 * @returns The performer.
 */
function parting(
  subject: string,
  body: string,
  x: number,
  z: number,
  yaw: number,
  aside: IKerbPath,
  end: IAutoMovieVector3,
): SceneBuild.Performer {
  return person(subject, body, x, z, yaw, [
    act("walk", { to: aside.entry }),
    act("look", { target: CARRIAGE, cue: "seen", duration: 2 }),
    act("walk", { to: end, via: [aside.exit] }),
  ]);
}

/** The pool's water height above its floor, metres: chest-deep. */
const WATER: number = 1.1;

/** The pool's water a wader walks through, with a current against them. */
const WADE: IAutoMovieMotionHumanStepMediumWater = {
  type: "water",
  depth: WATER,
  current: { x: 0, y: 0, z: -0.3 },
};

/**
 * The diving pool, world metres: its centre, three 2.5 m lanes across and
 * 10 m long, the water standing 1.35 m over the stage floor, the pool edge's
 * one depth (FR 2.3's least where starting platforms stand), and the deck
 * lip the edge's 0.3 m above it.
 */
const DIVE_POOL: Readonly<IRowingBasin> = { x: 4, z: 0, lane: 2.5, length: 10, water: 1.35, freeboard: 0.3 };

/**
 * The starting platform the diver dives from: its top level and 0.7 m over
 * the water, inside FR 2.7's 0.5 to 0.75 m, so the dive's support is level.
 */
const DIVE_BLOCK: Readonly<Record<string, number>> = {
  width: DIVE_POOL.lane,
  freeboard: DIVE_POOL.freeboard,
  platformHeight: 0.7,
  slope: 0,
};

/** The platform's top, in the pool edge's frame (lip at the origin, +Z in). */
const DIVE_TOP: IAutoMovieVector3 = ArchetypeRegistry.build("createPoolEdge", {
  kind: "startingPlatform",
  ...DIVE_BLOCK,
}).affordance("platform").frame.translation;

/**
 * A knight's armour, each piece fitted to the knight and worn on the part it
 * covers from the start: a closed helmet on the head and a cuirass over the
 * chest. A fitting takes one piece a part, so the cuirass covers the chest
 * alone, without mail beneath it.
 *
 * @param knight The wearer.
 * @returns The helmet and the cuirass.
 */
function armoured(knight: string): IPlaygroundComposition.IObject[] {
  return [
    fitted(`${knight}-helmet`, "closedHelmet", knight, "head"),
    fitted(`${knight}-cuirass`, "cuirass", knight, "chest"),
  ];
}

/**
 * The knights' feet apart at the start, metres: the sabre bout's distance,
 * out of reach until a step closes it.
 */
const KNIGHT_GAP: number = 1.55;

/** The armoured step ser closes by before his cut, metres. */
const KNIGHT_STEP: number = 0.35;

/** A car as `AutoMovieArchetypeCar.create` builds it. */
type Car = Parameters<typeof AutoMovieArchetypeCar.vehicle>[0];

function referenceCar(kind: AutoMovieArchetypeCar.Kind): Car {
  return ArchetypeRegistry.requireValue(AutoMovieArchetypeCar.create({ kind }));
}

/**
 * The van and the pickup the loading scene parks, each as a placed car with no
 * seed builds it: its class's first read model and tyre, every free dimension
 * at its band's middle. Their own affordance frames place the scene's stances
 * and marks.
 */
const VAN: Car = referenceCar("van");

/** The pickup of the loading scene, built as `VAN` is. */
const PICKUP: Car = referenceCar("pickup");

/**
 * Where the loading scene parks the van and the pickup along X, world metres,
 * each with the middle of its wheelbase on Z = 0 and its front toward +Z.
 */
const PARKED: Readonly<ITrafficEntry> = {
  van: -1.5,
  pickup: 1.5,
};

/**
 * Where an affordance of a parked car stands in the world.
 *
 * @param car The car.
 * @param x Where it is parked along X.
 * @param id The affordance.
 * @returns Its frame's origin, world metres.
 */
function parked(
  car: Car,
  x: number,
  id: AutoMovieArchetypeCar.Affordance,
): IAutoMovieVector3 {
  const at: IAutoMovieVector3 = car.affordance(id).frame.translation;
  return { x: x + at.x, y: at.y, z: at.z };
}

/**
 * A car's handle or grip a hand takes.
 *
 * @param subject The car's scene subject.
 * @param point The handle's affordance.
 * @returns The target.
 */
function carGrip(
  subject: string,
  point: AutoMovieArchetypeCar.Affordance,
): SceneBuild.PropTarget {
  return { kind: "prop", subject, point };
}

/** The van's rear-door handles, each on its own door near the middle. */
const VAN_HANDLE: Readonly<IFootPair> =
  {
    left: parked(VAN, PARKED.van, "cargoLeftDoorHandle"),
    right: parked(VAN, PARKED.van, "cargoRightDoorHandle"),
  };

/** The van's rear face: the line its rear doors hinge on. */
const VAN_REAR: number = parked(VAN, PARKED.van, "cargoLeftDoor").z;

/**
 * The loader's stance behind the van's rear face to take the case up,
 * metres: the scene's choice, behind the opened doors' free edges.
 */
const CASE_STANCE: number = 0.7;

/**
 * How far each rear door is swung out, degrees: the scene's choice, wide
 * enough to carry a case between the two leaves.
 */
const REAR_DOOR_SWING: number = 60;

/** Center the working arm on the actual hinge arc's chord from the clear side. */
const VAN_OPEN: Car = ArchetypeRegistry.requireValue(VAN.articulate({
  cargoLeftDoor: REAR_DOOR_SWING,
  cargoRightDoor: REAR_DOOR_SWING,
}));
const VAN_STANCE = {
  left: vanDoorStance("left", "cargoLeftDoorHandle"),
  right: vanDoorStance("right", "cargoRightDoorHandle"),
};

function vanDoorStance(
  side: "left" | "right",
  handle: "cargoLeftDoorHandle" | "cargoRightDoorHandle",
): ITurnPlacement {
  const closed = VAN_HANDLE[side];
  const open = parked(VAN_OPEN, PARKED.van, handle);
  const along = AutoMovieEngineVector3.normalize(AutoMovieEngineVector3.subtract(open, closed));
  const sign = side === "left" ? 1 : -1;
  const inward: IAutoMovieVector3 = { x: sign * along.z, y: 0, z: -sign * along.x };
  const middle = AutoMovieEngineVector3.addScaled(closed, AutoMovieEngineVector3.subtract(open, closed), 0.5);
  // Author a quarter metre of clearance and put the working shoulder on the chord's middle.
  const mark = AutoMovieEngineVector3.addScaled(AutoMovieEngineVector3.addScaled(middle, inward, 0.25), along, -0.18);
  return { x: mark.x, z: mark.z, yaw: Math.atan2(-inward.x, -inward.z) / AutoMovieEngineQuaternion.DEG2RAD };
}

/**
 * A bag on the floor where a standing hand picks it up: beside the right foot
 * and a little ahead, its handle along the heading, as the porter's cases
 * stand (`SCENES_LABOUR`), metres to the right and ahead.
 */
const AT_HAND: Readonly<IRacketStance> = {
  side: 0.3,
  ahead: 0.35,
};

/**
 * The loader's stance behind the van's rear face to set the case on the cargo
 * floor, and the case's place in from the floor's rear edge, metres: the
 * scene's choice, the case set where a slight lean reaches.
 */
const VAN_LOAD: Readonly<IVaultPlacement> = {
  stance: 0.3,
  inside: 0.25,
};

/** The pickup's tailgate hinge along its foot, at the bed floor. */
const TAILGATE: IAutoMovieVector3 = parked(PICKUP, PARKED.pickup, "tailgate");

/** The pickup tailgate's grip at its top edge, shut. */
const TAILGATE_GRIP: IAutoMovieVector3 = parked(
  PICKUP,
  PARKED.pickup,
  "tailgateGrip",
);

/** How far the tailgate reaches behind the pickup lowered level, metres. */
const TAILGATE_LENGTH: number = TAILGATE_GRIP.y - TAILGATE.y;

/**
 * The tailgate's top face lowered level, world metres: half its thickness (the
 * grip's aperture) above its hinge.
 */
const TAILGATE_TOP: number =
  TAILGATE.y + PICKUP.affordance("tailgateGrip").aperture! / 2;

/**
 * The tailgate opener's clearance behind the lowered tailgate's end, metres:
 * the scene's choice, a body's half-depth and a little room, so the tailgate
 * comes down clear of the opener.
 */
const TAILGATE_CLEAR: number = 0.125;

/** The tailgate opener's stance behind the pickup, world metres along Z. */
const TAILGATE_STANCE: number =
  TAILGATE_GRIP.z - TAILGATE_LENGTH - TAILGATE_CLEAR;

/** Turn the free left shoulder toward the closed grip from the stance. */
const TAILGATE_HEADING: number = -10;

/**
 * The walk the tailgate opener carries the toolbox to the pickup over,
 * metres: the scene's choice.
 */
const TOOLBOX_CARRY: number = 1.2;

/** The van's bonnet grip at its leading edge, shut. */
const BONNET_GRIP: IAutoMovieVector3 = parked(VAN, PARKED.van, "bonnetGrip");

/**
 * The bonnet opener's stance ahead of the van's front, metres: the scene's
 * choice, the shut lid's edge within the stooping arm and the raised one
 * within reach overhead.
 */
const BONNET_STANCE: number = 0.4;

/**
 * Turn to the report, after the performer's own drawn reaction time.
 *
 * @returns The look, synced to the square's `shot` cue.
 */
function heard(): SceneBuild.Action {
  return act(
    "look",
    { target: REPORT, cue: "signal", duration: 2 },
    { sync: { of: "square", event: "shot", latency: "reaction" } },
  );
}

/**
 * The scenes the follow-up programme (#3503) composed or plans. A planned
 * record waits on the open issues that file the commands it needs, which
 * #4752 removed and no shipped template or composition covers (campaign
 * #4948). Each becomes a composed record when its commands land.
 */
export const SCENES_PLANNED: readonly IScene[] = [
  planned(
    {
      id: "line-volley",
      title: "Line volley, elite against militia",
      summary:
        "A battalion marches in step to the drum, halts, makes ready, presents and fires: tight for the elite, ragged for the militia, five misfires chosen by the seed.",
      setting: "troops",
      needs: [4949],
    },
    {
      cast: "120 soldiers, an officer and a drummer; muskets",
      pieces:
        "ensemble, line formation, drum cadence, command track with drawn latency, make ready, present, fire",
    },
  ),
  planned(
    {
      id: "column-to-square",
      title: "Column deploys, square forms",
      summary:
        "A column deploys into line, the farther companies stepping off first; then it forms a square against cavalry with the front rank kneeling.",
      setting: "troops",
      needs: [4949],
    },
    {
      cast: "a battalion",
      pieces:
        "manoeuvres deploy and square, a kneeling front rank, presenting outward",
    },
  ),
  scene(
    {
      id: "mob",
      title: "A mob running ragged",
      summary:
        "A rabble scatters from a threat through a street, each at their own speed and start, glancing back.",
      setting: "troops",
      roles: {
        ari: "rioter",
        bo: "rioter",
        cy: "rioter",
        di: "rioter",
        ed: "rioter",
        flo: "rioter",
      },
      needs: [],
      view: "top",
    },
    "mob",
    [
      fleeing("ari", "m1", -1.2, -1, "sprint", [to(-2.6, 3), to(-3, 6)], to(-3.2, 10)),
      fleeing("bo", "f1", 0, -1.4, "run", [to(0.8, 3.4), to(0.4, 6.5)], to(1.2, 9.6)),
      fleeing("cy", "m2", 1.1, -0.8, "jog", [to(2.4, 2.6), to(2.8, 5.4)], to(3.2, 8.4)),
      fleeing("di", "f2", -0.4, -0.2, "run", [to(-1.4, 3.8), to(-0.6, 7)], to(-1.6, 10.4)),
      fleeing("ed", "m1", 0.6, 0.4, "sprint", [to(1.6, 4.4), to(1.4, 7.6)], to(2.4, 11)),
      fleeing("flo", "f1", -1.8, 0.2, "jog", [to(-3, 3.2), to(-3.4, 5.8)], to(-2.8, 8.6)),
    ],
    [],
    [],
    [],
    { street: [{ name: "threat", seconds: THREAT }] },
  ),
  scene(
    {
      id: "street-carriage",
      title: "Street parting around a carriage",
      summary:
        "Two flows of pedestrians, many in twos and threes, part around a horse-drawn carriage and close behind it, turning their heads as it nears.",
      setting: "street",
      roles: {
        ann: "pedestrian",
        bea: "pedestrian",
        col: "pedestrian",
        dan: "pedestrian",
        eva: "pedestrian",
        fin: "pedestrian",
        gil: "pedestrian",
      },
      needs: [],
      view: "top",
    },
    "street-carriage",
    [
      // The flow walking toward the carriage: a pair and a walker alone.
      parting("ann", "f1", 0.3, 8, 180, { entry: to(2.3, 3), exit: to(2.3, -1.5) }, to(0.4, -5)),
      parting("bea", "m1", 0.9, 8.3, 180, { entry: to(2.9, 3.2), exit: to(2.9, -1.3) }, to(1, -4.8)),
      parting("col", "m2", -0.2, 10, 180, { entry: to(-2.3, 4.4), exit: to(-2.3, -0.6) }, to(-0.3, -4)),
      // The flow walking ahead of it: a three and a walker alone.
      parting("dan", "f2", -0.6, -6, 0, { entry: to(-2.4, -1.4), exit: to(-2.4, 5) }, to(-0.6, 8.5)),
      parting("eva", "f1", -1.2, -6.3, 0, { entry: to(-3, -1.6), exit: to(-3, 4.8) }, to(-1.2, 8.2)),
      parting("fin", "m1", 0, -6.4, 0, { entry: to(-1.8, -1.6), exit: to(-1.8, 4.6) }, to(0, 8)),
      parting("gil", "m2", 0.8, -4.6, 0, { entry: to(2.4, -0.4), exit: to(2.4, 5.4) }, to(0.8, 8.6)),
    ],
    [
      { ...object("carriage", "createCarriage", undefined, 0, -16), trajectory: CARRIAGE_ROUTE },
      { ...object("near-horse", "createHorse", undefined, 0.6, -12.6), trajectory: CARRIAGE_ROUTE },
      { ...object("off-horse", "createHorse", undefined, -0.6, -12.6), trajectory: CARRIAGE_ROUTE },
    ],
  ),
  scene(
    {
      id: "shot-in-square",
      title: "A shot in a square",
      summary:
        "A shot rings out in a crowded square and every member turns to it after their own reaction time.",
      setting: "street",
      roles: {
        ada: "passer-by",
        ben: "passer-by",
        cal: "passer-by",
        dee: "passer-by",
        eli: "passer-by",
        fay: "passer-by",
        gus: "passer-by",
        hal: "passer-by",
      },
      needs: [],
      view: "top",
    },
    "shot-in-square",
    [
      person("ada", "f1", -2, -1, 0, [
        act("walk", { to: to(-2, 1.4) }),
        act("stand", { hold: 0.5 }),
        heard(),
      ]),
      person("ben", "m1", 0.4, -0.6, 300, [act("stand", { hold: 1 }), heard()]),
      person("cal", "m2", -0.5, 0.4, 120, [act("stand", { hold: 1 }), heard()]),
      person("dee", "f2", 1.6, 1.4, 200, [
        act("checkWatch"),
        act("stand", { hold: 0.5 }),
        heard(),
      ]),
      person("eli", "m1", 2.6, -1.8, 0, [
        act("walk", { to: to(2.6, 0.6), pace: "slow" }),
        heard(),
      ]),
      person("fay", "f1", -1.2, 2.6, 160, [act("stand", { hold: 1 }), heard()]),
      person("gus", "m2", 1.2, -2.4, 30, [act("stand", { hold: 1 }), heard()]),
      person("hal", "f2", -2.8, -2.6, 70, [
        act("walk", { to: to(-0.8, -2.2), pace: "slow" }),
        heard(),
      ]),
    ],
    [],
    [],
    [],
    { square: [{ name: "shot", seconds: SHOT }] },
  ),
  planned(
    {
      id: "mounted-archery",
      title: "Mounted archery",
      summary:
        "A rider at a canter takes an arrow from the quiver, nocks, draws and looses; the arrow flies and strikes a target.",
      setting: "ride",
      needs: [4950],
    },
    {
      cast: "a rider; a horse, a horse bow, a quiver, arrows, a target",
      pieces: "nock, draw and loose over the ride, the arrow's flight and hit",
    },
  ),
  planned(
    {
      id: "cannon-crew",
      title: "Cannon crew",
      summary:
        "A crew sponges, loads, rams, primes, points and fires a field gun; the carriage recoils and the ball bounces through a column.",
      setting: "troops",
      needs: [4952],
    },
    {
      cast: "a gun crew; a field gun, its tools, round shot, a limber and horses",
      pieces:
        "sponge, load, ram, prime, point and fire as rows of a mutual join synchronised by cues; recoil on the carriage's track",
    },
  ),
  scene(
    {
      id: "saloon-gunfight",
      title: "Saloon gunfight",
      summary:
        "A gunman takes a revolver off a table, brings it up and fires once; the man at the bar, hit, goes down away from the shot.",
      setting: "combat",
      roles: { cly: "gunman", dex: "drinker" },
      needs: [],
      view: "side",
    },
    "saloon-gunfight",
    [
      // The revolver fires double-action: cocking its hammer first waits on
      // #4953, and a stray shot breaking a bottle on #4956.
      person("cly", "m1", 0, 0, 0, [
        act("draw", { prop: "revolver" }),
        act("present", {
          gun: "revolver",
          carriage: "highReady",
          target: at("dex", "sternum"),
        }),
        act("present", { gun: "revolver", target: at("dex", "sternum") }),
        act(
          "fire",
          { gun: "revolver", target: at("dex", "sternum") },
          { anchor: "sg-shot" },
        ),
      ]),
      // He goes down at the shot's break, his back falling away from it.
      person("dex", "m2", 0, 5, 180, [
        act("stand", { hold: 1 }),
        act(
          "knockdown",
          { target: at("cly", "sternum"), hold: 1.5 },
          { sync: { of: "sg-shot", event: "break" } },
        ),
      ]),
    ],
    [
      ...counter("table", "revolver", "createHandgun", "revolver", 0, 0),
      // The bar runs along his left, clear of the floor he falls back onto.
      object("bar", "createTable", "counter", -1.1, 5, 90),
    ],
  ),
  planned(
    {
      id: "siege",
      title: "Siege",
      summary:
        "A trebuchet looses a stone against a wall that breaks; on the wall, crossbowmen span with stirrup and cranequin and shoot.",
      setting: "troops",
      needs: [4951, 4956],
    },
    {
      cast: "a trebuchet crew and crossbowmen; a trebuchet, crossbows, a wall",
      pieces:
        "the arm's own track, spanning and shooting as rows, a wall breaking",
    },
  ),
  planned(
    {
      id: "chariot",
      title: "Chariot archer",
      summary:
        "A charioteer drives two horses while an archer beside him draws and looses in the chariot's moving frame.",
      setting: "ride",
      needs: [4950],
    },
    {
      cast: "a driver and an archer; a chariot and two horses",
      pieces:
        "an assembly towed by a harness, a draw and loose aimed in the support's frame",
    },
  ),
  rowing(),
  planned(
    {
      id: "throwing-weapons",
      title: "Throwing weapons",
      summary:
        "A javelin, a spear, a knife, a grenade, a stone and a sling, each thrown and flying to its mark.",
      setting: "combat",
      needs: [4955],
    },
    {
      cast: "four throwers; a javelin, a spear, a knife, a grenade, a stone, a sling",
      pieces: "throws that launch a prop, and its flight",
    },
  ),
  SCENE_BREAKAWAY,
  scene(
    {
      id: "knights",
      title: "Knights",
      summary:
        "Two knights in helmets and cuirasses fight with longswords.",
      setting: "combat",
      roles: { ser: "knight", tor: "knight" },
      needs: [],
      view: "side",
    },
    "knights",
    [
      person("ser", "m2", 0, 0, 0, [
        act("pickUp", {
          prop: "swordS",
          handle: "grip",
          use: SceneBuild.BLADE_USE,
        }),
        act("enGarde", { blade: "swordS", duration: 1 }),
        // The knights stand out of distance; ser closes in armour before the
        // cut, as the sabre bout's fencer steps in before his.
        act("stageBladeFootwork", {
          style: "armoured",
          direction: "forward",
          distance: KNIGHT_STEP,
        }),
        act(
          "strikeCut",
          {
            blade: "swordS",
            target: at("tor", "crown"),
            outcome: "parried",
            advance: "step",
          },
          { anchor: "kn-head" },
        ),
        act("enGarde", { blade: "swordS", duration: 0.6 }),
        act(
          "parry",
          { blade: "swordS", line: "highOutside" },
          { anchor: "kn-close" },
        ),
        act(
          "riposte",
          { blade: "swordS", target: at("tor", "chestRight") },
          { anchor: "kn-touch" },
        ),
        act("enGarde", { blade: "swordS", duration: 1.5 }),
      ]),
      person("tor", "m1", 0, KNIGHT_GAP, 180, [
        act("pickUp", {
          prop: "swordT",
          handle: "grip",
          use: SceneBuild.BLADE_USE,
        }),
        act("enGarde", { blade: "swordT", duration: 1 }),
        act(
          "parry",
          { blade: "swordT", against: "kn-head" },
          { sync: { of: "kn-head", align: "stroke" } },
        ),
        act(
          "lunge",
          {
            blade: "swordT",
            target: at("ser", "chestRight"),
            outcome: "parried",
          },
          { sync: { of: "kn-close", event: "stroke", align: "stroke" } },
        ),
        act(
          "flinch",
          { target: at("ser", "palmRight"), intensity: 0.6 },
          { sync: { of: "kn-touch" } },
        ),
        act("enGarde", { blade: "swordT", duration: 1.5 }),
      ]),
    ],
    [
      sheathed("swordS", "longsword", "ser", "left"),
      sheathed("swordT", "longsword", "tor", "left"),
      ...armoured("ser"),
      ...armoured("tor"),
    ],
  ),
  dinner(),
  scene(
    {
      id: "dog-and-ox",
      title: "Dog walker and ox cart",
      summary:
        "A walker with a dog on a lead, and an ox drawing a cart behind its driver.",
      setting: "ride",
      roles: { walker: "dog walker", driver: "cart driver" },
      needs: [],
      view: "three-quarter",
    },
    "dog-and-ox",
    [
      person("walker", "f2", -0.38, 0, 0, [
        act("walk", { to: to(-0.38, 2.25), pace: "slow", unevenness: 0 }, {
          over: [act("leadAnimal", { on: "dog", hand: "right", duration: 2.2, transition: 0.24 })],
        }),
      ]),
      person("driver", "m1", 2.9, 0.62, 0, [
        act("walk", { to: to(2.9, 3.3), pace: "slow" }),
        act("look", { target: { kind: "prop", subject: "ox", point: "head" }, duration: 1 }),
      ]),
    ],
    [
      {
        ...object("dog", "createDog", undefined, -1, -0.25, 0, 0, {
          mass: 22,
          collar: { width: 0.02, thickness: 0.003, leadLength: 0.6, leadRadius: 0.004 },
        }),
        trajectory: {
          cruise: 0.78, startSpeed: 0.78, endSpeed: 0.78,
          legs: [{ kind: "straight", length: 2.35 }],
        },
      },
      {
        ...object("ox", "createOx", undefined, 2.4, -0.5, 0, 0, {
          mass: 300,
          equipment: { yoke: {
            width: 0.8, radius: 0.04, neckAt: 0.28, clearance: 0.01,
            hook: { radius: 0.01, opening: 0.06, depth: 0.05 },
          } },
        }),
        trajectory: {
          cruise: 0.78, startSpeed: 0.78, endSpeed: 0.78,
          legs: [{ kind: "straight", length: 2.7 }],
        },
      },
      { ...object("ox-cart", "createCart", "cart", 2.4, -2.5), tow: { leader: "ox", site: "hitch" } },
    ],
  ),
  scene(
    {
      id: "van-and-pickup",
      title: "Van and pickup",
      summary:
        "One loader swings a van's rear doors open and sets a case on its cargo floor, another drops a pickup's tailgate and sets a toolbox on it, and a third lifts the van's bonnet.",
      setting: "ride",
      roles: { ann: "loader", ben: "loader", cal: "mechanic" },
      needs: [],
    },
    "van-and-pickup",
    [
      // She opens the two doors from the center side of their swing, then
      // steps back to the case and takes it to the cargo floor.
      person(
        "ann",
        "f1",
        VAN_STANCE.right.x,
        VAN_STANCE.right.z,
        VAN_STANCE.right.yaw,
        [
          act("operate", {
            hand: "right",
            kind: {
              kind: "hinge",
              at: carGrip("van", "cargoRightDoorHandle"),
              swing: REAR_DOOR_SWING,
            },
          }),
          act("walk", {
            to: to(VAN_STANCE.left.x, VAN_STANCE.left.z),
            face: VAN_STANCE.left.yaw,
          }),
          act("operate", {
            hand: "left",
            kind: {
              kind: "hinge",
              at: carGrip("van", "cargoLeftDoorHandle"),
              swing: REAR_DOOR_SWING,
            },
          }),
          act("walk", {
            to: to(VAN_HANDLE.right.x, VAN_REAR - CASE_STANCE),
            face: 0,
          }),
          act("pickUp", { prop: "case", handle: "handle", hand: "right" }),
          act("walk", {
            to: to(PARKED.van, VAN_REAR - VAN_LOAD.stance),
            face: 0,
          }),
          act("putDown", {
            prop: "case",
            to: {
              x: PARKED.van,
              y: parked(VAN, PARKED.van, "cargo").y,
              z: VAN_REAR + VAN_LOAD.inside,
            },
          }),
        ],
      ),
      // He carries the toolbox up in his right hand, drops the tailgate level
      // with his left and sets the toolbox on its middle.
      person(
        "ben",
        "m2",
        TAILGATE_GRIP.x,
        TAILGATE_STANCE - TOOLBOX_CARRY,
        0,
        [
          act("pickUp", { prop: "toolbox", handle: "handle", hand: "right" }),
          act("walk", {
            to: to(TAILGATE_GRIP.x, TAILGATE_STANCE),
            face: TAILGATE_HEADING,
          }),
          act("operate", {
            hand: "left",
            kind: {
              kind: "hinge",
              at: carGrip("pickup", "tailgateGrip"),
              swing: PICKUP.affordance("tailgate").travel!,
            },
          }),
          act("putDown", {
            prop: "toolbox",
            to: {
              x: TAILGATE_GRIP.x,
              y: TAILGATE_TOP,
              z: TAILGATE_GRIP.z - TAILGATE_LENGTH / 2,
            },
          }),
        ],
      ),
      // He lifts the bonnet by its leading edge to its full opening, where
      // its hinge springs hold it.
      person("cal", "m1", BONNET_GRIP.x, BONNET_GRIP.z + BONNET_STANCE, 180, [
        act("operate", {
          kind: {
            kind: "hinge",
            at: carGrip("van", "bonnetGrip"),
            swing: VAN.affordance("bonnet").travel!,
          },
        }),
        act("stand", { hold: 1 }),
      ]),
    ],
    [
      object("van", "createCar", "van", PARKED.van, 0),
      object("pickup", "createCar", "pickup", PARKED.pickup, 0),
      // Each bag stands at its loader's right foot where the pickUp starts;
      // the case stands low enough for the van's doors to swing over it.
      object(
        "case",
        "createBag",
        "briefcase",
        VAN_HANDLE.right.x - AT_HAND.side,
        VAN_REAR - CASE_STANCE + AT_HAND.ahead,
        90,
      ),
      object(
        "toolbox",
        "createBag",
        "toolbox",
        TAILGATE_GRIP.x - AT_HAND.side,
        TAILGATE_STANCE - TOOLBOX_CARRY + AT_HAND.ahead,
        90,
      ),
    ],
  ),
  SCENE_SHOVE_AND_TOPPLE,
  scene(
    {
      id: "swimming",
      title: "Swimming in water",
      summary:
        "Two swimmers wade out against the current into chest-deep water and swim breaststroke, and a third treads water and floats.",
      setting: "sport",
      roles: { ula: "swimmer", vic: "swimmer", wes: "swimmer" },
      needs: [],
    },
    "swimming",
    [
      person("ula", "f1", -1, -4, 0, [
        act("mediumWalk", { to: to(-1, -1), medium: [WADE] }),
        act("breaststroke", { count: 4, water: WATER }),
        act("floating", { cycles: 2, water: WATER }),
      ]),
      person("vic", "m1", 0.6, 0, 0, [
        act("treadWater", { cycles: 2, water: WATER }),
        act("floating", { cycles: 3, water: WATER }),
        act("treadWater", { cycles: 1, water: WATER }),
      ]),
      person("wes", "m2", 2.2, -4.5, 0, [
        act("mediumWalk", { to: to(2.2, -1.5), medium: [WADE] }),
        act("breaststroke", { count: 5, water: WATER }),
      ]),
    ],
    [
      object("water", "createPoolWater", undefined, 0.6, 1, 0, WATER, {
        width: 6,
        length: 14,
      }),
    ],
  ),
  heavyHaul(),
  scene(
    {
      id: "diving",
      title: "Diving and twisting",
      summary:
        "One diver drills a twisting back salto and a tour en l'air on the poolside floor; the other dives from a starting platform into the pool.",
      setting: "sport",
      roles: { tia: "diver", ugo: "diver" },
      needs: [],
      view: "side",
    },
    "diving",
    [
      // Dryland: each turn is in place, from standing. The 0.9 m and 0.5 m
      // rises are the scene's choice, a layout's and a dancer's jump.
      person("ugo", "m2", DIVE_POOL.x - 2 * DIVE_POOL.lane - 1, DIVE_POOL.z, 90, [
        act("stand", { hold: 0.6 }),
        act("salto", {
          apex: 0.9,
          push: TAKE_OFF.push,
          depth: 90,
          somersaults: -1,
          twists: 1,
          shape: "straight",
        }),
        act("land", { recover: TAKE_OFF.recover }),
        act("stand", { hold: 0.8 }),
        act("salto", {
          apex: 0.5,
          push: TAKE_OFF.push,
          somersaults: 0,
          twists: 2,
          shape: "straight",
        }),
        act("land", { recover: TAKE_OFF.recover }),
      ]),
      // On the starting platform's top, diving 2.5 m out. The rise, entry
      // shape, line-up and stop are the dive test's.
      {
        ...person(
          "tia",
          "f1",
          DIVE_POOL.x + DIVE_TOP.x,
          DIVE_POOL.z - DIVE_POOL.length / 2 + DIVE_TOP.z,
          0,
          [
            act("stand", { hold: 1.2 }),
            act("dive", {
              support: { kind: "prop", subject: "block" },
              water: DIVE_POOL.water,
              to: {
                type: "world",
                transform: {
                  position: {
                    x: DIVE_POOL.x + DIVE_TOP.x,
                    y: DIVE_POOL.water,
                    z: DIVE_POOL.z - DIVE_POOL.length / 2 + DIVE_TOP.z + 2.5,
                  },
                  rotation: { x: 0, y: 0, z: 0, w: 1 },
                },
              },
              apex: 0.6,
              push: TAKE_OFF.push,
              shape: {
                pitch: 180,
                joints: {
                  leftUpperArm: [180, 0, 0],
                  rightUpperArm: [180, 0, 0],
                },
              },
              lineup: 0.15,
              stop: 0.8,
            }),
          ],
        ),
        y: DIVE_POOL.water + DIVE_POOL.freeboard + DIVE_TOP.y,
      },
    ],
    [
      object(
        "water",
        "createPoolWater",
        undefined,
        DIVE_POOL.x,
        DIVE_POOL.z,
        0,
        DIVE_POOL.water,
        { width: 3 * DIVE_POOL.lane, length: DIVE_POOL.length },
      ),
      ...([-1, 1] as const).flatMap(
        (end: -1 | 1): ReturnType<typeof object>[] =>
          [-1, 0, 1].map(
            (lane: number): ReturnType<typeof object> => {
              const block: boolean = end < 0 && lane === 0;
              return object(
                block ? "block" : `deck-${end < 0 ? "south" : "north"}-${lane + 2}`,
                "createPoolEdge",
                block ? "startingPlatform" : "deckEdge",
                DIVE_POOL.x + lane * DIVE_POOL.lane,
                DIVE_POOL.z + (end * DIVE_POOL.length) / 2,
                end < 0 ? 0 : 180,
                DIVE_POOL.water + DIVE_POOL.freeboard,
                block
                  ? DIVE_BLOCK
                  : { width: DIVE_POOL.lane, freeboard: DIVE_POOL.freeboard },
              );
            },
          ),
      ),
    ],
  ),
  scene(
    {
      id: "parkour",
      title: "Parkour",
      summary:
        "Two runners drill a low vault, a ledge scramble, a floor recovery and a ladder climb.",
      setting: "sport",
      roles: { ren: "runner", sol: "runner" },
      needs: [],
    },
    "parkour",
    [
      person("ren", "m1", -1.5, 0, 0, [
        act("parkourVault", {
          kind: "vault",
          over: { prop: "vault", point: "top" },
          hand: "right",
        }),
        act("walk", { to: to(-1.5, 2.34), face: 0 }),
        act("scramble", {
          on: { kind: "prop", subject: "ledge", point: "front" },
        }),
      ]),
      person("sol", "m2", 1.5, -1.5, 0, [
        act("lieDown", { kind: "prone", hold: 0.4 }),
        act("getUp"),
        act("walk", { to: to(1.5, 2.25), face: 0 }),
        act("climbLadder", {
          ladder: "rails",
          rungs: 1,
          grips: "rails",
          seconds: 8,
        }),
      ]),
    ],
    [
      { ...object("vault", "createTable", "coffee", -1.5, 0.65), fixed: true },
      { ...object("ledge", "createTable", "coffee", -1.5, 2.95, 180), fixed: true },
      {
        ...object("rails", "createLadder", "fixed", 1.5, 2.6, 180, 0, {
          rungs: 5,
          spacing: 0.3,
          width: 0.41,
          rungDiameter: 0.03,
        }),
        fixed: true,
      },
      { ...object("backstop", "createWall", "full", 1.5, 3), fixed: true },
    ],
  ),
  scene(
    {
      id: "lifts-and-carries",
      title: "Lifts and carries",
      summary:
        "A dance lift, a fireman's carry lifted in, a hand to help someone up, a support walk.",
      setting: "partner",
      roles: {
        ama: "dancer",
        ben: "dancer",
        cid: "firefighter",
        dot: "casualty",
        eve: "helper",
        fox: "fallen walker",
        gia: "helper",
        hux: "helper",
        ivo: "injured walker",
      },
      needs: [],
    },
    "lifts-and-carries",
    [
      person("ama", "f1", -4.5, 0.55, 180, [act("stand", { hold: 0.5 })]),
      person("ben", "m2", -4.5, 0, 0, [act("stand", { hold: 0.5 })]),
      person("cid", "m2", -1.5, 0, 0, [act("stand", { hold: 0.5 })]),
      person("dot", "f2", -1.5, 0.55, 180, [act("stand", { hold: 0.5 })]),
      person("eve", "f1", 1.5, -0.2, 0, [act("stand", { hold: 0.5 })]),
      person("fox", "m1", 1.5, 0.6, 0, [act("lieDown")]),
      // The helper's right ribs meet the walker's left, the second helper's
      // left ribs his right: facing +Z, the helper stands on his +X side.
      person("gia", "f2", 5, 0, 0, [act("stand", { hold: 0.5 })]),
      person("hux", "m1", 4, 0, 0, [act("stand", { hold: 0.5 })]),
      person("ivo", "m2", 4.5, 0, 0, [act("stand", { hold: 0.5 })]),
    ],
    [],
    [
      mutual({
        name: "carry",
        cast: { bearer: "ben", borne: "ama" },
        params: { carry: "waistLift", hold: 4, lift: 1, setDown: 1 },
      }),
      mutual({
        name: "carry",
        cast: { bearer: "cid", borne: "dot" },
        params: { carry: "overShoulder", hold: 5, lift: 1.5 },
      }),
      mutual({ name: "helpUp", cast: { helper: "eve", helped: "fox" } }),
      mutual({
        name: "supportWalk",
        cast: { helper: "gia", second: "hux", helped: "ivo" },
        params: { duration: 4 },
      }),
    ],
  ),
  scene(
    {
      id: "grappling",
      title: "Grappling rehearsal",
      summary:
        "Two actors rehearse matched reaction cues. Each turns, crouches or settles to the floor on their own mark.",
      setting: "partner",
      roles: { ari: "actor", bez: "actor" },
      needs: [4942],
    },
    "grappling-rehearsal",
    [
      person("ari", "m1", -1.45, 0, 20, [act("stand", { hold: 0.4, sway: 0 })]),
      person("bez", "m2", 1.45, 0, -20, [act("stand", { hold: 0.4, sway: 0 })]),
    ],
    [],
    [
      mutual({ name: "grappling", cast: { initiator: "ari", receiver: "bez" }, params: {
        kind: "singleLeg", outcome: "denied", blocking: { initiator: "hold", receiver: "turn" },
      }}),
      mutual({ name: "grappling", cast: { initiator: "ari", receiver: "bez" }, params: {
        kind: "seoiNage", outcome: "complete", blocking: { initiator: "crouch", receiver: "side" },
      }}),
    ],
  ),
  SCENE_TUG_OF_WAR,
  SCENE_FINGERS,
  SCENE_CLOTH_AND_ROPE,
];

/** Two workers hand off a loaded cart and use the crate skid and door. */
function heavyHaul(): IScene {
  const load = 12;
  const cargo = ArchetypeRegistry.build("createBox", { load });
  const trolley = ArchetypeRegistry.build("createCart", { kind: "trolley" });
  // Use the upper end of the door model's mass and opening force bands.
  const doorParams = { mass: 45, force: 22.2 };
  const door = ArchetypeRegistry.requireValue(
    AutoMovieArchetypeDoor.create({ kind: "hinged", ...doorParams }),
  );
  const resistance = ArchetypeRegistry.requireValue(AutoMovieArchetypeDoor.hingeResistance(door));
  const handle = door.affordance("pull").frame.translation;
  const doorX = -2.65;
  const doorZ = 2.9;
  const rotation = { x: 0, y: 0, z: 0, w: 1 };
  const handles = [
    { side: "left", site: "leftHandle" },
    { side: "right", site: "rightHandle" },
  ] as const;
  function push(z: number) {
    return {
      carrier: "cart",
      handles,
      resistance: { type: "weight", coefficient: 0.02, load: trolley.dimensions.mass! + cargo.dimensions.mass! + load } as const,
      arrival: { position: to(0, z), rotation },
    };
  }
  const mount = (prop: string, point: string) => ({
    prop, point, offset: { position: to(0, 0), rotation },
  });
  return scene(
    {
      id: "heavy-push",
      title: "Moving a loaded cart",
      summary: "Two workers take turns at a loaded trolley. One drags a crated load on a skid while the other pulls open a hinged door.",
      setting: "work",
      roles: { ivy: "worker", mel: "worker" },
      needs: [],
    },
    "cart-and-cargo",
    [
      person("ivy", "f1", 0, -0.92, 0, [
        act("approachCart", { cart: "cart" }),
        act("pushCart", push(0.82), { anchor: "cart-first" }),
        act("walk", { to: to(2.05, 0), face: 0 }),
        act("stand", { hold: 0.2, sway: 0 }, { anchor: "cart-clear" }),
        act("pushPull", { prop: "skid", way: "drag", left: "right", right: "left", load: "light", to: to(2.05, 1.3) }, { anchor: "crate-drag" }),
      ]),
      person("mel", "m1", -1.25, 0.05, 90, [
        act("stand", { hold: 0.4, sway: 0 }),
        act("walk", { to: to(0, 0), face: 0 }, { sync: { of: "cart-clear", event: "start" } }),
        act("approachCart", { cart: "cart" }),
        act("pushCart", push(1.62), { anchor: "cart-second" }),
        act("walk", { to: to(doorX + handle.x - 0.17, doorZ + handle.z + 0.37), face: 180 }),
        act("operate", {
          kind: {
            kind: "hinge",
            at: { kind: "prop", subject: "door", point: "pull" },
            swing: 20,
            // Mel's authored pull budget in newtons.
            load: { ...resistance, maxForce: 35 },
          },
        }, { anchor: "door-hinge" }),
      ]),
    ],
    [
      object("cart", "createCart", "trolley", 0, 0),
      { ...object("cart-crate", "createBox", undefined, 0, 0, 0, 0, { load }), mounted: mount("cart", "load") },
      object("skid", "createSled", undefined, 2.05, -0.08, 180, 0, { model: "Slice", spacing: 0.45 }),
      { ...object("skid-crate", "createBox", undefined, 2.05, -0.08), mounted: mount("skid", "deck") },
      { ...object("door", "createDoor", "hinged", doorX, doorZ, 0, 0, doorParams), fixed: true },
    ],
  );
}

/** Two separately supported rowers ride the same hull and stroke. */
function rowing(): IScene {
  const scull: IPlaygroundComposition.IObject = {
    ...object("scull", "createDoubleScull", undefined, 0, 0),
    trajectory: {
      legs: [{ kind: "straight", length: 12 }],
      cruise: 1.3,
      acceleration: 0.3,
      deceleration: 0.3,
      water: "swell",
      row: {
        stroke: 2.4,
        driveEnd: 0.7,
        recoveryStart: 0.25,
        bladeClearance: 0.04,
      },
    },
  };
  const staged: IScene = scene(
    {
      id: "rowing",
      title: "Rowing on a swell",
      summary: "Two rowers pull a double scull across a seeded swell.",
      setting: "ride",
      roles: { bow: "bow rower", stroke: "stroke rower" },
      needs: [],
    },
    "rowing",
    [
      rower("bow", "m1", 0.36),
      rower("stroke", "m2", -1.43),
    ],
    [scull, object("swell", "createPoolWater", undefined, 0, 6, 0, 0, {
      width: 10,
      length: 25,
    })],
  );
  return {
    ...staged,
    composition: {
      ...staged.composition!,
      water: [{
        name: "AutoMovieMotionWave.ocean",
        subject: "swell",
        params: {
          type: "sea",
          level: 0,
          wind: { x: 1.2, y: 0, z: 2.4 },
          shortest: 4.5,
          count: 12,
          choppiness: 0.25,
          seed: "rowing",
        },
      }],
    },
  };

  function rower(
    station: AutoMovieArchetypeDoubleScull.Station,
    body: string,
    z: number,
  ): SceneBuild.Performer {
    const seatName = `${station}Seat`;
    return person(station, body, 0, z, 180, [
      act("sitCarried", { seat: seat("scull", seatName), hold: 0.1 }),
      act(
        "rideSeated",
        {
          on: "scull",
          duration: 18,
          seat: seatName,
          feet: { left: `${station}LeftFoot`, right: `${station}RightFoot` },
          placeFeet: true,
          hands: { left: `${station}LeftHandle`, right: `${station}RightHandle` },
        },
        { until: { type: "anchor-event", of: "scull:trajectory", event: "stop" } },
      ),
    ]);
  }
}

/** Serve the dish on one cue and bring the spoon's mounted portion to the mouth. */
function dinner(): IScene {
  const table: number = 0.736;
  // The 20 mm side plate supports the spoon's bowl, face up ahead of Cam.
  const ready: IAutoMovieRigidTransform = {
    position: { x: -0.22, y: table + 0.021, z: 0.39 },
    rotation: { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 },
  };
  const loaded: IAutoMovieRigidTransform = {
    ...ready,
    position: { ...ready.position, z: 0.36 },
  };
  const lifted: IAutoMovieRigidTransform = {
    ...loaded,
    position: { ...loaded.position, y: table + 0.09 },
  };
  const morsel: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    loaded.position,
    AutoMovieEngineQuaternion.rotateVector(
      loaded.rotation,
      ArchetypeRegistry.build("createSpoon", {}).affordance("face").frame.translation,
    ),
  );
  return scene(
    {
      id: "dinner",
      title: "Dinner",
      summary: "Four diners pass a platter, raise a spoonful and drink under a table lamp.",
      setting: "everyday",
      roles: { ade: "host", ben: "guest", cam: "guest", dee: "guest" },
      needs: [],
      practicalLights: [{
        prop: "lamp",
        emitter: "light",
        on: { subject: "ade", action: "dinner-seated", event: "seatContact" },
        color: 0xffdf9d,
        intensity: 8,
      }],
    },
    "dinner",
    [
      person("ade", "m1", -0.36, -0.63, 0, [
        act("everydaySit", { seat: seat("seatA"), hold: 0.4 }, { anchor: "dinner-seated" }),
        act("pickUp", { prop: "platter", handle: "rightRim", hand: "right" }),
        act(
          "putDown",
          { prop: "platter", to: { x: 0, y: table, z: -0.27 }, yaw: 0, hand: "right" },
          { anchor: "dinner-pass" },
        ),
      ]),
      person("ben", "f1", 0.36, -0.63, 0, [
        act("everydaySit", { seat: seat("seatB"), hold: 0.4 }),
        act(
          "pickUp",
          { prop: "platter", handle: "leftRim", hand: "right" },
          { sync: { of: "dinner-pass", event: "release" } },
        ),
        act("putDown", { prop: "platter", to: { x: 0.29, y: table, z: -0.25 }, yaw: 0, hand: "right" }),
      ]),
      person("cam", "m2", -0.36, 0.63, 180, [
        act("everydaySit", { seat: seat("seatC"), hold: 0.4 }),
        act("pickUp", { prop: "spoon", handle: "grip", hand: "right", lift: 0 }),
        act("scoop", {
          spoon: "spoon",
          side: "right",
          frame: {
            type: "world",
            transform: { position: to(0, 0), rotation: { x: 0, y: 0, z: 0, w: 1 } },
          },
          ready,
          loaded,
          lifted,
          scoopSeconds: 0.4,
          liftSeconds: 0.55,
          food: { prop: "morsel", point: "face" },
        }),
        act("handToFace", { kind: "eat", prop: "spoon", point: "face", hand: "right" }),
      ]),
      person("dee", "f2", 0.36, 0.63, 180, [
        act("everydaySit", { seat: seat("seatD"), hold: 0.6 }),
        act("pickUp", { prop: "mug", handle: "handle" }),
        act("handToFace", { kind: "drink", prop: "mug", strokeSeconds: 1.71, hold: 0 }),
        act("putDown", { prop: "mug", to: { x: 0.27, y: table, z: 0.27 } }),
      ]),
    ],
    [
      object("table", "createTable", "dining", 0, 0, 0, 0, { height: table, length: 1.2 }),
      object("seatA", "createSeat", "dining", -0.36, -0.66),
      object("seatB", "createSeat", "dining", 0.36, -0.66),
      object("seatC", "createSeat", "dining", -0.36, 0.66, 180),
      object("seatD", "createSeat", "dining", 0.36, 0.66, 180),
      object("platter", "createTableware", "platter", -0.31, -0.27, 0, table),
      object("plate", "createTableware", "plate", -0.22, 0.22, 0, table),
      {
        ...object("spoon", "createSpoon", undefined, ready.position.x, ready.position.z, 0, ready.position.y),
        rotation: ready.rotation,
      },
      object("morsel", "createFoodPortion", "morsel", morsel.x, morsel.z, 0, morsel.y),
      object("mug", "createDrinkware", "mug", 0.27, 0.27, 180, table),
      object("lamp", "createLight", "tableLamp", 0.46, 0.02, 0, table),
    ],
  );
}

interface IRowingBasin {
  x: number;
  z: number;
  lane: number;
  length: number;
  water: number;
  freeboard: number;
}

interface ITrafficEntry {
  van: number;
  pickup: number;
}

interface IFootPair {
  left: IAutoMovieVector3;
  right: IAutoMovieVector3;
}

interface ITurnPlacement {
  x: number;
  z: number;
  yaw: number;
}

interface IRacketStance {
  side: number;
  ahead: number;
}

interface IVaultPlacement {
  stance: number;
  inside: number;
}
