import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import {
  findHumanProp,
} from "../action-placement";
import { prepareHumanPropSite } from "../object-articulation/prepareHumanPropSite";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { readStagedHangHold } from "../suspension-exercise/readStagedHangHold";
import {
  prepareHumanPerformanceProp,
} from "./prepareHumanPerformanceProp";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A named point of a prop as a world frame at a film second: where the prop
 * itself places a part it moves (`IAutoMovieMotionHumanProp.point`, a pedal on
 * its crank, a stirrup on a trotting horse), with the performance's
 * articulation state at that second composed on it, its rotation the part's
 * own or else the prop's; otherwise the prop's displayed frame composed with
 * the point's own frame on the externally posed material (the same state
 * composed on it), the driven articulation, or the rest model. A contact planted on a moving part is held in that part's
 * frame. A point the prop names without a frame keeps the prop's own rotation.
 * Parameter self: The performance.
 * Parameter subject: The prop.
 * Parameter id: The point's name.
 * Returns the point's world frame in metres at each film second. A missing
 * prop or point yields a finding and null. A rejected articulation may
 * still provide a world frame alongside its findings.
 */
export function prepareHumanPerformanceSite(
  self: IHumanPerformanceState,
  subject: string,
  id: string,
): (t: number) => ReturnType<ReturnType<typeof prepareHumanPropSite>> {
  const state: IAutoMovieMotionHumanPerformanceState.IPropState | undefined =
    findHumanProp(self, subject);
  if (state === undefined)
    return (t: number): ReturnType<typeof refuseHumanMotion> => refuseHumanMotion({
      kind: "affordance",
      axis: "support",
      value: subject,
      reason: `no prop ${subject} is in the performance`,
      fix: "name a prop of the performance",
    }, t);
  const frame: IAutoMovieMotionHumanPropReader["frame"] =
    prepareHumanPerformanceProp(self, subject);
  const staged: ReturnType<typeof readStagedHangHold> = readStagedHangHold(
    subject,
    id,
  );
  if (staged === undefined) return prepareHumanPropSite(state, frame, id);

  const base: ReturnType<typeof prepareHumanPropSite> =
    prepareHumanPropSite(state, frame, staged.of.site);
  const { transform, axes }: typeof staged = staged;
  return prepareHumanPropSite(
    state,
    frame,
    id,
    (t: number): ReturnType<typeof base> => {
      const original: ReturnType<typeof base> = base(t);
      if (original.value === null) return original;
      const here: IAutoMovieRigidTransform = original.value;
      const value: IAutoMovieRigidTransform = axes === "world"
        ? {
            position: AutoMovieEngineVector3.add(
              here.position,
              transform.position,
            ),
            rotation: AutoMovieEngineQuaternion.normalize(
              AutoMovieEngineQuaternion.multiply(
                here.rotation,
                transform.rotation,
              ),
            ),
          }
        : AutoMovieEngineRigidTransform.prepareCompose(here)(transform);
      return { ...original, value };
    },
  );
}
