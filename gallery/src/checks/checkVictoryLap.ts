import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanSegment,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanFoot,
  AutoMovieMotionHumanHandFrame,
  type AutoMovieMotionHumanPerformance,
} from "@automovie/motions";
import { strict as assert } from "node:assert";

import { PlaygroundPerformance } from "../playground/package/PlaygroundPerformance";
import type { IPlaygroundComposition } from "../playground/structures/IPlaygroundComposition";
import { SCENES } from "../scenes/SCENES";
import { SceneTake } from "../scenes/SceneTake";
import type { IScene } from "../scenes/structures/IScene";
import type { checkSceneTakes } from "./checkSceneTakes";

/** Where and when one athlete's displayed right palm arrives at the low five. */
interface IArrival {
  /** The `meet` event's film second. */
  time: number;

  /** The palm's world point at that second, metres. */
  point: IAutoMovieVector3;
}

/** The low five's shared contact bound in metres, the touch law's site bound. */
const MEET: number = 0.01;

/** How far above its final rest the thumbs-up hand rises, metres. */
const RAISED: number = 0.15;

/** A planted sole's height bound above the floor, metres. */
const PLANTED: number = 0.005;

/**
 * Verify that the staged low five meets and the next two celebration beats
 * remain reachable on the two published body combinations. Master's Victory Lap
 * celebrates with a fist bump; this scene keeps the original low five.
 *
 * Scenarios:
 *
 * 1. Both palms arrive together at no more than the 10-mm site bound.
 * 2. The runner-up begins the thumbs-up after the meeting and its raised hand
 *    stays over two planted feet. The third athlete reaches the firm press.
 * 3. A runner-up moved 1.2 m away refuses the low five.
 *
 * Scenarios 1 and 2 read each body combination's take as its job plays it; the
 * probe plays scenario 3.
 */
export namespace checkVictoryLap {
  /** The played takes scenarios 1 and 2 read: the two published bodies. */
  export const READERS: readonly checkSceneTakes.IReader[] = [
    { scene: "victory-lap-low-five", takes: [0, 2], read },
  ];

  /** Scenario 3. */
  export function probe(): void {
    const scene: IScene = SCENES.find(
      (item: IScene): boolean => item.id === "victory-lap-low-five",
    )!;
    const impossible: IPlaygroundComposition = SceneTake.apply(
      scene.composition!,
      scene.takes[0]!,
    );
    // The runner-up stands at the winner's right, -X, so this moves her away.
    impossible.performers.find(
      (person: IPlaygroundComposition.IPerformer): boolean =>
        person.subject === "w2",
    )!.x -= 1.2;
    const refused = PlaygroundPerformance.prepare(impossible);
    assert(!refused.success);
    assert(refused.errors.some((error) => error.domain === "motion" && error.act === "lowFive"));
  }
}

/** The low five and the next two beats on one played take. */
function read(played: checkSceneTakes.IPlayed): void {
  const label: string = played.take.label;
  const performance: AutoMovieMotionHumanPerformance = played.performance;
  const winner: IArrival = arrival(performance, "w1");
  const runnerUp: IArrival = arrival(performance, "w2");
  assert(Math.abs(winner.time - runnerUp.time) <= 1e-7, label);
  assert(
    AutoMovieEngineVector3.distance(winner.point, runnerUp.point) <= MEET,
    label,
  );

  const thumbs: IAutoMovieMotionHumanSegment = performance
    .segments("w2")
    .find(
      (segment: IAutoMovieMotionHumanSegment): boolean =>
        segment.name === "thumbsUp",
    )!;
  assert(thumbs.entryTime > runnerUp.time, label);
  const pose: IAutoMovieResolvedBones =
    performance.bones("w2")(
      (cue(thumbs, "strokeStart") + cue(thumbs, "strokeEnd")) / 2,
    );
  const home: IAutoMovieResolvedBones =
    performance.bones("w2")(performance.end);
  assert(
    pose[AutoMovieEngineBoneIndex.rightHand]!.worldPosition.y >
      home[AutoMovieEngineBoneIndex.rightHand]!.worldPosition.y + RAISED,
    label,
  );
  for (const side of ["left", "right"] as const)
    assert(
      AutoMovieMotionHumanFoot.prepareDisplayedSockets(thumbs.context.body, side)(
        pose,
      ).some(
        (socket: IAutoMovieMotionHumanFoot.ISocket): boolean =>
          Math.abs(socket.point.y) <= PLANTED,
      ),
      label,
    );
  assert.equal(performance.segments("w3").at(-1)!.name, "firmPress");
  performance.bones("w3")(performance.end);
}

/** The film second of a segment's named event. */
function cue(segment: IAutoMovieMotionHumanSegment, name: string): number {
  return (
    segment.offset +
    segment.motion.events.find(
      (event: IAutoMovieMotionEvent): boolean => event.name === name,
    )!.time
  );
}

/** Read one athlete's displayed right palm at the low five's meeting. */
function arrival(
  performance: AutoMovieMotionHumanPerformance,
  subject: string,
): IArrival {
  const lowFive: IAutoMovieMotionHumanSegment = performance
    .segments(subject)
    .find(
      (segment: IAutoMovieMotionHumanSegment): boolean =>
        segment.name === "lowFive",
    )!;
  const time: number = cue(lowFive, "meet");
  return {
    time,
    point: AutoMovieMotionHumanHandFrame.prepareAt(
      performance, subject, "right", "palm",
    )(time).point,
  };
}
