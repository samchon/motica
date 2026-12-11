import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffectorHand,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanRitual,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** The sign of the cross's instants: one per touched region. */
type CrossInstant = "start" | "approach" | IAutoMovieMotionHumanRitual.ICrossRegion | "end";

/**
 * The sign of the cross: the hand's middle fingertip reaches the forehead,
 * then the sternum and the two shoulders in the rite's order, each segment an
 * aimed movement over the measured distance between the regions, and the arm
 * comes back over the transport of its reach from the last shoulder.
 */
export function touchSignOfCross(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRitual.ISignOfCross>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const hand: AutoMovieHumanSide = context.params.hand ?? "right";
  const regions: readonly IAutoMovieMotionHumanRitual.ICrossRegion[] =
    (context.params.rite ?? "latin") === "latin"
      ? ["forehead", "sternum", "shoulderLeft", "shoulderRight"]
      : ["forehead", "sternum", "shoulderRight", "shoulderLeft"];
  const effector: IAutoMovieMotionHumanEffectorHand = {
    type: "hand",
    side: hand,
    surface: "middlePad",
  };
  function travel(region: IAutoMovieMotionHumanRitual.ICrossRegion): ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> {
    return AutoMovieMotionHumanReach.prepareMeasure(context, {
      limb: hand === "left" ? "leftArm" : "rightArm",
      side: hand,
      target: { type: "site", site: region },
      effector,
    })(0);
  }
  const last: IAutoMovieMotionHumanRitual.ICrossRegion = regions[regions.length - 1]!;
  const points: IAutoMovieVector3[] = [];
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  for (const region of regions) {
    const point: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
      AutoMovieMotionHumanFrame.prepareAt(context, { target: { type: "site", site: region } })(0);
    warnings.push(...(point.warnings ?? []));
    if (!point.success) errors.push(...point.errors);
    else points.push(point.value.position);
  }
  const approach: ReturnType<typeof travel> = travel(regions[0]!);
  const recovery: ReturnType<typeof travel> = travel(last);
  warnings.push(...(approach.warnings ?? []), ...(recovery.warnings ?? []));
  if (errors.length !== 0 || !approach.success || !recovery.success)
    return {
      success: false,
      value: null,
      errors: [...errors, ...(approach.success ? [] : approach.errors), ...(recovery.success ? [] : recovery.errors)],
      ...(warnings.length === 0 ? {} : { warnings }),
    };
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"approach" | IAutoMovieMotionHumanRitual.ICrossRegion>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        {
          name: "approach",
          length: { type: "aimed", reach: approach.value.travel, target: 0 },
          event: false,
        },
        ...regions.slice(0, -1).map(
          (region: IAutoMovieMotionHumanRitual.ICrossRegion, i: number) => ({
            name: region,
            length: {
              type: "aimed" as const,
              reach: AutoMovieEngineVector3.distance(points[i]!, points[i + 1]!),
              target: 0,
            },
          }),
        ),
        { name: last, length: { type: "transport", reach: recovery.value.travel } },
      ],
    });
  if (!clock.success) return withContactWarnings(clock, { warnings });
  const phases: IAutoMovieMotionHumanPhases<CrossInstant> = clock.value;
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    interrupts: {},
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanReach.arm(context, {
        phases,
        side: hand,
        stages: regions.map((region: IAutoMovieMotionHumanRitual.ICrossRegion) => ({
          type: "goal" as const,
          goal: { effector, target: { type: "site" as const, site: region } },
          start: region,
        })),
        back: "end",
        shape: "flat",
        recourse: [],
      }),
    ],
    decisive: "forehead",
  });
  return withContactWarnings(prepared, { warnings }, clock);
}
