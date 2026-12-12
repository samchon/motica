import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import { motionActionContext } from "./motionActionContext";

/** Lift the free knee over the planted foot before a running takeoff. */
export function oneFootSportContext<Params extends object>(
  body: IAutoMovieMotionHumanBody,
  params: Params,
  side: AutoMovieHumanSide,
  props: readonly IAutoMovieMotionHumanProp[] = [],
): IAutoMovieMotionHumanActionContext<Params> {
  const standing: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const joints: IAutoMovieMotionHumanPosture["joints"] = {};
  for (const { bone, flexion, abduction, twist } of standing.entry.pose.joints)
    joints[bone] = [flexion ?? 0, abduction ?? 0, twist ?? 0];
  const free: AutoMovieHumanSide = side === "right" ? "left" : "right";
  // The swinging leg holds its angles throughout the support knee's
  // 70-degree compression. Drive the knee up so the sole stays off the floor.
  joints[`${free}UpperLeg`] = [75, 0, 0];
  joints[`${free}LowerLeg`] = [95, 0, 0];
  const bound: IAutoMovieMotionHumanActionContext<Params> = motionActionContext(body, params, {
    posture: { ...standing.entry.posture, joints, limbs: {} },
    supports: [{ part: `${side}Foot`, kind: "plant", support: { kind: "ground" } }],
    props,
  });
  return {
    ...bound,
    entry: {
      ...bound.entry,
      feet: {
        ...bound.entry.feet,
        [free]: { ...bound.entry.feet[free], planted: false },
      },
    },
  };
}
