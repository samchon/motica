import {
  AutoMovieArchetypeFrame,
  AutoMovieArchetypePuttingGreen,
} from "@automovie/archetypes";
import { AutoMovieEngineAir, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieBallisticSolution,
  IAutoMovieMotionFrameTarget,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";
import type {
  AutoMovieMotionHumanSport,
  AutoMovieMotionHumanThrowing,
} from "@automovie/motions";

import { ArchetypeRegistry } from "../../archetypes/ArchetypeRegistry";

const BASEBALL_RADIUS: number = radius("baseball");
const GOLF_RADIUS: number = radius("golf");
const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
const ACROSS_CLUB: IAutoMovieVector3 = { x: 0, y: 0, z: -1 };
const UPRIGHT: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const SUPPORT: AutoMovieMotionHumanSport.IImplementImpact["support"] = {
  site: "supportGrip",
  freedom: { type: "cylinder", axis: { x: 1, y: 0, z: 0 } },
};

/** The scene's actual pitch, aimed from its release to the plate mark. */
const RELEASE: IAutoMovieVector3 = { x: 0.24, y: 1.53, z: 5.55 };
const PLATE: IAutoMovieVector3 = { x: 0.24, y: 1.05, z: 0.63 };
const PITCH: IAutoMovieBallisticSolution | null =
  AutoMovieEngineAir.prepareSolveBallisticLaunch(RELEASE, 14)(PLATE);
if (PITCH === null) throw new Error("The authored pitch cannot pass the plate");

export const PITCH_AIR_TIME: number = PITCH.time;

/** The ball origin is below its centre in the authored upright release. */
export const BASEBALL_PITCH: AutoMovieMotionHumanThrowing.IThrow = {
  side: "right",
  ball: "baseball",
  release: {
    position: { ...RELEASE, y: RELEASE.y - BASEBALL_RADIUS },
    rotation: UPRIGHT,
  },
  velocity: PITCH.velocity,
  deliver: 0.65,
  recover: 0.4,
  follow: 0.18,
};

/** The batter drives the pitch low through the shortstop's side of the field. */
export const BASEBALL_HIT: AutoMovieMotionHumanSport.IDrivenHit = {
  kind: "baseballHit",
  ball: "baseball",
  tool: "bat",
  hand: "right",
  support: SUPPORT,
  target: contact("baseball", PLATE, BASEBALL_RADIUS, { x: -0.3, y: 0, z: 1 }, UP),
  ready: 0.38,
  swing: 0.25,
  recovery: 0.55,
  speed: 31,
  follow: 0.27,
  velocity: { x: -6.1, y: -0.55, z: 20.7 },
  windup: {},
  turn: { backswing: -25, finish: 44, finishAfter: 0.35 },
};

/** The drive and putt's fixed lateral lines and initial ball placements. */
export const DRIVE_BALL: IAutoMovieVector3 = { x: -0.92, y: 0.0214, z: 0.62 };
/** The open cup sits entirely above the stage floor. */
export const GREEN_TOP: number = AutoMovieArchetypePuttingGreen.CUP_DEPTH + 0.02;
export const PUTT_BALL: IAutoMovieVector3 = { x: 2.4, y: GREEN_TOP, z: 1.5 };

export const GOLF_DRIVE: AutoMovieMotionHumanSport.IDrivenHit = {
  kind: "golfDrive",
  tool: "driver",
  ball: "golfBall",
  hand: "right",
  support: SUPPORT,
  target: contact(
    "golfBall",
    { ...DRIVE_BALL, y: DRIVE_BALL.y + GOLF_RADIUS },
    GOLF_RADIUS,
    { x: 1, y: 0.22, z: 0 },
    ACROSS_CLUB,
  ),
  ready: 0.6,
  swing: 0.24,
  recovery: 0.65,
  lean: 30,
  speed: 41,
  follow: 0.3,
  velocity: { x: 58, y: 13, z: 0 },
  windup: {},
  turn: { backswing: -48, finish: 52, finishAfter: 0.4 },
};

export const GOLF_PUTT: AutoMovieMotionHumanSport.IPutt = {
  kind: "golfPutt",
  tool: "putter",
  ball: "puttBall",
  hand: "right",
  support: SUPPORT,
  target: contact(
    "puttBall",
    { ...PUTT_BALL, y: PUTT_BALL.y + GOLF_RADIUS },
    GOLF_RADIUS,
    { x: 1, y: 0, z: 0 },
    ACROSS_CLUB,
  ),
  ready: 0.3,
  swing: 0.32,
  recovery: 0.45,
  lean: 32,
  speed: 1.4,
  follow: 0.14,
  velocity: { x: 1.4, y: 0, z: 0 },
};

function radius(kind: "baseball" | "golf"): number {
  return ArchetypeRegistry.build("createSphericalBall", { kind }).dimensions.diameter! / 2;
}

/** Place the working face one radius behind the ball's displayed centre. */
function contact(
  ball: string,
  centre: IAutoMovieVector3,
  ballRadius: number,
  normal: IAutoMovieVector3,
  tangent: IAutoMovieVector3,
): IAutoMovieMotionFrameTarget {
  const { rotation } = AutoMovieArchetypeFrame.facing(centre, normal, tangent);
  const guide: IAutoMovieMotionFrameTarget = {
    type: "world",
    transform: { position: AutoMovieEngineVector3.add(centre, normal), rotation },
  };
  return {
    type: "offset",
    of: {
      type: "aimed",
      at: { type: "site", entity: ball, site: "grip" },
      toward: guide,
      roll: guide,
    },
    transform: {
      position: { x: 0, y: -ballRadius, z: 0 },
      rotation: UPRIGHT,
    },
  };
}
