import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanCrossing,
  IAutoMovieResult,
} from "@automovie/interface";

import { preparePlanNamedVault } from "../body-kinematics/preparePlanNamedVault";
import { plan as stepOverPlan } from "../body-kinematics/step-over/plan";
import { prepareHumanFrame } from "../floor-support/crawl/prepareHumanFrame";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { planJump } from "../jump/planJump";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHumanFramePrepared } from "../stair-contact/IHumanFramePrepared";
import type { ILanding } from "./plan-named-crossing/ILanding";
import { prepareGapLanding } from "./plan-named-crossing/prepareGapLanding";
import { prepareObstacleLanding } from "./plan-named-crossing/prepareObstacleLanding";
import { prepareCrossingClearance } from "./prepareCrossingClearance";

/**
 * Cross a named obstacle or a gap between two named decks with the existing
 * laws, against the scene's actual shapes: a step uses `stepOver`, a vault
 * `planNamedVault`, and an obstacle or gap jump the ballistic `jump` landing
 * beyond the obstacle or on the far deck. The jump's departure contacts bear on
 * the departure deck. The whole displayed body is checked clear of the named
 * shapes over the crossing (`crossingClearance`), for a jump once its airborne
 * rotation is set.
 * @param context The entry and the selected crossing.
 * @returns The settled crossing or findings with any admitted support prefix.
 */
export function planNamedCrossing(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCrossing.IParams>,
): IAutoMovieResult<
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan | null
> {
  const request: IAutoMovieMotionHumanCrossing.IParams = context.params;
  if (request.kind === "step") {
    const prepared: IAutoMovieResult<ReturnType<typeof stepOverPlan>, IAutoMovieMotionError, null> = readHumanValidation(context, (): ReturnType<typeof stepOverPlan> => stepOverPlan({
      ...context,
      params: {
        obstacle: request.obstacle,
        ...(request.lead === undefined ? {} : { lead: request.lead }),
        ...(request.onto === undefined ? {} : { onto: request.onto }),
      },
    }));
    if (!prepared.success) return prepared;
    const walked: ReturnType<typeof stepOverPlan> = prepared.value;
    if (!walked.success) return withContactWarnings(walked, prepared);
    return withContactWarnings(checkedPlan(walked.value, [request.obstacle], walked), prepared);
  }
  if (request.kind === "vault")
    return preparePlanNamedVault(context, crossingFrame())(request.over, request.hand ?? "left");
  return prepareFlight(request);

  function crossingFrame(): IHumanFramePrepared {
    return prepareHumanFrame({
      origin: { ...context.entry.posture.root, y: 0 },
      yaw: context.entry.posture.yaw,
    });
  }

  function checkedPlan(
    plan: IAutoMovieMotionHumanActionPlan,
    subjects: readonly string[],
    source: Pick<ReturnType<typeof planNamedCrossing>, "warnings">,
  ): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
    const clearance: ReturnType<typeof prepareCrossingClearance> = prepareCrossingClearance(context, subjects);
    if (!clearance.success) return withContactWarnings(clearance, source);
    const checked: ReturnType<typeof clearance.value> = clearance.value(plan);
    const result: IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> = checked.success
      ? { ...checked, value: plan }
      : checked;
    return withContactWarnings(result, source, clearance);
  }

  function prepareFlight(
    request: Exclude<IAutoMovieMotionHumanCrossing.IParams, { kind: "step" | "vault" }>,
  ): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
    const frame: IHumanFramePrepared = crossingFrame();

    const prepared: IAutoMovieResult<ILanding, IAutoMovieMotionError, null> =
      request.kind === "gap"
        ? prepareGapLanding(context, frame)(request)
        : prepareObstacleLanding(context, frame)(request.obstacle);
    if (!prepared.success) return prepared;
    const landing: ILanding = prepared.value;
    const jumped: ReturnType<typeof planJump> = planJump({
      ...context,
      params: {
        ...landing.params,
        ...(request.apex === undefined ? {} : { apex: request.apex }),
      },
    });
    if (!jumped.success) return withContactWarnings(jumped, prepared);
    const flown: IAutoMovieMotionHumanActionPlan = jumped.value;

    // The take-off foot bears on the departure deck, not the floor.
    const departure: string | undefined =
      request.kind === "gap" ? request.from.prop : undefined;
    const takeoff: number =
      flown.events.find(
        (event: IAutoMovieMotionHumanActionPlan["events"][number]): boolean =>
          event.name === "takeoff",
      )?.time ?? 0;
    const plan: IAutoMovieMotionHumanActionPlan =
      departure === undefined
        ? flown
        : {
            ...flown,
            contacts: flown.contacts.map(
              (
                window: IAutoMovieMotionHumanContactWindow,
              ): IAutoMovieMotionHumanContactWindow =>
                window.support.kind === "ground" && window.end * flown.end <= takeoff
                  ? { ...window, support: { kind: "prop", subject: departure } }
                  : window,
            ),
          };
    const airborne: IAutoMovieMotionHumanActionPlan["airborne"] = flown.airborne;
    if (plan.flight === undefined || airborne === undefined)
      return withContactWarnings(checkedPlan(plan, landing.subjects, jumped), prepared);

    // The flight's rotation is set by the performance after planning; the
    // displayed body is only known, and checked, once it is.
    return {
      ...withContactWarnings(jumped, prepared),
      value: {
        ...plan,
        airborne: (
          turn: Parameters<typeof airborne>[0],
        ): ReturnType<typeof airborne> => {
          const turned: ReturnType<typeof airborne> = airborne(turn);
          if (!turned.success) return turned;
          const cleared: ReturnType<typeof checkedPlan> = checkedPlan(
            { ...plan, posture: turned.value }, landing.subjects, turned,
          );
          return cleared.success ? { ...cleared, value: cleared.value.posture } : cleared;
        },
      },
    };
  }
}
