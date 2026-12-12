import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCover,
  IAutoMovieMotionHumanCoverPeek,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionError,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanLook } from "../../authoring/AutoMovieMotionHumanLook";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanTrunk } from "../../authoring/AutoMovieMotionHumanTrunk";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import type { ICoverFace } from "./ICoverFace";
import { readCoverWall } from "./readCoverWall";
import { refuseCoverWall } from "./refuseCoverWall";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * A quick peek past a wall's end: from the standing entry the body above the
 * hips tilts over the planted feet until the head crosses the plane through
 * the face's end by the exposure, the head turned along the hidden side; it
 * holds for a look and tilts back.
 *
 * Doctrine exposes only as much of the head as observation needs (FM 3-06.11,
 * 2002, ch. 3, "Movement around corners"), and trainers time the peek to be
 * well under a second, inside an opponent's reaction lag of 1 to 1.5 s
 * (Police1, "Peering around corners while clearing a building"). The tilt out
 * and back are free movements of the head over its travel, timed by the
 * body (`IAutoMovieMotionHumanPhasesTransport`), and the hold is the
 * parameter's.
 *
 * The tilt is rigid about the hip joints (`share: "hips"`), so the head moves
 * `h·sin(angle)` sideways for a head `h` above the hips: the angle is the
 * asin of the needed shift over that height. The trunk owner keeps the legs
 * on their plants and refuses an angle the hips cannot take.
 * Parameter context: The action's context, standing beside the wall.
 * Parameter p: The peek.
 * Returns: The peek's act, ending in the entry stance.
 * Refuses (affordance, `side`) when a foot or the head is already past the
 * end, and (reach, `exposure`) when the shift exceeds the head's height above
 * the hips; the trunk owner refuses (parameter, `angle`) a tilt beyond the
 * hips' range.
 */
export function coverPeek(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCover.IParams>,
  p: IAutoMovieMotionHumanCoverPeek,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const wall: ReturnType<typeof readCoverWall> = readCoverWall(context, p.wall, p.face);
  if (!wall.success) return wall;
  const face: ICoverFace = wall.value;
  const out: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    face.axis,
    p.side === "left" ? -1 : 1,
  );
  const end: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    face.center,
    AutoMovieEngineVector3.scale(out, face.half),
  );
  function entered(link: string): ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> {
    return AutoMovieMotionHumanFrame.prepareAt(context, {
      target: { type: "link", link },
    })(0);
  }
  function past(point: IAutoMovieVector3): number {
    return AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(point, end),
      out,
    );
  }
  const warnings: IAutoMovieMotionError[] = [...(wall.warnings ?? [])];
  for (const toes of ["leftToes", "rightToes"]) {
    const foot: ReturnType<typeof entered> = entered(toes);
    if (!foot.success) return withContactWarnings(foot, { warnings });
    warnings.push(...(foot.warnings ?? []));
    if (past(foot.value.position) >= 0)
      return withContactWarnings(refuseCoverWall(
        "side",
        p.side,
        "a foot is already past the wall's end",
        context.offset,
    ), { warnings });
  }
  // The exposure and the hold the law states, or the defaults table's.
  function given(
    value: number | undefined,
    key: IAutoMovieMotionHumanDefault.INumericValue["key"],
  ): IGiven {
    if (value !== undefined) return { value };
    const read: IAutoMovieMotionHumanDefault.INumbered =
      AutoMovieMotionHumanDefaults.number(context, { key });
    return { value: read.value, use: read.use };
  }
  const exposed: IGiven = given(p.exposure, "cover.exposure");
  const exposure: number = exposed.value;
  const crown: ReturnType<typeof entered> = entered("head");
  if (!crown.success) return withContactWarnings(crown, { warnings });
  const left: ReturnType<typeof entered> = entered("leftUpperLeg");
  if (!left.success) return withContactWarnings(left, { warnings }, crown);
  const right: ReturnType<typeof entered> = entered("rightUpperLeg");
  if (!right.success) return withContactWarnings(right, { warnings }, crown, left);
  warnings.push(...(crown.warnings ?? []), ...(left.warnings ?? []), ...(right.warnings ?? []));
  const head: IAutoMovieVector3 = crown.value.position;
  // The tilt turns about the line through the hip joints, the thighs' origins.
  const hips: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
    left.value.position,
    right.value.position,
  )(0.5);
  const shift: number = exposure - past(head);
  if (shift <= 0)
    return withContactWarnings(refuseCoverWall(
      "side",
      p.side,
      "the head is already past the wall's end",
      context.offset,
    ), { warnings });
  const height: number = head.y - hips.y;
  if (shift >= height)
    return withContactWarnings(humanValidationFailure(context, [{
      kind: "reach",
      axis: "exposure",
      value: exposure,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: exposure - shift + height,
        unit: "m",
        open: "maximum",
      },
      reason: "the head cannot tilt that far past the wall's end from here",
      fix: "stand nearer the end or ask less exposure",
    }]), { warnings });

  const held: IGiven = given(p.hold, "cover.hold");
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<Instant>> =
    AutoMovieMotionHumanPhases.sequenceResult<Instant>(context, {
      phases: [
        {
          name: "out",
          length: { type: "transport", reach: shift },
          event: false,
        },
        { name: "peekOut", length: held.value },
        { name: "peekBack", length: { type: "transport", reach: shift } },
      ],
    });
  if (!clock.success) return withContactWarnings(clock, { warnings });
  const phases: IAutoMovieMotionHumanPhases<Instant> = clock.value;
  // The tilt points along the out direction from the hips; the gaze looks
  // behind the face from the end, at the head's height.
  const along: IAutoMovieMotionFrameTarget = world(
    AutoMovieEngineVector3.add(hips, out),
  );
  const hidden: IAutoMovieMotionFrameTarget = world(
    AutoMovieEngineVector3.add(
      { ...end, y: head.y },
      AutoMovieEngineVector3.scale(face.normal, -LOOK),
    ),
  );
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    yields: [],
    phases,
    // The entry stance held still: a peek lasts about a second, too short for
    // the quiet stand's settling and sway, and the feet stay where they were.
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanTrunk.lean(context, {
        phases,
        start: "out",
        end: "end",
        rise: phases.time("peekOut") - phases.time("out"),
        fall: phases.time("end") - phases.time("peekBack"),
        toward: { type: "target", target: along },
        angle: (Math.asin(shift / height) * 180) / Math.PI,
        share: "hips",
      }),
      AutoMovieMotionHumanLook.at(context, {
        phases,
        start: "out",
        end: "end",
        target: hidden,
        recruit: "head",
        track: "frozen",
      }),
      prepareHumanPart({
        defaults: [
          ...(exposed.use === undefined ? [] : [exposed.use]),
          ...(held.use === undefined ? [] : [held.use]),
        ],
      }),
    ],
  }), { warnings }, clock);
}

/**
 * A value the law states or the defaults table gives, with the use it records.
 */
interface IGiven {
  value: number;
  use?: IAutoMovieMotionHumanDefault.IUse;
}

/**
 * The peek's instants.
 */
type Instant = "start" | "out" | "peekOut" | "peekBack" | "end";

/**
 * A fixed world frame at a point.
 */
function world(position: IAutoMovieVector3): IAutoMovieMotionFrameTarget {
  return {
    type: "world",
    transform: { position, rotation: { x: 0, y: 0, z: 0, w: 1 } },
  };
}

/**
 * How far behind the face the gaze is aimed, metres: any point on the hidden
 * side's line gives the same head turn, so one metre is a direction only.
 */
const LOOK: number = 1;
