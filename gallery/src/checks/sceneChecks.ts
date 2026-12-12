import { SCENES } from "../scenes/SCENES";
import type { IScene } from "../scenes/structures/IScene";
import { TakeCompute } from "../takes/package/TakeCompute";
import { checkAnimalDraft } from "./checkAnimalDraft";
import { checkBalanceScene } from "./checkBalanceScene";
import { checkBracedAidWalk } from "./checkBracedAidWalk";
import { checkDrivingScrew } from "./checkDrivingScrew";
import { checkEverydayScenes } from "./checkEverydayScenes";
import { checkFarewellScene } from "./checkFarewellScene";
import { checkLowTableScramble } from "./checkLowTableScramble";
import { checkMartialForms } from "./checkMartialForms";
import { checkPlaygroundCues } from "./checkPlaygroundCues";
import { checkPlaygroundScheduleCuts } from "./checkPlaygroundScheduleCuts";
import type { checkSceneTakes } from "./checkSceneTakes";
import { checkSledEffort } from "./checkSledEffort";
import { checkSportImpacts } from "./checkSportImpacts";
import { checkTextileScenes } from "./checkTextileScenes";
import { checkTourists } from "./checkTourists";
import { checkTugOfWar } from "./checkTugOfWar";
import { checkVehicleScenes } from "./checkVehicleScenes";
import { checkVictoryLap } from "./checkVictoryLap";
import { checkWheelService } from "./checkWheelService";

/**
 * The named scene checks: which scenes play every take, what each check reads
 * of a played take, and the verdict on one take.
 *
 * `scenes` runs them, and the gallery bake judges with them each take it
 * already plays, so a take both play is judged once by the same code.
 */
export namespace sceneChecks {
  /**
   * The scenes whose every take must play: every scene with a composition but
   * those marked `refusedUntil`, which `MARKED` sets aside.
   *
   * A take changes only a scene's seed, bodies and skill, and a page plans
   * any of them on demand, so a take no check plays is first played by a
   * visitor.
   */
  export const PLAYED: readonly string[] = SCENES.filter(
    (scene: IScene): boolean =>
      scene.composition !== null && scene.refusedUntil === undefined,
  ).map((scene: IScene): string => scene.id);

  /**
   * One named check that throws on failure. It reads played takes in their own
   * jobs, so a take is planned once for its track and every check that reads
   * it, and it plays the variants no take publishes in a job of its own.
   */
  export interface ICheck {
    /** What it checks, for the report. */
    name: string;

    /** The played takes it reads. */
    readers: readonly checkSceneTakes.IReader[];

    /** Plays and checks what no published take plays, if anything. */
    probe: (() => void) | null;
  }

  /** Each named check; all run, so one failure does not hide another. */
  export const CHECKS: readonly ICheck[] = [
    {
      name: "Office, Fall and Rise, Dinner, Sneaking In, Arm Wrestle, Fingers at Work, and Grappling Rehearsal",
      readers: checkEverydayScenes.READERS,
      probe: checkEverydayScenes.probe,
    },
    {
      name: "Farewell",
      readers: checkFarewellScene.READERS,
      probe: checkFarewellScene.probe,
    },
    { name: "Tourists", readers: checkTourists.READERS, probe: null },
    { name: "Martial forms", readers: [checkMartialForms], probe: null },
    {
      name: "Driving a Screw",
      readers: checkDrivingScrew.READERS,
      probe: null,
    },
    {
      name: "Victory lap with a low five",
      readers: checkVictoryLap.READERS,
      probe: checkVictoryLap.probe,
    },
    {
      name: "Low table scramble",
      readers: checkLowTableScramble.READERS,
      probe: null,
    },
    { name: "Golf, baseball and hammer releases", readers: checkSportImpacts.READERS, probe: null },
    { name: "Wheel service", readers: [checkWheelService], probe: null },
    { name: "Planted sled pressure and trailing sled custody", readers: checkSledEffort, probe: null },
    { name: "Braced floor aids", readers: checkBracedAidWalk, probe: null },
    { name: "Animal lead and draft", readers: [checkAnimalDraft], probe: null },
    { name: "Cloth and rope material tracks", readers: [checkTextileScenes], probe: null },
    { name: "Rehearsed tug of war", readers: [checkTugOfWar], probe: null },
    { name: "Balance responses and bus braking", readers: [checkBalanceScene], probe: null },
    {
      name: "vehicles",
      readers: checkVehicleScenes.READERS,
      probe: checkVehicleScenes.probe,
    },
    { name: "playground cue tracks", readers: [], probe: checkPlaygroundCues },
    {
      name: "playground schedule cuts",
      readers: [],
      probe: checkPlaygroundScheduleCuts,
    },
  ];

  /**
   * The scenes marked `refusedUntil`, set aside until the open issue their mark
   * names lands a missing command. Neither `scenes` nor the bake plays them,
   * and a named check's reading of one waits with it; `scenes` checks only
   * that each mark still names an open issue.
   */
  export const MARKED: readonly string[] = SCENES.filter(
    (scene: IScene): boolean => scene.refusedUntil !== undefined,
  ).map((scene: IScene): string => scene.id);

  /**
   * Judge one played take: why it did not play, or run every check's reading
   * of it. Each reading runs even when another fails, so the verdict names
   * every check the take breaks.
   *
   * @param job The take.
   * @param result What playing it gave.
   * @returns Every failure, one per line, or null when the take played and
   *   every reading held.
   */
  export function judge(
    job: checkSceneTakes.ITakeJob,
    result: checkSceneTakes.IResult,
  ): string | null {
    if (result.success === false)
      return result.errors.map(({ job, reason }) => `${job.id} "${job.label}": ${reason}`).join("\n");
    const failures: string[] = [];
    for (const { name, readers } of CHECKS)
      for (const reader of readers)
        if (reader.scene === job.id && reader.takes.includes(job.index))
          try {
            const { performance, ...played } = result.value;
            if (performance === undefined)
              throw new Error("This contact check requires a human performance");
            reader.read({ ...played, performance });
          } catch (error: unknown) {
            failures.push(`${name}: ${reason(error)}`);
          }
    return failures.length === 0 ? null : failures.join("\n");
  }

  /**
   * A thrown value's message.
   *
   * @param error The thrown value.
   * @returns Its message, or the value as text.
   */
  export function reason(error: unknown): string {
    return TakeCompute.describeThrown(error, "checking the scene");
  }
}
