import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanStrikingHeld,
  IAutoMovieMotionHumanSword,
  IAutoMovieMotionHumanSwordParry,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { planStrikingBlade } from "../../striking-blade/planStrikingBlade";
import { readStrikingHeldInterrupts } from "../../striking-held/readStrikingHeldInterrupts";
import { humanSwordHeld } from "./humanSwordHeld";
import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import { humanSwordSetup } from "./humanSwordSetup";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { motionClockPhrase } from "./motionClockPhrase";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import type { IStagedBladeLaw } from "../../weapon/IStagedBladeLaw";

/*
 * A taken blade: the attacker's blade, stopped by a parry that takes it
 * (`IAutoMovieMotionHumanSword.IAttack.taken`), kept on the parrying blade
 * while that parry carries it aside, then held where it was left until a named
 * action ends.
 *
 * The attack ended where it was stopped, so this starts on that pose. The hand
 * keeps its grip and its attitude, and is carried by the parrying blade's own
 * displayed translation since this action's start, the two blades staying
 * together as the parry carries them (`HumanSwordParry`), up to the parry's
 * relax, where the parry leaves the blade; it holds that place until the action
 * named by `until` ends, or the parry ends. The body keeps its entry posture,
 * an advance's stance included. The row fixes no number: its duration is the
 * named action's end.
 */
/**
 * Taken: the stopped blade kept on the parry that took it while it is carried
 * aside, then held there until `until` ends. A parry that wields no blade is
 * refused on `against`; an action that ends before this starts on `until`.
 */
export const humanSwordTakenTaken: IStagedBladeLaw<IAutoMovieMotionHumanSwordParry.ITaken> =
  {
    name: "swordTaken",
    interrupts: readStrikingHeldInterrupts("stroke"),
    plan: (
      context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSwordParry.ITaken>,
    ): ReturnType<typeof humanSwordSetup> => humanSwordSetup(context, (
      s: IAutoMovieMotionHumanSword.ISetup,
    ): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> => {
      const p: IAutoMovieMotionHumanSwordParry.ITaken = context.params;

      // The parry and its blade, and the action whose end this holds to.
      const placed: ReturnType<typeof context.action> = context.action(p.against);
      if (!placed.success) return placed;
      const parry: typeof placed.value = placed.value;
      const theirs: string | undefined = parry.motion.wields?.prop;
      if (theirs === undefined)
        return withContactWarnings({ success: false, value: null, errors: [toHumanMotionError({
          kind: "participant",
          axis: "against",
          value: p.against,
          reason: `${p.against} wields no blade to keep the taken blade on`,
          fix: "name the anchor of the parry that took the blade",
        }, context.offset)] }, placed);
      const ending: ReturnType<typeof context.action> | undefined =
        p.until === undefined || p.until === p.against ? undefined : context.action(p.until);
      if (ending?.success === false) return withContactWarnings(ending, placed);
      const until: typeof placed.value = ending?.value ?? parry;
      const end: number =
        until.offset + until.motion.end - context.offset;
      if (end <= 0)
        return withContactWarnings({ success: false, value: null, errors: [toHumanMotionError({
          kind: "participant",
          axis: "until",
          value: p.until ?? p.against,
          reason: `${p.until ?? p.against} ends before the taken blade is held`,
          fix: "hold the taken blade until an action that ends after the attack",
        }, until.offset + until.motion.end)] }, placed, ending);

      // The parrying blade's translation since this action's start, read no
      // later than the parry's relax, where it leaves the blade.
      const relax: number =
        parry.motion.events.find(
          (e: IAutoMovieMotionEvent): boolean => e.name === "relax",
        )?.time ?? parry.motion.end;
      const releaseTime: number = parry.offset + relax;
      const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, theirs);
      if (!binding.success) return withContactWarnings(binding, placed, ending);
      const reader: IAutoMovieMotionHumanPropReader = binding.value;
      const startTime: number = context.offset;
      function follow(t: number): IAutoMovieVector3 {
        const origin: IAutoMovieVector3 = reader.frame(startTime).position;
        const release: IAutoMovieVector3 = reader.frame(releaseTime).position;
        const filmT: number = startTime + t;
        return AutoMovieEngineVector3.subtract(
          filmT < releaseTime ? reader.frame(filmT).position : release,
          origin,
        );
      }
      function prepareFollow(): (t: number) => IAutoMovieVector3 {
        const origin: IAutoMovieVector3 = reader.frame(startTime).position;
        const release: IAutoMovieVector3 = reader.frame(releaseTime).position;
        const held: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
          release,
          origin,
        );
        return (t: number): IAutoMovieVector3 => {
          const filmT: number = startTime + t;
          return filmT < releaseTime
            ? AutoMovieEngineVector3.subtract(
                reader.frame(filmT).position,
                origin,
              )
            : { ...held };
        };
      }

      const entered: IAutoMovieMotionHumanStrikingHeld.IHandFrame =
        humanSwordHeld(context, s.tool.side);
      const phrase: ReturnType<typeof motionClockPhrase> = motionClockPhrase({
        prepare: 0,
        attack: 0,
        hold: end,
        retract: 0,
      }, context.offset);
      if (!phrase.success) return withContactWarnings(phrase, placed, ending, binding);
      const planned: ReturnType<typeof planStrikingBlade> = planStrikingBlade(
        context,
        {
          tool: s.tool,
          clock: phrase.value,
          path: (): IAutoMovieMotionHumanStrikingHeld.IHandFrame => entered,
          back: s.tool.length,
          // A timing trial still observes the other action as currently placed.
          follow,
          support: s.support,
          advance: "none",
          line: s.world({ out: 0, up: 0, forward: 1 }),
          kept: true,
          stay: true,
          stop: 1,
        },
        undefined,
        prepareFollow,
      );
      return withContactWarnings(planned, placed, ending, binding, phrase);
    }),
  };
