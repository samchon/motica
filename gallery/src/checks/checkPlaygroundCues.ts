import { strict as assert } from "node:assert";

import { requireSceneResult } from "./requireSceneResult";
import { PlaygroundPerformance } from "../playground/package/PlaygroundPerformance";
import type { IPlaygroundComposition } from "../playground/structures/IPlaygroundComposition";

/** The film second the ridden horse sets off. */
const DEPART: number = 1;

/** Check authored cue tracks, an animal's gait cue, and an unknown track. */
export function checkPlaygroundCues(): void {
  const composition: IPlaygroundComposition = {
    version: 2,
    seed: "cues",
    performers: [
      {
        subject: "watcher",
        body: "m1",
        x: -3,
        z: 0,
        yaw: 0,
        proficiency: "trained",
        actions: [{ name: "stand", params: { hold: 8 }, anchor: "watch" }],
      } as IPlaygroundComposition.IPerformer,
    ],
    mutuals: [],
    objects: [
      {
        subject: "h0",
        producer: "createHorse",
        x: 0,
        z: 0,
        yaw: 0,
        trajectory: {
          at: DEPART,
          legs: [
            { kind: "straight", length: 8 },
            { kind: "straight", length: 12 },
          ],
          cruise: 3.4,
          speeds: [1.6, 3.4],
          acceleration: 1.2,
          deceleration: 1.2,
          startFromStanding: true,
        },
      } as IPlaygroundComposition.IObject,
    ],
    cues: { stage: [{ name: "charge", seconds: 6 }] },
  };
  const prepared = PlaygroundPerformance.prepare(composition);
  assert.ok(prepared.success);
  const built = prepared.value;
  assert.equal(
    requireSceneResult(built.performance.time({ of: "stage", event: "charge" })),
    6,
    "an authored track's instant resolves at its second",
  );
  assert.ok(
    requireSceneResult(
      built.performance.time({ of: "h0:gaits", event: "gait:walk-trot" }),
    ) >
      DEPART,
    "the ridden horse's own gait change resolves on its gaits track after it sets off",
  );
  const absent = built.performance.time({ of: "missing", event: "charge" });
  assert.ok(!absent.success && absent.value === null);
  const finding = absent.errors[0];
  assert.ok(finding?.kind === "participant" && finding.axis === "of");
  assert.equal(finding.value, "missing");
  assert.ok(finding.feasible?.kind === "alternatives" && finding.feasible.values.includes("stage"));

  const horse = composition.objects![0]!;
  const waiting = PlaygroundPerformance.prepare({
    ...composition,
    objects: [{
      ...horse,
      trajectory: { ...horse.trajectory!, at: [{ of: "watch", event: "unplayed" }] },
    }],
  });
  assert.ok(!waiting.success && waiting.value !== null);
  assert.ok(waiting.errors.some((error) =>
    error.domain === "motion" && error.axis === "event" && error.value === "unplayed"));
  assert.equal(waiting.value.performance.end, 8);
}
