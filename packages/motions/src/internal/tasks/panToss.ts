import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanPanToss,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanVariation,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { createHumanRangeRefusal } from "../human-refusal-diagnostics/createHumanRangeRefusal";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Tossing food in a held sauté pan, standing at the stove (America's Test
 * Kitchen, "How to flip food in a skillet"): a short shake frees the food;
 * then each toss pushes the pan forward along the hob, flicks its far lip up
 * so the food climbs the sloped far wall and turns over, and pulls the pan
 * back, level, to catch it. The pan stays in the hand that holds its handle
 * (`AutoMovieMotionHumanCustody.move`), its poses given in the performer's own
 * frame from where the pan is held as the action enters, minimum-jerk between
 * them. Events: `shake`, `push<k>`, `flick<k>`, `catch<k>`.
 *
 * The distances, the angle and the times are declared ranges read through
 * `AutoMovieMotionHumanVariation` and `AutoMovieMotionHumanPhases`, each toss
 * its own reading; their values are provisional, missing a measured
 * kinematics of a cook's sauté toss (pan travel, lip angle and toss period).
 */
export function panToss(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPanToss.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  return planPanToss(context);
}

/**
 * A quantity of the toss read at every skill alike (provisional, missing: a
 * measured kinematics of a cook's sauté toss).
 */
function tossed(
  key: string,
  value: number,
  unit: IAutoMovieMotionHumanVariation.IRange["unit"],
): IAutoMovieMotionHumanVariation.IRange {
  return {
    key: `panToss.${key}`,
    novice: value,
    elite: value,
    unit,
    ...(unit === "s" ? { axis: "timing" as const } : {}),
    source: {
      type: "provisional",
      missing: "a measured kinematics of a cook's sauté toss",
    },
  };
}

/**
 * The half shake, fore and aft: its travel, metres, and its time, seconds.
 */
const SHAKE: IAutoMovieMotionHumanVariation.IRange = tossed("shake", 0.03, "m");
const SHAKE_TIME: IAutoMovieMotionHumanVariation.IRange = tossed(
  "shakeTime",
  0.15,
  "s",
);

/**
 * The push forward along the hob, metres, and its time, seconds.
 */
const PUSH: IAutoMovieMotionHumanVariation.IRange = tossed("push", 0.15, "m");
const PUSH_TIME: IAutoMovieMotionHumanVariation.IRange = tossed(
  "pushTime",
  0.25,
  "s",
);

/**
 * The flick: the far lip raised, degrees, while the pan comes back and up,
 * metres, in seconds.
 */
const FLICK: IAutoMovieMotionHumanVariation.IRange = tossed(
  "flick",
  25,
  "degrees",
);
const FLICK_BACK: IAutoMovieMotionHumanVariation.IRange = tossed(
  "flickBack",
  0.08,
  "m",
);
const FLICK_LIFT: IAutoMovieMotionHumanVariation.IRange = tossed(
  "flickLift",
  0.04,
  "m",
);
const FLICK_TIME: IAutoMovieMotionHumanVariation.IRange = tossed(
  "flickTime",
  0.12,
  "s",
);

/**
 * The catch: the pan back level where it started, in seconds.
 */
const CATCH_TIME: IAutoMovieMotionHumanVariation.IRange = tossed(
  "catchTime",
  0.3,
  "s",
);

