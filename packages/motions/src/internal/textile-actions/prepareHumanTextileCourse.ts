import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanEntry,
  AutoMovieMotionHumanGrip,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanReach,
} from "../../authoring";
import type { AutoMovieMotionHumanTextile } from "../../everyday/AutoMovieMotionHumanTextile";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { joinHumanParts } from "../part-composition/joinHumanParts";

/** One arrival in a two-hand material course. */
interface ICourseKey extends AutoMovieMotionHumanTextile.IStroke {
  name: string;
}

/** Reach, hold selected material and move it through one course per arm. */
export function prepareHumanTextileCourse(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanTextile.ICourse>,
  material: "panel" | "cord" | "anchored-cord",
  course: readonly ICourseKey[],
  decisive?: string,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { prop, grasp, approach, hold, withdraw } = context.params;
  const final: ICourseKey | undefined = course.at(-1);
  if (final === undefined) throw new Error("A textile course must contain its final material key.");
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, prop);
  if (!binding.success) return binding;
  const reader: typeof binding.value = binding.value;
  const domain = reader.prop.soft;
  if (
    domain === undefined || !("lattice" in domain) ||
    (material === "panel" ? domain.lattice.columns < 2 : domain.lattice.columns !== 1) ||
    (material === "anchored-cord" && !domain.anchors.some(({ particle }) =>
      particle > 0 && particle < domain.lattice.rows - 1))
  )
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: prop,
      reason: `the action needs a ${material} soft textile domain`,
      fix: "place a matching textile, with an interior anchor for a lace",
    }, context.offset);
  if (grasp.left.particle === grasp.right.particle)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "grasp",
      value: grasp.left.particle,
      reason: "the hands cannot each drive the same textile particle",
      fix: "give each hand a separate material particle",
    }, context.offset);

  const sides: readonly AutoMovieHumanSide[] = ["left", "right"];
  for (const side of sides) {
    const free: IAutoMovieResult<AutoMovieHumanSide, IAutoMovieMotionError, null> =
      readHumanValidation(context, (): AutoMovieHumanSide =>
        AutoMovieMotionHumanEntry.free(context, { side, axis: `grasp.${side}` }),
      );
    if (!free.success) return free;
    const { particle } = grasp[side];
    if (!Number.isInteger(particle) || particle < 0 || particle >= domain.rest.length / 3 ||
        domain.anchors.some((anchor) => anchor.particle === particle))
      return refuseHumanMotion({
        kind: "parameter",
        axis: `grasp.${side}.particle`,
        value: particle,
        reason: "each hand needs a free particle of the authored textile",
        fix: "name a particle within that domain which has no static or moving anchor",
      }, context.offset);
  }
  const strokes: IAutoMovieMotionHumanPhases.IPhase<string>[] = [];
  for (const [index, key] of course.entries()) {
    const length = admitHumanNumericRange(key.name, key.seconds, {
      kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
    });
    if (!length.success) return length;
    strokes.push({
      name: index === 0 ? "grasped" : course[index - 1]!.name,
      length: length.value,
      fixed: true,
    });
  }
  const entered = admitHumanNumericRange("approach", approach, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!entered.success) return entered;
  const held = admitHumanNumericRange("hold", hold, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!held.success) return held;
  const withdrawn = admitHumanNumericRange("withdraw", withdraw, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!withdrawn.success) return withdrawn;
  const timing: IAutoMovieResult<IAutoMovieMotionHumanPhases<string>, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "approach", length: entered.value, fixed: true, event: false },
      ...strokes,
      { name: final.name, length: held.value, fixed: true },
      { name: "released", length: withdrawn.value, fixed: true },
    ],
  });
  if (!timing.success) return withContactWarnings(timing, entered, held, withdrawn);
  const phases: IAutoMovieMotionHumanPhases<string> = timing.value;
  const base: IAutoMovieMotionHumanPreparedPart =
    AutoMovieMotionHumanBase.entered(context, { phases });
  type Part = IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null>;
  const reaches: readonly Part[] = sides.map((side: AutoMovieHumanSide): Part => {
    const prepared: ReturnType<typeof AutoMovieMotionHumanReach.prepareArm> =
      AutoMovieMotionHumanReach.prepareArm(context, {
        phases,
        side,
        stages: [
          stage(side, "grasped", grasp[side].at),
          ...course.map((key: ICourseKey): IAutoMovieMotionHumanReach.IStage<string> =>
            stage(side, key.name, key.to[side], key === final ? "released" : key.name),
          ),
        ],
        back: "end",
        recourse: [],
      });
    return prepared.success
      ? { ...prepared, value: joinHumanParts([...prepared.value.base, prepared.value.part]) }
      : prepared;
  });
  const parts: readonly IAutoMovieMotionHumanAuthoring.IPartOutcome[] =
    reaches.every((reach: Part): boolean => reach.success)
      ? [...reaches, ...sides.map((side: AutoMovieHumanSide): ReturnType<typeof AutoMovieMotionHumanGrip.soft> =>
          AutoMovieMotionHumanGrip.soft(context, {
            phases, side, prop,
            particle: grasp[side].particle, time: "grasped", end: "released",
          }),
        )]
      : [...reaches.filter((reach: Part): boolean => reach.success),
          ...reaches.filter((reach: Part): boolean => !reach.success)];
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases, base, parts, ...(decisive === undefined ? {} : { decisive }),
  }), entered, held, withdrawn, timing);
}

/** Meet the material with the exact same socket the soft-boundary reader uses. */
function stage(
  side: AutoMovieHumanSide,
  time: string,
  target: IAutoMovieMotionFrameTarget,
  end: string = time,
): IAutoMovieMotionHumanReach.IStage<string> {
  return {
    type: "goal",
    start: time,
    end,
    touch: true,
    goal: { effector: { type: "hand", side, surface: "grip" }, target },
  };
}
