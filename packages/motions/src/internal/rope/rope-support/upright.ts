import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanLieDown,
  IAutoMovieMotionHumanRope,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { noHumanMotionValue } from "../../human-refusal-diagnostics/noHumanMotionValue";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { AutoMovieMotionHumanBase } from "../../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanDefaults } from "../../../authoring/AutoMovieMotionHumanDefaults";
import { readRopeEntryPair } from "../readRopeEntryPair";
import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import { humanFrameForward } from "../../floor-support/crawl/humanFrameForward";
import { prepareBaseRopeStations } from "../../jump-rope/prepareBaseRopeStations";
import { UP } from "../../reference-frames/UP";
import { prepareRopeFastSlide } from "../prepareRopeFastSlide";
import { prepareRopeRappel } from "../prepareRopeRappel";
import type { IClock as IRopeHoldsClock } from "../rope-holds/IClock";
import type { IOn as IRopeHoldsOn } from "../rope-holds/IOn";
import type { IStep as IRopeHoldsStep } from "../rope-holds/IStep";
import { clock as ropeHoldsClock } from "../rope-holds/clock";
import { on as ropeHoldsOn } from "../rope-holds/on";
import { oneFootAtATime as ropeHoldsOneFootAtATime } from "../rope-holds/oneFootAtATime";
import { prepareToward as ropeHoldsPrepareToward } from "../rope-holds/prepareToward";
import type { ILine as IRopeLineLine } from "../rope-line/ILine";
import { prepareAtHeight } from "../rope-line/prepareAtHeight";
import { read as ropeLineRead } from "../rope-line/read";
import { refusal as ropeLineRefusal } from "../rope-line/refusal";
import { UPRIGHT } from "../rope-support-2/UPRIGHT";
import { CLIMB } from "./CLIMB";
import type { UprightP } from "./UprightP";

/*
 * Climbs and descents of an upright rope on the hang base: a climb moves one
 * hand up a step at a time and re-sets the foot lock below the lower hand one
 * foot after the other; a descent lets the hands and the lock down the same
 * way from where the hands hold, each move no faster than the speed bound,
 * and lands on the floor one foot at a time. A hand closes round the rope
 * from the body's side; a locked foot presses on the rope from above. A hand
 * moves `rope.step` arm lengths in `rope.beat` seconds, which the performer's
 * manner varies; the lock holds `rope.lock` hip heights below the lower hand,
 * each foot `rope.split` off the rope; a descent moves no faster than
 * `rope.descent` and lands `rope.standOff` behind the rope, the feet
 * `rope.stance` apart each side (defaults keys).
 */

/**
 * Climb or descend an upright rope.
 * Parameter context: The action's context, standing at the rope's foot or
 * hanging on it.
 * Parameter p: The climb or the descent.
 * Returns: The crossing.
 * Refuses (reach, `rise` or `line`) when the rope is too short for the rise
 * or the descent's start, and (reach, `speed`) for a descent bound that is
 * not positive.
 */
