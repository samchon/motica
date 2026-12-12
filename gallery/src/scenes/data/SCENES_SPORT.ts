import type { IScene } from "../structures/IScene";
import { CATCHER_GLOVE } from "./CATCHER_GLOVE";
import { SceneBuild } from "./SceneBuild";
import { SceneTakes } from "./SceneTakes";
import { racketReady, racketSplit } from "./sportAddress";
import { floorTumble } from "./tumblingCourse";

const { person, to }: typeof SceneBuild = SceneBuild;

/** High knees in place, `count` drives on a running cadence. */
function highKnees(count: number): SceneBuild.Action {
  return {
    name: "exercise",
    params: {
      kind: "highKnees",
      count,
      tempo: {
        eccentricDuration: 0.6,
        bottomPauseDuration: 0,
        concentricDuration: 0.6,
      },
    },
  };
}

/**
 * Jumping jacks, `count` of them, at the template's own tempo: each jump's
 * flight is a 4 cm hop's, and each 0.3 s on the floor is shared between the
 * landing's sink and the next take-off's push.
 */
function jumpingJack(count: number): SceneBuild.Action {
  return { name: "exercise", params: { kind: "jumpingJack", count } };
}

/** Two lunges on one side. */
function lunge(side: "left" | "right"): SceneBuild.Action {
  return {
    name: "exercise",
    params: {
      kind: "lunge",
      side,
      count: 2,
      tempo: {
        eccentricDuration: 1,
        bottomPauseDuration: 0,
        concentricDuration: 0.8,
      },
    },
  };
}

/** A composition of people only. */
function scene(
  seed: string,
  performers: SceneBuild.Performer[],
): SceneBuild.Composition {
  return { version: 1, seed, performers, mutuals: [] };
}

