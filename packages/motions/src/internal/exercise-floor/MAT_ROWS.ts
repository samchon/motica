import type { IAutoMovieMotionHumanSupport } from "@automovie/interface";

import type { IMatRow } from "./IMatRow";
import { MAT_POSES } from "./MAT_POSES";

type Contact = IAutoMovieMotionHumanSupport.IContact;
type Part = IAutoMovieMotionHumanSupport.Part;

/** A part bearing where it bore, or set down anew when it steps. */
function bear(part: Part, step?: boolean): Contact {
  return step === true
    ? { part, kind: "bear", step: true }
    : { part, kind: "bear" };
}

const HANDS: readonly Contact[] = [bear("leftHand"), bear("rightHand")];
const FEET: readonly Contact[] = [bear("leftFoot"), bear("rightFoot")];
const FRONT: readonly Contact[] = [...HANDS, ...FEET];
const SEAT: Contact = bear("seat");
const BACK: Contact = bear("back");
const HOOKED: readonly Contact[] = [BACK, SEAT, ...FEET];

/**
 * The mat exercises, each the family it rests in and one repetition's keys
 * (provisional angles and seconds, after ACSM's Guidelines for Exercise
 * Testing and Prescription, 11th ed.: about two seconds a repetition at a
 * moderate cadence; a mountain climber's drive a brisk 0.4 s).
 * `close` returns to the family's rest after the last repetition.
 */
export const MAT_ROWS = {
  pushUp: {
    family: "front",
    cycle: [
      { name: "bottom", contacts: FRONT, prefer: MAT_POSES.bottom, top: true },
      { name: "top", contacts: FRONT, prefer: MAT_POSES.plank },
    ],
  },
  widePushUp: {
    family: "front",
    cycle: [
      { name: "bottom", contacts: FRONT, prefer: MAT_POSES.wideBottom, top: true },
      { name: "top", contacts: FRONT, prefer: MAT_POSES.widePlank },
    ],
  },
  pikePushUp: {
    family: "front",
    open: { name: "piked", contacts: FRONT, prefer: MAT_POSES.pike },
    cycle: [
      { name: "bottom", contacts: FRONT, prefer: MAT_POSES.pikeBottom, top: true },
      { name: "top", contacts: FRONT, prefer: MAT_POSES.pike },
    ],
    close: true,
  },
  inclinePushUp: {
    family: "incline",
    cycle: [
      { name: "bottom", contacts: FRONT, prefer: MAT_POSES.inclineBottom, top: true },
      { name: "top", contacts: FRONT, prefer: MAT_POSES.inclinePlank },
    ],
  },
  declinePushUp: {
    family: "decline",
    cycle: [
      { name: "bottom", contacts: FRONT, prefer: MAT_POSES.declineBottom, top: true },
      { name: "top", contacts: FRONT, prefer: MAT_POSES.declinePlank },
    ],
  },
  mountainClimber: {
    family: "front",
    cycle: [
      {
        name: "left",
        contacts: [...HANDS, FEET[1]!],
        free: ["leftFoot"],
        prefer: MAT_POSES.climbLeft,
        seconds: 0.4,
        top: true,
      },
      {
        name: "leftBack",
        contacts: FRONT,
        prefer: MAT_POSES.plank,
        seconds: 0.4,
      },
      {
        name: "right",
        contacts: [...HANDS, FEET[0]!],
        free: ["rightFoot"],
        prefer: MAT_POSES.climbRight,
        seconds: 0.4,
        top: true,
      },
      {
        name: "rightBack",
        contacts: FRONT,
        prefer: MAT_POSES.plank,
        seconds: 0.4,
      },
    ],
  },
  crunch: {
    family: "supine",
    cycle: [
      {
        name: "curl",
        contacts: [SEAT, ...FEET],
        free: ["back"],
        prefer: MAT_POSES.curled,
        top: true,
      },
      { name: "lower", contacts: HOOKED, prefer: MAT_POSES.hook },
    ],
  },
  sitUp: {
    family: "supine",
    cycle: [
      {
        name: "up",
        contacts: [SEAT, ...FEET],
        free: ["back"],
        prefer: MAT_POSES.sitUp,
        seconds: 1.2,
        top: true,
      },
      { name: "down", contacts: HOOKED, prefer: MAT_POSES.hook, seconds: 1.2 },
    ],
  },
  bicycleCrunch: {
    family: "supine",
    cycle: [
      {
        name: "left",
        contacts: [SEAT],
        free: ["back", "leftFoot", "rightFoot"],
        prefer: MAT_POSES.bicycleLeft,
        top: true,
      },
      {
        name: "right",
        contacts: [SEAT],
        prefer: MAT_POSES.bicycleRight,
        top: true,
      },
    ],
    close: true,
  },
  lyingLegRaise: {
    family: "supine",
    cycle: [
      {
        name: "raise",
        contacts: [BACK, SEAT],
        free: ["leftFoot", "rightFoot"],
        prefer: MAT_POSES.legsUp,
        seconds: 1.2,
        top: true,
      },
      {
        name: "lower",
        contacts: [BACK, SEAT],
        prefer: MAT_POSES.long,
        seconds: 1.2,
      },
    ],
    close: true,
  },
  gluteBridge: {
    family: "supine",
    cycle: [
      {
        name: "bridge",
        contacts: [BACK, ...FEET],
        free: ["seat"],
        prefer: MAT_POSES.bridged,
        top: true,
      },
      { name: "lower", contacts: HOOKED, prefer: MAT_POSES.hook },
    ],
  },
  russianTwist: {
    family: "seated",
    cycle: [
      {
        name: "left",
        contacts: [SEAT, ...FEET],
        prefer: MAT_POSES.twistLeft,
        seconds: 0.6,
        top: true,
      },
      {
        name: "right",
        contacts: [SEAT, ...FEET],
        prefer: MAT_POSES.twistRight,
        seconds: 0.6,
        top: true,
      },
    ],
    close: true,
  },
  birdDog: {
    family: "quadruped",
    cycle: [
      {
        name: "reachRight",
        contacts: [bear("leftHand"), bear("rightKnee")],
        free: ["rightHand", "leftKnee"],
        prefer: MAT_POSES.birdDogRight,
        seconds: 1.2,
        top: true,
      },
      {
        name: "returnRight",
        contacts: [
          bear("leftHand"),
          bear("rightHand", true),
          bear("leftKnee", true),
          bear("rightKnee"),
        ],
        prefer: MAT_POSES.quadruped,
        seconds: 1.2,
      },
      {
        name: "reachLeft",
        contacts: [bear("rightHand"), bear("leftKnee")],
        free: ["leftHand", "rightKnee"],
        prefer: MAT_POSES.birdDogLeft,
        seconds: 1.2,
        top: true,
      },
      {
        name: "returnLeft",
        contacts: [
          bear("leftHand", true),
          bear("rightHand"),
          bear("leftKnee"),
          bear("rightKnee", true),
        ],
        prefer: MAT_POSES.quadruped,
        seconds: 1.2,
      },
    ],
  },
} satisfies Readonly<Record<string, IMatRow>>;