export function upright(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRope.IParams>,
  p: UprightP,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  if (p.kind === "descend" && p.style !== undefined)
    return p.style === "rappel"
      ? prepareRopeRappel(context, p)
      : prepareRopeFastSlide(context, p);
  const measure: IAutoMovieMotionHumanActionContext["body"]["measure"] =
    context.body.measure;
  // The defaults the plan reads, each with the use it reports, in the order
  // they are read.
  function numbered(
    key: IAutoMovieMotionHumanDefault.INumericValue["key"],
  ): IAutoMovieMotionHumanDefault.INumbered {
    return AutoMovieMotionHumanDefaults.number(context, { key });
  }
  const beatRead: IAutoMovieMotionHumanDefault.INumbered =
    numbered("rope.beat");
  const depthRead: IAutoMovieMotionHumanDefault.INumbered =
    numbered("rope.lock");
  const splitRead: IAutoMovieMotionHumanDefault.INumbered =
    numbered("rope.split");
  const standOffRead: IAutoMovieMotionHumanDefault.INumbered =
    numbered("rope.standOff");
  const spreadRead: IAutoMovieMotionHumanDefault.INumbered =
    numbered("rope.stance");
  const beat: number = beatRead.value;
  const depth: number = depthRead.value;
  const split: number = splitRead.value;
  const standOff: number = standOffRead.value;
  const spread: number = spreadRead.value;
  const preparedLine: ReturnType<typeof ropeLineRead> = ropeLineRead(context, p.rope, p.line);
  if (!preparedLine.success) return preparedLine;
  const line: IRopeLineLine = preparedLine.value;
  const arm: number = measure.upperArm + measure.forearm;
  const stepRead: IAutoMovieMotionHumanDefault.INumbered =
    numbered("rope.step");
  const step: number = stepRead.value * arm;
  // The default descent bound, read where a descent without a stated bound
  // takes it.
  const descentRead: IAutoMovieMotionHumanDefault.INumbered | undefined =
    p.kind === "descend" && p.speed === undefined
      ? numbered("rope.descent")
      : undefined;
  const floor: number = line.floor;
  const start: number = floor + measure.shoulderHeight + 0.5 * arm;
  type EnteredPair = Record<AutoMovieHumanSide, IAutoMovieVector3>;
  // A descent starts from where the entering hands hold the rope.
  const gripping: ReturnType<typeof readRopeEntryPair> | undefined = p.kind === "descend" ? readRopeEntryPair(context, "Hand") : undefined;
  if (gripping?.success === false) return withContactWarnings(gripping, preparedLine);
  const hands: EnteredPair | undefined = gripping?.value;
  const rise: number = p.kind === "climb" ? Math.max(0, p.rise) : 0;
  const top: number =
    p.kind === "climb" ? start + rise : Math.max(hands!.left.y, hands!.right.y);
  if (top > line.high.y)
    return withContactWarnings(ropeLineRefusal(
      p.kind === "climb" ? "rise" : "line",
      p.kind === "climb" ? p.rise : p.line,
      `the rope is ${(top - line.high.y).toFixed(3)} m too short`,
      context.offset,
    ), preparedLine, gripping);

  const forward: IAutoMovieVector3 = humanFrameForward(
    context.entry.posture.yaw,
  );
  const lateral: IAutoMovieVector3 = humanFrameForward(
    context.entry.posture.yaw + 90,
  );
  const bound: ReturnType<typeof ropeHoldsOn> = ropeHoldsOn(context, p.rope, p.line);
  if (!bound.success) return withContactWarnings(bound, preparedLine, gripping);
  const holds: IRopeHoldsOn = bound.value;
  const atHeight: ReturnType<typeof prepareAtHeight> =
    prepareAtHeight(line);
  const toward: ReturnType<typeof ropeHoldsPrepareToward> =
    ropeHoldsPrepareToward(line);
  const toBody: IAutoMovieVector3 = toward(context.entry.posture.root);
  function hand(
    side: AutoMovieHumanSide,
    height: number,
  ): IAutoMovieMotionHumanBase.IHold {
    return {
      effector: { type: "hand", side },
      target: holds.at(atHeight(height), toBody),
    };
  }
  function lock(
    side: AutoMovieHumanSide,
    height: number,
  ): IAutoMovieMotionHumanBase.IHold {
    return {
      effector: { type: "foot", side },
      target: holds.at(
        AutoMovieEngineVector3.add(
          atHeight(height),
          AutoMovieEngineVector3.scale(
            lateral,
            side === "left" ? split : -split,
          ),
        ),
        UP,
      ),
    };
  }
  function locked(lower: number): IAutoMovieMotionHumanBase.IHold[] {
    const height: number = lower - depth * measure.hipHeight;
    return [lock("left", height), lock("right", height)];
  }
  // The floor: where the climb stood, or behind the rope for a descent's
  // landing.
  function ground(side: AutoMovieHumanSide): IAutoMovieMotionHumanBase.IHold {
    return {
      effector: { type: "foot", side },
      target: {
        type: "surface",
        under:
          toes !== undefined
            ? toes[side]
            : AutoMovieEngineVector3.add(
                { ...atHeight(floor), y: floor },
                AutoMovieEngineVector3.add(
                  AutoMovieEngineVector3.scale(forward, -standOff),
                  AutoMovieEngineVector3.scale(
                    lateral,
                    side === "left" ? spread : -spread,
                  ),
                ),
              ),
      },
    };
  }
  function stance(
    at: string,
    held: readonly IAutoMovieMotionHumanBase.IHold[],
    prefer: IAutoMovieMotionHumanLieDown.IPose | undefined,
    duration: number = beat,
    fixed?: boolean,
  ): IRopeHoldsStep {
    return {
      stance: {
        time: at,
        holds: held,
        ...(prefer === undefined ? {} : { prefer }),
      },
      duration,
      ...(fixed === true ? { fixed } : {}),
    };
  }

  // A climb stands on the floor where it stood: its feet's places at entry.
  const planted: ReturnType<typeof readRopeEntryPair> | undefined = p.kind === "climb" ? readRopeEntryPair(context, "Toes") : undefined;
  if (planted?.success === false) return withContactWarnings(planted, preparedLine, gripping, bound);
  const toes: EnteredPair | undefined = planted?.value;
  const steps: IRopeHoldsStep[] = [];
  if (p.kind === "climb") {
    // Grip and lock, then draw up the lock whenever the lower hand rises.
    const stations: ReturnType<typeof prepareBaseRopeStations> =
      prepareBaseRopeStations(start, step, rise);
    if (!stations.success) return withContactWarnings(stations, preparedLine, gripping, bound, planted);
    const heights: Record<AutoMovieHumanSide, number> = {
      right: start,
      left: start - step,
    };
    const grips: Record<AutoMovieHumanSide, IAutoMovieMotionHumanBase.IHold> = {
      right: hand("right", heights.right),
      left: hand("left", heights.left),
    };
    let lower: number = heights.left;
    let feet: IAutoMovieMotionHumanBase.IHold[] = locked(lower);
    steps.push(
      stance("floor", [ground("left"), ground("right")], UPRIGHT),
      stance(
        "grip",
        [ground("left"), ground("right"), grips.right, grips.left],
        undefined,
      ),
      stance("lock", [grips.right, grips.left, ...feet], CLIMB),
    );
    for (const { side, height } of stations.value) {
      heights[side] = height;
      grips[side] = hand(side, height);
      steps.push(
        stance(
          `hand${steps.length}`,
          [grips.right, grips.left, ...feet],
          CLIMB,
        ),
      );
      const next: number = Math.min(heights.right, heights.left);
      if (next !== lower) {
        lower = next;
        feet = locked(lower);
        steps.push(
          stance(
            `lock${steps.length}`,
            [grips.right, grips.left, ...feet],
            CLIMB,
          ),
        );
      }
    }
  } else {
    // A descent from where the entering hands hold the rope: each cycle the
    // upper hand passes the lower by a step downward and the lock is let
    // down below it, each move no faster than the bound, until the feet
    // reach the floor and the hands let go.
    const speed: number = p.speed ?? descentRead!.value;
    if (speed <= 0)
      return withContactWarnings(ropeLineRefusal(
        "speed",
        speed,
        "a descent needs a positive speed bound",
        context.offset,
      ), preparedLine, gripping, bound, planted);
    const duration: number = Math.max(beat, (2 * step) / speed);
    let right: number = hands!.right.y;
    let left: number = hands!.left.y;
    // The feet's holds of the last stance, the left then the right.
    let feet: IAutoMovieMotionHumanBase.IHold[] = locked(Math.min(right, left));
    steps.push(
      stance(
        "onRope",
        [hand("right", right), hand("left", left), ...feet],
        CLIMB,
      ),
    );
    while (Math.max(right, left) - 2 * step >= start - step) {
      if (right >= left) right -= 2 * step;
      else left -= 2 * step;
      const held: IAutoMovieMotionHumanBase.IHold[] = feet;
      feet = locked(Math.min(right, left));
      steps.push(
        stance(
          `hand${steps.length}`,
          [hand("right", right), hand("left", left), ...held],
          CLIMB,
          duration,
          true,
        ),
        stance(
          `lock${steps.length + 1}`,
          [hand("right", right), hand("left", left), ...feet],
          CLIMB,
          duration,
          true,
        ),
      );
    }
    // The feet come down to the floor one at a time.
    const lockedRight: IAutoMovieMotionHumanBase.IHold = feet[1]!;
    steps.push(
      stance(
        "floorLeft",
        [ground("left"), lockedRight, hand("right", right), hand("left", left)],
        undefined,
        duration,
        true,
      ),
      stance(
        "floor",
        [
          ground("left"),
          ground("right"),
          hand("right", right),
          hand("left", left),
        ],
        undefined,
        duration,
        true,
      ),
      stance("release", [ground("left"), ground("right")], UPRIGHT),
    );
  }
  const timed: ReturnType<typeof ropeHoldsClock> = ropeHoldsClock(
    context,
    ropeHoldsOneFootAtATime(steps),
    p.manner,
  );
  if (!timed.success) return withContactWarnings(timed, preparedLine, gripping, bound, planted);
  const clock: IRopeHoldsClock = timed.value;
  const hanging: ReturnType<typeof AutoMovieMotionHumanBase.hang> = withContactWarnings(
    AutoMovieMotionHumanBase.hang(context, clock), preparedLine, gripping, bound, planted, timed,
  );
  const base: typeof hanging.value = hanging.value;
  if (base === null) return noHumanMotionValue(hanging);
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    yields: [],
    phases: clock.phases,
    base: { ...hanging, value: {
      ...base,
      ...(hanging.success ? {
        ends: p.kind === "climb" ? { kind: "hanging" } : { kind: "standing" },
      } : {}),
    } },
    parts: [
      prepareHumanPart({
        defaults: [
          beatRead.use,
          depthRead.use,
          splitRead.use,
          standOffRead.use,
          spreadRead.use,
          stepRead.use,
          ...(descentRead === undefined ? [] : [descentRead.use]),
        ],
      }),
    ],
  });
}