const WARM_UP: SceneBuild.Composition = scene("warm-up", [
  person("jo", "m1", -2.4, 0, 0, [
    { name: "run", params: { to: to(-2.4, 4), pace: "jog" } },
    { name: "run", params: { to: to(-2.4, 0.5), pace: "jog" } },
    { name: "exercise", params: { kind: "buttKicks", count: 4 } },
    highKnees(4),
  ]),
  person("kim", "f1", -0.8, 1.5, 180, [
    { name: "drillDrill", params: { kind: "squat", count: 3 } },
    lunge("left"),
    lunge("right"),
  ]),
  person("lou", "m2", 0.8, 1.5, 180, [
    jumpingJack(4),
    { name: "stand", params: { hold: 0.4 } },
    {
      name: "aerialJump",
      params: {
        apex: 0.25,
        push: 0.4,
        to: {
          type: "world",
          transform: {
            position: to(0.8, 1.1),
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
        },
      },
    },
    { name: "land", params: { recover: 0.5 } },
    highKnees(3),
    jumpingJack(3),
  ]),
  person("mo", "f2", 2.4, 1.5, 180, [
    {
      name: "stretch",
      params: { kind: "quadriceps", side: "left", hold: 1.5 },
    },
    {
      name: "stretch",
      params: { kind: "overheadSide", side: "right", hold: 1.5 },
    },
    highKnees(4),
  ]),
]);

/**
 * The dance circle's planted figures, metres the hips travel on each beat: a
 * small knee bounce and a slightly wider side-to-side sway, a social dancer's
 * easy groove. A staging choice for this scene, not a measurement.
 */
const BOUNCE: number = 0.04;

/** See `BOUNCE`. */
const SWAY: number = 0.05;

const DANCE_CIRCLE: SceneBuild.Composition = scene("dance-circle", [
  person("ny", "f1", 0, 0, 0, [
    { name: "dance", params: { kind: "bounce", bpm: 112, count: 6, excursion: BOUNCE } },
    { name: "dance", params: { kind: "stepTouch", bpm: 112, count: 6 } },
    { name: "sway", params: { bpm: 112, count: 6, excursion: SWAY } },
    { name: "dance", params: { kind: "boxStep", bpm: 112, count: 6 } },
  ]),
  person("ol", "m1", 1.04, 1.8, 240, [
    { name: "sway", params: { bpm: 112, count: 6, excursion: SWAY } },
    { name: "dance", params: { kind: "bounce", bpm: 112, count: 6, excursion: BOUNCE } },
    { name: "dance", params: { kind: "stepTouch", bpm: 112, count: 6 } },
    { name: "dance", params: { kind: "boxStep", bpm: 112, count: 6 } },
  ]),
  person("pia", "f2", -1.04, 1.8, 120, [
    { name: "dance", params: { kind: "stepTouch", bpm: 112, count: 6 } },
    { name: "sway", params: { bpm: 112, count: 6, excursion: SWAY } },
    { name: "dance", params: { kind: "bounce", bpm: 112, count: 6, excursion: BOUNCE } },
    { name: "dance", params: { kind: "boxStep", bpm: 112, count: 6 } },
  ]),
]);

const COURT: SceneBuild.Composition = scene("court", [
  person("quin", "m2", -2.2, 0, 0, [
    { name: "ballSport", params: { kind: "dribble", count: 8 } },
    { name: "ballSport", params: { kind: "throwIn" } },
    { name: "ballSport", params: { kind: "dribble", count: 8 } },
    { name: "ballSport", params: { kind: "throwIn" } },
  ]),
  person("rae", "f1", -0.7, 0, 0, [
    ...[0, 1, 2, 3].flatMap((): SceneBuild.Action[] => [
      { name: "ballSport", params: { kind: "set" } },
      { name: "ballSport", params: { kind: "dig" } },
    ]),
    { name: "ballSport", params: { kind: "set" } },
  ]),
  person("sol", "m1", 0.8, 0, 0, [
    {
      name: "baseball",
      params: { kind: "catcherCrouch", hold: 2, glove: CATCHER_GLOVE },
    },
    { name: "baseball", params: { kind: "groundBall", hold: 1.8 } },
    {
      name: "baseball",
      params: { kind: "catcherCrouch", hold: 2, glove: CATCHER_GLOVE },
    },
    { name: "baseball", params: { kind: "groundBall", hold: 1.8 } },
  ]),
  person("tam", "f2", 2.3, 0, 0, [
    { name: "racket", params: racketReady(1.35) },
    { name: "splitStep", params: { split: racketSplit() } },
    { name: "racket", params: racketReady(1.35) },
    { name: "splitStep", params: { split: racketSplit() } },
    { name: "athletics", params: { hold: 2 } },
  ]),
]);

const GYMNASTICS: SceneBuild.Composition = scene("gymnastics-floor", [
  person("uma", "f1", -1, 0, 0, [
    { name: "handstand", params: { hold: 1.5 } },
    { name: "tumble", params: floorTumble("cartwheel", "right", -1, 0, 0) },
    { name: "stand", params: { hold: 0.3 } },
    { name: "forwardRoll", params: {} },
    { name: "kneel", params: { kind: "both", hold: 0.5 } },
  ]),
  person("vic", "m1", 1, 0, 0, [
    { name: "forwardRoll", params: {} },
    { name: "backwardRoll", params: {} },
    { name: "handstand", params: { hold: 1 } },
    { name: "crawl", params: { count: 2 } },
  ]),
]);

const POOL: SceneBuild.Composition = scene("pool", [
  person("wil", "m2", -0.8, 0, 0, [
    { name: "swim", params: { kind: "frontCrawl", count: 6 } },
    { name: "swim", params: { kind: "treadWater", count: 1 } },
    { name: "swim", params: { kind: "backstroke", count: 4 } },
  ]),
  person("xia", "f2", 0.8, 0, 0, [
    { name: "swim", params: { kind: "treadWater", count: 2 } },
    { name: "swim", params: { kind: "breaststroke", count: 5 } },
    { name: "swim", params: { kind: "frontCrawl", count: 4 } },
  ]),
]);

/** The sport scenes master's vocabulary plays. */
export const SCENES_SPORT: readonly IScene[] = [
  {
    id: "warm-up",
    title: "Park warm-up",
    summary:
      "Four people warm up: jogging, squats and lunges, jumping jacks, stretches and high knees.",
    setting: "sport",
    cast: [
      { subject: "jo", role: "jogger" },
      { subject: "kim", role: "squats" },
      { subject: "lou", role: "jumping jacks" },
      { subject: "mo", role: "stretches" },
    ],
    composition: WARM_UP,
    takes: SceneTakes.of(WARM_UP),
    camera: { view: "three-quarter" },
    needs: [],
    featured: 3,
  },
  {
    id: "dance-circle",
    title: "Dance circle",
    summary:
      "Three dancers in a circle bounce, sway and step-touch in turn, then box-step together.",
    setting: "sport",
    cast: [
      { subject: "ny", role: "dancer" },
      { subject: "ol", role: "dancer" },
      { subject: "pia", role: "dancer" },
    ],
    composition: DANCE_CIRCLE,
    takes: SceneTakes.of(DANCE_CIRCLE),
    camera: { view: "three-quarter" },
    needs: [],
    featured: 4,
  },
  {
    id: "court-drills",
    title: "Court drills",
    summary:
      "Four players drill side by side: dribbles, sets and digs, fielding and tennis footwork.",
    setting: "sport",
    cast: [
      { subject: "quin", role: "basketball and football" },
      { subject: "rae", role: "volleyball" },
      { subject: "sol", role: "baseball" },
      { subject: "tam", role: "tennis and athletics" },
    ],
    composition: COURT,
    takes: SceneTakes.of(COURT),
    camera: { view: "front" },
    needs: [],
  },
  {
    id: "gymnastics-floor",
    title: "Gymnastics floor",
    summary:
      "Two gymnasts work the floor with holds, rolls, a cartwheel, a kneel and a crawl.",
    setting: "sport",
    cast: [
      { subject: "uma", role: "gymnast" },
      { subject: "vic", role: "gymnast" },
    ],
    composition: GYMNASTICS,
    takes: SceneTakes.of(GYMNASTICS),
    camera: { view: "side" },
    needs: [],
  },
  {
    id: "pool",
    title: "Pool lanes",
    summary:
      "Two swimmers switch strokes: crawl to backstroke, and breaststroke to crawl.",
    setting: "sport",
    cast: [
      { subject: "wil", role: "swimmer" },
      { subject: "xia", role: "swimmer" },
    ],
    composition: POOL,
    takes: SceneTakes.of(POOL),
    camera: { view: "three-quarter" },
    needs: [],
  },
];
