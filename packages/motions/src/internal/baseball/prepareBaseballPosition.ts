import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanBaseball,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieQuaternion,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanIntercept } from "../../authoring/AutoMovieMotionHumanIntercept";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import type { IBaseballStance } from "./IBaseballStance";
import { planBaseballGrounder } from "./planBaseballGrounder";
import { prepareBaseballStance } from "./prepareBaseballStance";

/**
 * The glove palm's attitude along the root frame: the palm's outward normal
 * (`+Y`) turned to face ahead (`+Z`) and the fingers (`+Z`) up (`+Y`), a half
 * turn about `(0, 1, 1) / sqrt 2`: a catcher's target, open toward the pitch.
 */
const PRESENTED: IAutoMovieQuaternion = { x: 0, y: Math.SQRT1_2, z: Math.SQRT1_2, w: 0 };

/**
 * A baseball's diameter, metres: the 9 to 9.25 inch circumference of the
 * Official Baseball Rules (rule 3.01) divided by pi, at its middle.
 */
const BALL: number = (9.125 * 0.0254) / Math.PI;

/**
 * Prepare a baseball fielding position: into the squat its kind names over
 * the squat's descent, held `hold` seconds, and back to standing.
 *
 * @param context The occurrence, with the kind, hold, glove and manner bound.
 * @returns The prepared position with `ready` decisive, or findings on
 *   `glove` when a
 *   catcher's crouch gives none, on `hold` when it is
 *   negative; the crouch's and the reach's refusals.
 */
export function prepareBaseballPosition(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBaseball.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const params: IAutoMovieMotionHumanBaseball.IParams = context.params;
  const stance: ReturnType<typeof prepareBaseballStance> = prepareBaseballStance(context);
  if (!stance.success) {
    if (stance.value === null) return { ...stance, value: null };
    const { phases, base }: NonNullable<typeof stance.value> = stance.value;
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases, base, parts: [{ ...stance, value: null }], family: "baseball",
    });
  }
  const { phases, base, crouched, lowered, decisive, catcher, throwing, gloved }: IBaseballStance = stance.value;
  if (!catcher && params.grounder !== undefined) {
    const request: ReturnType<typeof planBaseballGrounder> = planBaseballGrounder(stance.value, params.grounder);
    const taking: ReturnType<typeof AutoMovieMotionHumanIntercept.takeGloved> = request.type === "bare"
      ? bareGrounder(request)
      : AutoMovieMotionHumanIntercept.takeGloved(lowered, request.request);
    const body: IAutoMovieMotionHumanPreparedPart = taking.success ? crouched : {
      ...crouched,
      events: [...crouched.events, ...phases.events().filter((event: IAutoMovieMotionEvent): boolean => event.name !== decisive)],
    };
    return withStanceWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [body, taking],
      family: "baseball",
      decisive,
      yields: ["head"],
    }));
  }
  // The catcher's target stays where it is set as the action begins: from
  // the standing pelvis along the root frame (the rig origin's frame, its
  // origin moved to where the pelvis stands over it at rest), fixed in the
  // world while the squat lowers the body beneath it.
  const presented: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> | undefined = catcher
    ? AutoMovieMotionHumanFrame.prepareAt(context, {
        target: {
          type: "offset",
          of: { type: "root" },
          transform: {
            position: AutoMovieEngineVector3.add(
              context.body.rest[AutoMovieEngineBoneIndex.hips]!,
              params.glove!,
            ),
            rotation: PRESENTED,
          },
        },
      })(0)
    : undefined;
  if (presented?.success === false)
    return withStanceWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases, base, parts: [crouched, presented], family: "baseball",
    }));
  const glove: IAutoMovieMotionHumanEffectorGoal = presented !== undefined
    ? {
        effector: { type: "hand", side: gloved, surface: "palm" },
        target: { type: "world", transform: presented.value },
        align: "frame",
      }
    : {
        // The longest finger's tip reaches the floor first.
        effector: { type: "hand", side: gloved, surface: "middleTip" },
        target: { type: "place", name: "floor" },
        align: "contact",
      };
  // The catcher's throwing hand hangs clear of the leg; the fielder's palm
  // faces the glove's palm a ball's diameter above it, riding the glove hand.
  const bare: IAutoMovieMotionHumanEffectorGoal = catcher
    ? {
        effector: { type: "hand", side: throwing, surface: "grip" },
        target: { type: "place", name: "hang", side: throwing },
        align: "frame",
      }
    : {
        effector: { type: "hand", side: throwing, surface: "palm" },
        target: {
          type: "offset",
          of: { type: "site", site: gloved === "left" ? "palmLeft" : "palmRight" },
          transform: {
            position: { x: 0, y: BALL, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
        },
        align: "contact",
        track: "live",
      };
  const gloveArm: ReturnType<typeof AutoMovieMotionHumanReach.prepareArm> = AutoMovieMotionHumanReach.prepareArm(lowered, {
    phases,
    side: gloved,
    stages: [{ type: "goal", goal: glove, start: decisive, end: "relax" }],
    start: "set",
    back: "end",
    shape: "flat",
  });
  const parts: IAutoMovieMotionHumanAuthoring.IPartOutcome[] = [crouched];
  if (gloveArm.success) {
    const part: IAutoMovieMotionHumanPreparedPart = joinHumanParts([...gloveArm.value.base, gloveArm.value.part]);
    parts.push({ ...gloveArm, value: part });
    // The bare hand reaches from the body the glove's reach leans.
    const bareArm: ReturnType<typeof AutoMovieMotionHumanReach.prepareArm> = AutoMovieMotionHumanReach.prepareArm(
      AutoMovieMotionHumanAuthoring.over(lowered, [part]),
      {
        phases,
        side: throwing,
        stages: [{ type: "goal", goal: bare, start: decisive, end: "relax" }],
        start: "set",
        back: "end",
        shape: catcher ? "fist" : "flat",
      },
    );
    parts.push(bareArm.success
      ? { ...bareArm, value: joinHumanParts([...bareArm.value.base, bareArm.value.part]) }
      : bareArm);
  } else parts.push(gloveArm);
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    family: "baseball",
    yields: ["head"],
    balance: { by: "trunk", from: { event: "ready" }, to: { event: "relax" } },
    phases,
    base,
    decisive,
    parts,
  }), stance, presented);

  function bareGrounder(
    request: Extract<ReturnType<typeof planBaseballGrounder>, { type: "bare" }>,
  ): ReturnType<typeof AutoMovieMotionHumanIntercept.take> {
    const meeting: ReturnType<typeof AutoMovieMotionHumanIntercept.solve> =
      AutoMovieMotionHumanIntercept.solve(lowered, request.solve);
    if (!meeting.success) return meeting;
    const caught: ReturnType<typeof AutoMovieMotionHumanIntercept.take> = AutoMovieMotionHumanIntercept.take(lowered, {
      ...request.take,
      meeting: meeting.value,
    });
    return meeting.warnings === undefined
      ? caught
      : { ...caught, warnings: [...meeting.warnings, ...(caught.warnings ?? [])] };
  }

  function withStanceWarnings(result: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult>): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
    return stance.warnings === undefined ? result : {
      ...result, warnings: [...stance.warnings, ...(result.warnings ?? [])],
    };
  }
}
