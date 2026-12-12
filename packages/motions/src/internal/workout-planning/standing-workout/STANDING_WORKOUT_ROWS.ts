import type { AutoMovieMotionHumanWorkout } from "../../../exercise/AutoMovieMotionHumanWorkout";
import type { IStandingWorkoutRow } from "./IStandingWorkoutRow";
import { STANDING_WORKOUT_ARABESQUE } from "./STANDING_WORKOUT_ARABESQUE";
import { STANDING_WORKOUT_BENT_ROW } from "./STANDING_WORKOUT_BENT_ROW";
import { STANDING_WORKOUT_BLOCK_CHAMBER } from "./STANDING_WORKOUT_BLOCK_CHAMBER";
import { STANDING_WORKOUT_BOTH_FEET } from "./STANDING_WORKOUT_BOTH_FEET";
import { STANDING_WORKOUT_CHEST_STRETCH } from "./STANDING_WORKOUT_CHEST_STRETCH";
import { STANDING_WORKOUT_CLEAN_START } from "./STANDING_WORKOUT_CLEAN_START";
import { STANDING_WORKOUT_CLOSED_HOLD } from "./STANDING_WORKOUT_CLOSED_HOLD";
import { STANDING_WORKOUT_FRONT_RACK } from "./STANDING_WORKOUT_FRONT_RACK";
import { STANDING_WORKOUT_GOBLET_RACK } from "./STANDING_WORKOUT_GOBLET_RACK";
import { STANDING_WORKOUT_GOOD_MORNING_RACK } from "./STANDING_WORKOUT_GOOD_MORNING_RACK";
import { STANDING_WORKOUT_REST } from "./STANDING_WORKOUT_REST";
import { STANDING_WORKOUT_ROCK_ARMS } from "./STANDING_WORKOUT_ROCK_ARMS";
import { STANDING_WORKOUT_SNATCH_START } from "./STANDING_WORKOUT_SNATCH_START";
import { STANDING_WORKOUT_SQUAT_RACK } from "./STANDING_WORKOUT_SQUAT_RACK";
import { STANDING_WORKOUT_TRICEPS_STRETCH } from "./STANDING_WORKOUT_TRICEPS_STRETCH";
import { standingWorkoutArms } from "./standingWorkoutArms";
import { standingWorkoutLegs } from "./standingWorkoutLegs";
import { standingWorkoutPair } from "./standingWorkoutPair";
import { standingWorkoutPitched } from "./standingWorkoutPitched";
import { standingWorkoutUpright } from "./standingWorkoutUpright";

