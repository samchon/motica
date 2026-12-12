import { MOTION_SOLO_TRIALS } from "../motions/MOTION_SOLO_TRIALS";
import { MotionUsage } from "../motions/MotionUsage";
import { MotionReference } from "../motions/package/MotionReference";
import type { IMotionReference } from "../motions/structures/IMotionReference";
import { SCENES, SceneTake } from "@automovie/gallery";
import type { IScene } from "@automovie/gallery";
import { SceneStatus } from "@automovie/gallery/compute";
import type { IBakeJob } from "./IBakeJob";

/**
 * What the build computes ahead of the visitor: the first take of every
 * listed scene that plays, and every motion that can be tried alone. A
 * motion tried only inside a scene borrows that scene's take, so it is not a
 * job of its own.
 */
export namespace BakeJobs {
  /**
   * First published takes of the visible scenes that play.
   *
   * @param catalog Scenes in page order.
   * @returns The scene jobs in the same order.
   */
  export function scenes(catalog: readonly IScene[]): IBakeJob[] {
    return catalog.filter(
      (scene: IScene): boolean =>
        scene.hidden !== true && SceneStatus.of(scene).kind === "plays",
    ).map((scene: IScene): IBakeJob => {
      const take: IScene.ITake | undefined = scene.takes[0];
      if (take === undefined) throw new Error(`${scene.id} has no published take to bake`);
      return {
        kind: "scene",
        id: scene.id,
        composition: SceneTake.apply(scene.composition!, take),
        view: scene.camera.view,
        from: 0,
      };
    });
  }

  /**
   * Every job, scenes first, in the order the pages list them.
   *
   * @returns The jobs.
   */
  export function list(): IBakeJob[] {
    const reference: IMotionReference = MotionReference.read();
    const motions: IBakeJob[] = [];
    const seen: Set<string> = new Set<string>();
    for (const row of [
      ...reference.actions,
      ...reference.families.flatMap(
        (family: IMotionReference.IFamily): IMotionReference.IRow[] =>
          family.rows,
      ),
    ]) {
      if (seen.has(row.name)) continue;
      seen.add(row.name);
      const trial: MotionUsage.ITrial | null = MotionUsage.trial(row.name);
      if (trial === null || !trial.alone) continue;
      motions.push({
        kind: "motion",
        id: row.name,
        composition: trial.composition,
        view: "three-quarter",
        from: MotionUsage.OPENING,
      });
    }
    return [...scenes(SCENES), ...motions];
  }

  /**
   * Whether a job's refusal leaves its page to play the act's first scene.
   *
   * A trial copied from a scene opens standing, so an act that declares another
   * entry base refuses it on `base`. An authored trial sets its own entry, and
   * its refusal stays a refusal.
   *
   * @param job The refused job.
   * @param kind The refusal's kind.
   * @returns Whether the refusal is the act's entry requirement.
   */
  export function needsScene(job: IBakeJob, kind: string): boolean {
    return (
      job.kind === "motion" &&
      kind === "base" &&
      !MOTION_SOLO_TRIALS.has(job.id)
    );
  }
}
