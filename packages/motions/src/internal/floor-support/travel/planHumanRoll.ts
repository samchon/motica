import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPlan } from "../../action-preparation/IHumanPlan";
import {
  prepareHumanShapeBlend,
} from "../../pose-shape-blend/prepareHumanShapeBlend";
import {
  prepareHumanFramePoint,
} from "../../reference-frames/prepareHumanFramePoint";
import { prepareFloorEntryFeetCheck } from "../prepareFloorEntryFeetCheck";
import { HUMAN_ROLL_SAMPLES } from "./HUMAN_ROLL_SAMPLES";
import { HUMAN_ROLL_TUCK } from "./HUMAN_ROLL_TUCK";
import { prepareAnkleMid } from "./prepareAnkleMid";
import { prepareHeight } from "./prepareHeight";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";

/**
 * Plan a roll.
 * Parameter context: The action's context.
 * Returns: The plan.
 * When the entry is not standing on both feet.
 */
export function planHumanRoll<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IRoll<Instant>,
): IAutoMovieResult<IHumanPlan, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const sign: number = props.direction === "backward" ? -1 : 1;
  const end: number = props.phases.end;
  const fromAt: number = props.phases.time(props.start);
  const tuckAt: number = props.phases.time(props.tucked);
  const rollAt: number = props.phases.time(props.rolled);
  const riseAt: number = props.phases.time(props.risen);
  if (tuckAt <= fromAt || rollAt <= tuckAt || riseAt <= rollAt)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "risen",
      value: props.risen,
      reason: "the tuck, roll and rise need successive nonempty windows",
      fix: "place the three arrival instants after the opening in increasing time order",
    }], fromAt);
  const turnSpan: number = rollAt - tuckAt;
  const { start: from, tucked, rolled: over, risen, phases } = props;
  const crouchRatio: (t: number) => number = phases.ratio(from, tucked);
  const turnRatio: (t: number) => number = phases.ratio(tucked, over);
  const riseRatio: (t: number) => number = phases.ratio(over, risen);
  const feet = context.entry.feet;
  const planted: ReturnType<ReturnType<typeof prepareFloorEntryFeetCheck>> = prepareFloorEntryFeetCheck(
    "a roll crouches from both feet on the floor",
    "stand before the roll",
  )(feet.left.planted, feet.right.planted, context.offset, context.entry.posture.root);
  if (!planted.success) return planted;
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const ankles: IAutoMovieVector3 = {
    x: (feet.left.ankle.x + feet.right.ankle.x) / 2,
    y: (feet.left.ankle.y + feet.right.ankle.y) / 2,
    z: (feet.left.ankle.z + feet.right.ankle.z) / 2,
  };
  const floor: number = ankles.y;
  const forward: IAutoMovieVector3 = prepareHumanFramePoint({
    origin: { x: 0, y: 0, z: 0 },
    yaw: entry.yaw,
  })({ x: 0, y: 0, z: sign });

  // A posture of the joints blended toward the tuck, turned, at the origin:
  // the entry's joints the tuck leaves alone stay as they are.
  const joints: (ratio: number) => IAutoMovieMotionHumanPosture["joints"] =
    prepareHumanShapeBlend(entry.joints, {
      ...entry.joints,
      ...HUMAN_ROLL_TUCK,
    });
  const tuckedJoints: IAutoMovieMotionHumanPosture["joints"] = joints(1);
  function posed(
    angles: IAutoMovieMotionHumanPosture["joints"],
    turn: number,
  ): IAutoMovieMotionHumanPosture {
    return {
      ...entry,
      root: { x: 0, y: 0, z: 0 },
      pitch: entry.pitch + sign * turn,
      joints: angles,
      limbs: {},
    };
  }
  const ankleMid: (
    posture: IAutoMovieMotionHumanPosture,
  ) => IAutoMovieVector3 = prepareAnkleMid(body);

  // The crouch: the ankles kept where they stood.
  function prepareCrouched(
    stand: IAutoMovieVector3,
  ): (ratio: number) => IAutoMovieMotionHumanPosture {
    return (ratio: number): IAutoMovieMotionHumanPosture => {
      const posture: IAutoMovieMotionHumanPosture = posed(joints(ratio), 0);
      const local: IAutoMovieVector3 = ankleMid(posture);
      return {
        ...posture,
        root: {
          x: stand.x - local.x,
          y: stand.y - local.y,
          z: stand.z - local.z,
        },
      };
    };
  }

  // The roll's table: the root's height above the lowest centre and its
  // travel along the floor, both by the turn.
  const heightOf: (posture: IAutoMovieMotionHumanPosture) => number =
    prepareHeight(body);
  const heights: number[] = [];
  for (let k: number = 0; k <= HUMAN_ROLL_SAMPLES; k++)
    heights.push(heightOf(posed(tuckedJoints, (360 * k) / HUMAN_ROLL_SAMPLES)));
  const travels: number[] = [0];
  const step: number = (2 * Math.PI) / HUMAN_ROLL_SAMPLES;
  for (let k: number = 1; k <= HUMAN_ROLL_SAMPLES; k++)
    travels.push(
      travels[k - 1]! + ((heights[k - 1]! + heights[k]!) / 2) * step,
    );
  function prepareTable(values: readonly number[]): (turn: number) => number {
    return (turn: number): number => {
      const index: number = (turn / 360) * HUMAN_ROLL_SAMPLES;
      const k: number = Math.min(HUMAN_ROLL_SAMPLES - 1, Math.floor(index));
      return values[k]! + (values[k + 1]! - values[k]!) * (index - k);
    };
  }
  const travel: (turn: number) => number = prepareTable(travels);
  const height: (turn: number) => number = prepareTable(heights);
  const opening: number = heights[0]!;
  const crouching: (ratio: number) => IAutoMovieMotionHumanPosture =
    prepareCrouched(ankles);
  const start: IAutoMovieVector3 = crouching(1).root;
  function rolled(turn: number): IAutoMovieMotionHumanPosture {
    const posture: IAutoMovieMotionHumanPosture = posed(tuckedJoints, turn);
    const along: number = travel(turn);
    return {
      ...posture,
      joints: { ...tuckedJoints },
      root: {
        x: start.x + forward.x * along,
        y: floor + height(turn) - opening + start.y - floor,
        z: start.z + forward.z * along,
      },
    };
  }
  const local: IAutoMovieVector3 = ankleMid(posed(tuckedJoints, 0));
  const root: IAutoMovieVector3 = rolled(360).root;
  const rising: (ratio: number) => IAutoMovieMotionHumanPosture =
    prepareCrouched({
      x: root.x + local.x,
      y: root.y + local.y,
      z: root.z + local.z,
    });

  const contacts: IAutoMovieMotionHumanContactWindow[] = [
    ...(["leftFoot", "rightFoot"] as const).flatMap(
      (
        part: "leftFoot" | "rightFoot",
      ): IAutoMovieMotionHumanContactWindow[] => [
        {
          part,
          kind: "plant",
          start: 0,
          end: tuckAt / end,
          support: { kind: "ground" },
        },
        {
          part,
          kind: "plant",
          start: rollAt / end,
          end: 1,
          support: { kind: "ground" },
        },
      ],
    ),
    {
      part: "back",
      kind: "lie",
      start: (tuckAt + 0.3 * turnSpan) / end,
      end: (tuckAt + 0.7 * turnSpan) / end,
      support: { kind: "ground" },
    },
    {
      part: "seat",
      kind: "lie",
      start: (tuckAt + (sign > 0 ? 0.7 : 0.1) * turnSpan) / end,
      end: (tuckAt + (sign > 0 ? 0.9 : 0.3) * turnSpan) / end,
      support: { kind: "ground" },
    },
  ];
  const value: IHumanPlan = {
    end,
    events: [],
    contacts,
    base: { kind: "standing" },
    posture: (t: number): IAutoMovieMotionHumanPosture => {
      const held: number = Math.min(end, Math.max(0, t));
      if (held < tuckAt) return crouching(crouchRatio(held));
      if (held < rollAt) return rolled(360 * turnRatio(held));
      return rising(1 - riseRatio(held));
    },
  };
  return { success: true, value };
}
