import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHandToFace,
  IAutoMovieMotionHumanHandToFaceTask,
} from "@automovie/interface";

import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import { placeHumanActionResult } from "../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { admitTask } from "../held-prop/hand-to-face/admitTask";
import { handToFace } from "../held-prop/handToFace";
import { prepareHumanAuthoringResult } from "../part-composition/prepareHumanAuthoring";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Present an implied phone at the ear with the transport-paced task clock. */
export function mimedHandToFacePhone(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanHandToFace.IParams>,
): ReturnType<typeof prepareHumanAuthoringResult> {
  const { kind, hand, prop, point, grasp, other } = context.params;
  const task: IAutoMovieMotionHumanHandToFaceTask = admitTask(kind);
  if (task.type !== "named" || task.name !== "phone")
    return refuseHumanMotion({
      kind: "parameter",
      axis: "kind",
      value: task.type === "named" ? task.name : task.type,
      reason: "this hand-to-face action requires the phone task",
      fix: "select the phone task",
    });
  if (
    prop !== undefined ||
    point !== undefined ||
    grasp !== undefined ||
    other !== undefined
  )
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: prop ?? point ?? other ?? "grasp",
      reason: "the phone action uses an implied prop",
      fix: "omit the prop, point, grasp and support handle",
    });
  const free = admitHumanEntryFreeHand(context, {
    side: AutoMovieMotionHumanDominance.hand(context, hand),
    axis: "hand",
  });
  if (!free.success) return free;
  const side: AutoMovieHumanSide = free.value;
  const prepared: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(handToFace.plan(context), context);
  if (prepared.value === null) return noHumanMotionValue(prepared);
  const motion: IHumanPlan = {
    ...prepared.value,
    hands: [side],
  };
  const base = prepareHumanPlan(
    motion,
    context.carrier === undefined
      ? undefined
      : {
          name: handToFace.name,
          channels: [`${side}Arm`, `${side}Hand`],
          start: 0,
          end: motion.end,
        },
  );
  return prepareHumanAuthoringResult(context, {
    phases: { end: motion.end, events: () => [] },
    base: { ...prepared, value: base },
    parts: [],
    family: handToFace.name,
    decisive: "atEar",
    interrupts: handToFace.interrupts,
    overlay: handToFace.overlay,
  });
}