/** The standing rows' provisional clinical angles and cue seconds. */
export const STANDING_WORKOUT_ROWS: Readonly<Record<AutoMovieMotionHumanWorkout.Standing, IStandingWorkoutRow>> = {
  arabesque: {
    approach: 1.5,
    count: 1,
    first: STANDING_WORKOUT_ARABESQUE,
    steps: [{ leave: "reach", arrive: "reachEnd", seconds: 0, key: STANDING_WORKOUT_ARABESQUE, hold: 3 }],
    feet: ["left"],
  },
  armCircles: {
    approach: 0.3,
    count: 5,
    first: standingWorkoutUpright(standingWorkoutArms([0, 5, 0], 3)),
    steps: [
      { leave: "lift", arrive: "front", seconds: 0.35, key: standingWorkoutUpright(standingWorkoutArms([90, 5, 0], 3)) },
      { leave: "raise", arrive: "up", seconds: 0.35, key: standingWorkoutUpright(standingWorkoutArms([175, 5, 0], 3)) },
      { leave: "open", arrive: "side", seconds: 0.35, key: standingWorkoutUpright(standingWorkoutArms([0, 90, 0], 3)) },
      { leave: "lower", arrive: "down", seconds: 0.35, key: standingWorkoutUpright(standingWorkoutArms([0, 5, 0], 3)) },
    ],
  },
  backSquat: standingWorkoutPair(
    0.8, 5, standingWorkoutUpright(STANDING_WORKOUT_SQUAT_RACK),
    { leave: "lower", arrive: "bottom", seconds: 1.8, key: standingWorkoutPitched(35, -10, { ...standingWorkoutLegs(120, 115, 30), ...STANDING_WORKOUT_SQUAT_RACK }) },
    { leave: "rise", arrive: "top", seconds: 1.2 }, STANDING_WORKOUT_BOTH_FEET,
  ),
  bentOverRow: standingWorkoutPair(
    0.8, 5, standingWorkoutPitched(60, -10, { ...STANDING_WORKOUT_BENT_ROW, ...standingWorkoutArms([60, 0, 0], 3) }),
    { leave: "row", arrive: "top", seconds: 0.9, key: standingWorkoutPitched(60, -10, { ...STANDING_WORKOUT_BENT_ROW, ...standingWorkoutArms([15, 10, 0], 110) }) },
    { leave: "lower", arrive: "hang", seconds: 1.2 }, STANDING_WORKOUT_BOTH_FEET,
  ),
  calfRaise: {
    ...standingWorkoutPair(
      0, 8, STANDING_WORKOUT_REST,
      { leave: "raise", arrive: "top", seconds: 0.6, hold: 0.3, key: standingWorkoutUpright({
        leftFoot: [-30, 0, 0], rightFoot: [-30, 0, 0],
        leftToes: [30, 0, 0], rightToes: [30, 0, 0],
      }) },
      { leave: "recover", arrive: "stood", seconds: 0.8 }, STANDING_WORKOUT_BOTH_FEET,
    ),
    point: "ball",
  },
  chestTrap: {
    approach: 0,
    count: 1,
    first: STANDING_WORKOUT_REST,
    steps: [
      {
        leave: "open",
        arrive: "contact",
        seconds: 0.3,
        key: standingWorkoutPitched(-12, 0, {
          ...standingWorkoutLegs(-12, 0, 0),
          ...standingWorkoutArms([0, 50, 0], 30),
          chest: [-8, 0, 0],
        }),
        hold: 0.2,
      },
      { leave: "reset", arrive: "stood", seconds: 0.4, key: STANDING_WORKOUT_REST },
    ],
    feet: STANDING_WORKOUT_BOTH_FEET,
  },
  chestStretch: {
    approach: 1.5,
    count: 1,
    first: STANDING_WORKOUT_CHEST_STRETCH,
    steps: [{ leave: "reach", arrive: "reachEnd", seconds: 0, key: STANDING_WORKOUT_CHEST_STRETCH, hold: 20 }],
  },
  closedHold: {
    approach: 1,
    count: 1,
    first: STANDING_WORKOUT_CLOSED_HOLD,
    steps: [{ leave: "reach", arrive: "reachEnd", seconds: 0, key: STANDING_WORKOUT_CLOSED_HOLD, hold: 5 }],
  },
  curl: standingWorkoutPair(
    0.8, 5, standingWorkoutUpright(standingWorkoutArms([0, 5, 0], 5)),
    { leave: "curl", arrive: "top", seconds: 0.9, key: standingWorkoutUpright(standingWorkoutArms([0, 5, 0], 140)) },
    { leave: "lower", arrive: "down", seconds: 1.2 },
  ),
  deadlift: standingWorkoutPair(
    0, 5, STANDING_WORKOUT_REST,
    { leave: "lower", arrive: "bottom", seconds: 1.5, key: standingWorkoutPitched(70, -25, { ...standingWorkoutLegs(120, 75, 25), ...standingWorkoutArms([70, 5, 0], 3) }) },
    { leave: "reset", arrive: "stood", seconds: 1.2 }, STANDING_WORKOUT_BOTH_FEET,
  ),
  frontRaise: standingWorkoutPair(
    0.8, 5, standingWorkoutUpright(standingWorkoutArms([0, 3, 0], 5)),
    { leave: "raise", arrive: "top", seconds: 0.9, key: standingWorkoutUpright(standingWorkoutArms([88, 3, 0], 5)) },
    { leave: "lower", arrive: "down", seconds: 1.2 },
  ),
  frontSquat: standingWorkoutPair(
    0.8, 5, standingWorkoutUpright(STANDING_WORKOUT_FRONT_RACK),
    { leave: "lower", arrive: "bottom", seconds: 1.8, key: standingWorkoutPitched(20, -10, { ...standingWorkoutLegs(105, 120, 35), ...STANDING_WORKOUT_FRONT_RACK }) },
    { leave: "rise", arrive: "top", seconds: 1.2 }, STANDING_WORKOUT_BOTH_FEET,
  ),
  gobletSquat: standingWorkoutPair(
    0.8, 5, standingWorkoutUpright(STANDING_WORKOUT_GOBLET_RACK),
    { leave: "lower", arrive: "bottom", seconds: 1.8, key: standingWorkoutPitched(25, -10, { ...standingWorkoutLegs(112, 120, 33), ...STANDING_WORKOUT_GOBLET_RACK }) },
    { leave: "rise", arrive: "top", seconds: 1.2 }, STANDING_WORKOUT_BOTH_FEET,
  ),
  goodMorning: standingWorkoutPair(
    0.8, 5, standingWorkoutUpright(STANDING_WORKOUT_GOOD_MORNING_RACK),
    { leave: "lower", arrive: "bottom", seconds: 1.8, key: standingWorkoutPitched(65, -10, { ...standingWorkoutLegs(75, 15, 5), ...STANDING_WORKOUT_GOOD_MORNING_RACK }) },
    { leave: "rise", arrive: "top", seconds: 1.2 }, STANDING_WORKOUT_BOTH_FEET,
  ),
  kettlebellSwing: standingWorkoutPair(
    0.8, 8, standingWorkoutPitched(50, -20, { ...standingWorkoutLegs(70, 30, 10), ...standingWorkoutArms([25, 0, 0], 3) }),
    { leave: "swing", arrive: "float", seconds: 0.4, key: standingWorkoutPitched(-3, 0, { ...standingWorkoutLegs(-3, 0, 0), ...standingWorkoutArms([87, 0, 0], 3) }) },
    { leave: "drop", arrive: "back", seconds: 0.5 }, STANDING_WORKOUT_BOTH_FEET,
  ),
  lateralRaise: standingWorkoutPair(
    0.8, 5, standingWorkoutUpright(standingWorkoutArms([0, 8, 0], 10)),
    { leave: "raise", arrive: "top", seconds: 0.9, key: standingWorkoutUpright(standingWorkoutArms([0, 88, 0], 10)) },
    { leave: "lower", arrive: "down", seconds: 1.2 },
  ),
  legSwings: {
    approach: 0,
    count: 6,
    first: STANDING_WORKOUT_REST,
    steps: [
      { leave: "swing", arrive: "front", seconds: 0.4, key: standingWorkoutUpright({ rightUpperLeg: [60, 0, 0], rightLowerLeg: [5, 0, 0] }) },
      { leave: "swingBack", arrive: "behind", seconds: 0.5, key: standingWorkoutPitched(5, 0, { leftUpperLeg: [5, 0, 0], rightUpperLeg: [-15, 0, 0], rightLowerLeg: [15, 0, 0] }) },
      { leave: "reset", arrive: "stood", seconds: 0.4, key: STANDING_WORKOUT_REST },
    ],
    feet: ["left"],
  },
  lowBlock: standingWorkoutPair(
    0.4, 1, STANDING_WORKOUT_BLOCK_CHAMBER,
    { leave: "block", arrive: "blocked", seconds: 0.2, hold: 0.3, key: standingWorkoutUpright({
      ...standingWorkoutArms([-10, 5, 0], 90),
      rightUpperArm: [30, 10, 0],
      rightLowerArm: [10, 0, 0],
    }) },
    { leave: "chamber", arrive: "chambered", seconds: 0.3 },
  ),
  overheadPress: standingWorkoutPair(
    0.8, 5, standingWorkoutUpright(standingWorkoutArms([70, 20, 0], 140)),
    { leave: "press", arrive: "lockout", seconds: 1, key: standingWorkoutUpright(standingWorkoutArms([178, 0, 0], 3)) },
    { leave: "lower", arrive: "rack", seconds: 1 },
  ),
  powerClean: {
    approach: 1,
    count: 1,
    first: STANDING_WORKOUT_CLEAN_START,
    steps: [
      { leave: "pull", arrive: "extension", seconds: 0.45, key: standingWorkoutPitched(-5, 0, {
        ...standingWorkoutLegs(-5, 0, -15), ...standingWorkoutArms([0, 0, 0], 3),
      }) },
      { leave: "turnOver", arrive: "catch", seconds: 0.3, hold: 0.2, key: standingWorkoutPitched(
        10, 0, { ...standingWorkoutLegs(47, 55, 18), ...STANDING_WORKOUT_FRONT_RACK },
      ) },
      { leave: "recover", arrive: "rack", seconds: 0.8, hold: 0.5, key: standingWorkoutUpright(STANDING_WORKOUT_FRONT_RACK) },
      { leave: "set", arrive: "start", seconds: 1, hold: 0.3, key: STANDING_WORKOUT_CLEAN_START },
    ],
    feet: STANDING_WORKOUT_BOTH_FEET,
  },
  risingBlock: standingWorkoutPair(
    0.4, 1, STANDING_WORKOUT_BLOCK_CHAMBER,
    { leave: "block", arrive: "blocked", seconds: 0.2, hold: 0.3, key: standingWorkoutUpright({
      ...standingWorkoutArms([-10, 5, 0], 90),
      rightUpperArm: [100, 30, 0],
      rightLowerArm: [100, 0, 0],
    }) },
    { leave: "chamber", arrive: "chambered", seconds: 0.3 },
  ),
  romanianDeadlift: standingWorkoutPair(
    0.8, 5, standingWorkoutUpright(standingWorkoutArms([0, 5, 0], 3)),
    { leave: "lower", arrive: "bottom", seconds: 1.8, key: standingWorkoutPitched(60, -10, { ...standingWorkoutLegs(70, 15, 5), ...standingWorkoutArms([60, 0, 0], 3) }) },
    { leave: "rise", arrive: "top", seconds: 1.2 }, STANDING_WORKOUT_BOTH_FEET,
  ),
  shrug: standingWorkoutPair(
    0.8, 8, standingWorkoutUpright({ leftLowerArm: [5, 0, 0], rightLowerArm: [5, 0, 0] }),
    { leave: "shrug", arrive: "top", seconds: 0.6, key: standingWorkoutUpright({
      leftLowerArm: [5, 0, 0], rightLowerArm: [5, 0, 0],
      leftShoulder: [0, 20, 0], rightShoulder: [0, 20, 0],
    }) },
    { leave: "lower", arrive: "down", seconds: 0.8 },
  ),
  snatch: {
    approach: 1,
    count: 1,
    first: STANDING_WORKOUT_SNATCH_START,
    steps: [
      { leave: "pull", arrive: "extension", seconds: 0.45, key: standingWorkoutPitched(-5, 0, {
        ...standingWorkoutLegs(-5, 0, -15), ...standingWorkoutArms([0, 30, 0], 3),
      }) },
      { leave: "turnOver", arrive: "catch", seconds: 0.35, hold: 0.3, key: standingWorkoutPitched(
        15, 0, { ...standingWorkoutLegs(98, 115, 32), ...standingWorkoutArms([165, 30, 0], 3) },
      ) },
      { leave: "recover", arrive: "overhead", seconds: 1, hold: 0.5, key: standingWorkoutUpright(standingWorkoutArms([172, 30, 0], 3)) },
      { leave: "set", arrive: "start", seconds: 1, hold: 0.3, key: STANDING_WORKOUT_SNATCH_START },
    ],
    feet: STANDING_WORKOUT_BOTH_FEET,
  },
  streetRock: standingWorkoutPair(
    0.5, 4, standingWorkoutUpright({ ...standingWorkoutLegs(15, 25, 12), ...STANDING_WORKOUT_ROCK_ARMS, chest: [5, 0, 15], spine: [5, 0, 5], neck: [10, 0, 0] }),
    { leave: "rock", arrive: "up", seconds: 0.25, key: standingWorkoutUpright({
      ...standingWorkoutLegs(5, 8, 4), ...STANDING_WORKOUT_ROCK_ARMS, chest: [0, 0, -15], spine: [0, 0, -5], neck: [-5, 0, 0],
    }) },
    { leave: "drop", arrive: "down", seconds: 0.25 }, STANDING_WORKOUT_BOTH_FEET,
  ),
  thighTrap: {
    approach: 0,
    count: 1,
    first: STANDING_WORKOUT_REST,
    steps: [
      {
        leave: "lift",
        arrive: "contact",
        seconds: 0.3,
        key: standingWorkoutUpright({
          ...standingWorkoutArms([0, 30, 0], 12),
          rightUpperLeg: [70, 0, 0],
          rightLowerLeg: [80, 0, 0],
        }),
        hold: 0.2,
      },
      { leave: "reset", arrive: "stood", seconds: 0.4, key: STANDING_WORKOUT_REST },
    ],
    feet: ["left"],
  },
  tricepsExtension: standingWorkoutPair(
    0.8, 5, standingWorkoutUpright(standingWorkoutArms([172, 0, 0], 135)),
    { leave: "extend", arrive: "lockout", seconds: 0.9, key: standingWorkoutUpright(standingWorkoutArms([172, 0, 0], 5)) },
    { leave: "lower", arrive: "bottom", seconds: 1.2 },
  ),
  tricepsStretch: {
    approach: 1.5,
    count: 1,
    first: STANDING_WORKOUT_TRICEPS_STRETCH,
    steps: [{ leave: "reach", arrive: "reachEnd", seconds: 0, key: STANDING_WORKOUT_TRICEPS_STRETCH, hold: 20 }],
  },
};
