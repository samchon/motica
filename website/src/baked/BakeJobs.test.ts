import assert from "node:assert/strict";
import { test } from "vitest";

import { MotionUsage } from "../motions/MotionUsage";
import { SCENE_FPS, SCENES } from "@automovie/gallery";
import type { IScene } from "@automovie/gallery";
import { TakeCompute } from "@automovie/gallery/compute";
import { BakeJobs } from "./BakeJobs";
import type { IBakeJob } from "./IBakeJob";

/** The standalone job the bake makes of a motion's trial. */
function job(name: string): IBakeJob {
  const trial: MotionUsage.ITrial | null = MotionUsage.trial(name);
  assert.ok(trial?.alone, `${name} is tried alone`);
  return {
    kind: "motion",
    id: name,
    composition: trial.composition,
    view: "three-quarter",
    from: MotionUsage.OPENING,
  };
}

void test("a seated act's trial from the opening stand plays in its scene", () => {
  const shift: IBakeJob = job("shift");
  const made: ReturnType<typeof TakeCompute.take> = TakeCompute.take(
    shift.composition,
    SCENE_FPS,
  );
  assert.ok(!("track" in made) && made.kind === "base", "shift refuses a standing entry");
  assert.equal(made.act, "shift");
  assert.ok(made.fix.length > 0, "the refusal tells the author how to stage the seat");
  assert.equal(BakeJobs.needsScene(shift, made.kind), true);
  const waitingRoom: IBakeJob | undefined = BakeJobs.list().find(
    ({ kind, id }): boolean => kind === "scene" && id === "waiting-room",
  );
  assert.ok(waitingRoom, "the shift's staged scene has a bake job");
  assert.deepEqual(
    waitingRoom.composition.performers[0]?.actions.slice(0, 3).map(({ name }) => name),
    ["everydaySit", "checkWatch", "shift"],
  );

  // A standing act's copied trial bakes from the same opening stand.
  const checkWatch: ReturnType<typeof TakeCompute.take> = TakeCompute.take(
    job("checkWatch").composition,
    SCENE_FPS,
  );
  assert.ok("track" in checkWatch, "checkWatch plays alone");
});

void test("an authored trial's, a scene's or another kind of refusal stays a refusal", () => {
  const shift: IBakeJob = job("shift");
  assert.equal(BakeJobs.needsScene({ ...shift, id: "getUp" }, "base"), false);
  assert.equal(BakeJobs.needsScene({ ...shift, kind: "scene" }, "base"), false);
  assert.equal(BakeJobs.needsScene(shift, "range"), false);
});

void test("the bake holds out every scene set aside and bakes every other shown scene", () => {
  const baked: Set<string> = new Set(
    BakeJobs.list()
      .filter((job: IBakeJob): boolean => job.kind === "scene")
      .map((job: IBakeJob): string => job.id),
  );
  assert.ok(baked.has("waiting-room"), "the waiting-room scene must bake");
  assert.ok(baked.has("meeting"), "the playable meeting must bake");
  const meeting: IScene | undefined = SCENES.find(
    (scene: IScene): boolean => scene.id === "meeting",
  );
  assert.ok(meeting);
  assert.deepEqual(
    BakeJobs.scenes([
      { ...meeting, refusedUntil: 4912 },
      { ...meeting, hidden: true },
      { ...meeting, composition: null },
    ]),
    [],
    "a marked, hidden or planned meeting must stay out of the bake",
  );
  const wrong: string[] = [];
  for (const scene of SCENES) {
    if (scene.composition === null || scene.hidden === true) continue;
    const aside: boolean = scene.refusedUntil !== undefined;
    if (baked.has(scene.id) === aside)
      wrong.push(`${scene.id}: refusedUntil ${String(scene.refusedUntil)}, baked ${baked.has(scene.id)}`);
  }
  assert.deepEqual(wrong, []);
  assert.ok(
    [...baked].every((id: string): boolean =>
      SCENES.some((scene: IScene): boolean => scene.id === id && scene.refusedUntil === undefined),
    ),
    "every baked scene is an unmarked record",
  );
});