function planPanToss(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPanToss.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const params: IAutoMovieMotionHumanPanToss.IParams = context.params;
  const side: AutoMovieHumanSide = params.hand ?? "right";
  const requested: number = params.tosses ?? 2;
  const tosses: number = Math.round(requested);
  if (tosses < 1) return {
    success: false, value: null,
    errors: [createHumanRangeRefusal("tosses", requested, {
      kind: "range", minimum: 1, maximum: null, unit: "", whole: true,
    }, toHumanMotionError)],
  };
  const names: readonly ITossNames[] = Array.from(
    { length: tosses },
    (_: unknown, i: number): ITossNames => ({
      push: `push${i + 1}`,
      flick: `flick${i + 1}`,
      catch: `catch${i + 1}`,
    }),
  );
  // The performer's own frame: +X its left, +Y up, +Z ahead.
  const frame: IAutoMovieMotionFrameTarget = { type: "root" };
  // Where the pan is held as the action enters, in that frame.
  const restFrame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareRelative>> = AutoMovieMotionHumanFrame.prepareRelative(context, {
      target: { type: "root", entity: params.prop },
      in: frame,
    })(0);
  if (!restFrame.success) return restFrame;
  const rest: IAutoMovieRigidTransform =
    restFrame.value;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> =
    AutoMovieMotionHumanPhases.sequenceResult<string>(context, {
      phases: [
        { name: "shake", length: { type: "range", range: SHAKE_TIME } },
        {
          name: "shaken",
          length: { type: "range", range: SHAKE_TIME },
          event: false,
        },
        ...names.flatMap(
          (toss: ITossNames): IAutoMovieMotionHumanPhases.IPhase[] => [
            { name: toss.push, length: { type: "range", range: PUSH_TIME } },
            { name: toss.flick, length: { type: "range", range: FLICK_TIME } },
            { name: toss.catch, length: { type: "range", range: CATCH_TIME } },
          ],
        ),
      ],
    });
  if (!clock.success) return withContactWarnings(clock, restFrame);
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  // Each toss's distances and lip angle, read for that toss (`repeat`).
  const read = (
    range: IAutoMovieMotionHumanVariation.IRange,
    repeat: number,
  ): IAutoMovieMotionHumanVariation.IQuantified =>
    AutoMovieMotionHumanVariation.quantity(context, { range, repeat });
  const readings: readonly ITossReadings[] = names.map(
    (_: ITossNames, k: number): ITossReadings => ({
      push: read(PUSH, k),
      back: read(FLICK_BACK, k),
      lift: read(FLICK_LIFT, k),
      lip: read(FLICK, k),
    }),
  );
  const shake: IAutoMovieMotionHumanVariation.IQuantified = read(SHAKE, 0);
  // A pose of the pan moved along the frame's axes and its far lip raised
  // (turned about the frame's +X so the far edge, ahead, rises).
  const raiseLip: (angle: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 });
  function posed(
    ahead: number,
    up: number,
    lip: number,
  ): IAutoMovieRigidTransform {
    const raise: IAutoMovieQuaternion = raiseLip(-lip);
    return {
      position: {
        x: rest.position.x,
        y: rest.position.y + up,
        z: rest.position.z + ahead,
      },
      rotation: AutoMovieEngineQuaternion.normalize(
        AutoMovieEngineQuaternion.multiply(raise, rest.rotation),
      ),
    };
  }
  const path: IAutoMovieMotionHumanCustody.IKey<string>[] = [
    { time: "shaken", pose: posed(shake.value, 0, 0) },
    // The shake: forward and back to the rest, the food freed.
    { time: "push1", pose: posed(0, 0, 0) },
    ...names.flatMap(
      (
        toss: ITossNames,
        k: number,
      ): IAutoMovieMotionHumanCustody.IKey<string>[] => {
        const { push, back, lift, lip }: ITossReadings = readings[k]!;
        return [
          { time: toss.flick, pose: posed(push.value, 0, 0) },
          {
            time: toss.catch,
            pose: posed(push.value - back.value, lift.value, lip.value),
          },
          { time: names[k + 1]?.push ?? "end", pose: posed(0, 0, 0) },
        ];
      },
    ),
  ];
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanCustody.move(context, {
        phases,
        prop: params.prop,
        path,
        frame,
        lead: side,
      }),
      prepareHumanPart({
        variations: [
          ...readings.flatMap(
            ({
              push,
              back,
              lift,
              lip,
            }: ITossReadings): IAutoMovieMotionHumanVariation.IUse[] => [
              push.use,
              back.use,
              lift.use,
              lip.use,
            ],
          ),
          shake.use,
        ],
      }),
    ],
    decisive: "flick1",
  }), restFrame, clock);
}

/**
 * One toss's event names.
 */
interface ITossNames {
  push: string;
  flick: string;
  catch: string;
}

/**
 * One toss's quantities: the push and the flick's way back, its lift and its lip.
 */
interface ITossReadings {
  push: IAutoMovieMotionHumanVariation.IQuantified;
  back: IAutoMovieMotionHumanVariation.IQuantified;
  lift: IAutoMovieMotionHumanVariation.IQuantified;
  lip: IAutoMovieMotionHumanVariation.IQuantified;
}
