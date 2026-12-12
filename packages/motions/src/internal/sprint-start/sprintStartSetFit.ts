import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBodyFitTypes,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanBodyFitFit } from "../body-fit/prepareHumanBodyFitFit";
import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import type { ISprintSetFitProps } from "./ISprintSetFitProps";
import { SPRINT_SET_VARIABLES } from "./SPRINT_SET_VARIABLES";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Fit sprint set support targets against the displayable body. */
export function sprintStartSetFit(
  props: ISprintSetFitProps,
  filmTime?: number,
): IAutoMovieResult<IAutoMovieMotionHumanBodyFitTypes.IResult, IAutoMovieMotionError, null> {
  const rear: AutoMovieHumanSide = props.front === "left" ? "right" : "left";
  const targets: IAutoMovieMotionHumanBodyFitTypes.ITarget[] = [];
  for (const side of ["left", "right"] as const) {
    targets.push({
      bone: `${side}Foot`,
      goal: props.feet[side].ankle,
      ...(props.placed ? {} : { axes: ["x", "z"] }),
      rotation: props.feet[side].rotation,
    });
    targets.push(...props.bridges[side]);
  }
  const seeded: IAutoMovieMotionHumanPosture["joints"] = {};
  for (const joint of props.seed.joints)
    seeded[joint.bone] = [
      joint.flexion ?? 0,
      joint.abduction ?? 0,
      joint.twist ?? 0,
    ];
  const fit: ReturnType<typeof prepareHumanBodyFitFit> = prepareHumanBodyFitFit(
    {
      body: props.body,
      variables: SPRINT_SET_VARIABLES,
    },
  );
  const solved: IAutoMovieMotionHumanBodyFitTypes.IResult = fit({
    posture: {
      ...props.posture,
      // Match the placed-arm consumer's bridge hand before reading the floor;
      // the body fit does not optimize fixed digit-shape coordinates.
      joints: {
        ...seeded,
        ...HumanHandShape("left", "bridge"),
        ...HumanHandShape("right", "bridge"),
      },
    },
    targets,
    angles: [
      {
        points: [
          [{ bone: `${props.front}UpperLeg` }],
          [{ bone: `${props.front}LowerLeg` }],
          [{ bone: `${props.front}Foot` }],
        ],
        degrees: props.knee,
      },
      {
        points: [
          [{ bone: `${rear}UpperLeg` }],
          [{ bone: `${rear}LowerLeg` }],
          [{ bone: `${rear}Foot` }],
        ],
        degrees: props.rear,
      },
      {
        points: [
          [{ bone: `${props.front}LowerLeg` }],
          [{ bone: `${props.front}UpperLeg` }],
          [{ bone: "leftUpperArm" }, { bone: "rightUpperArm" }],
        ],
        degrees: props.hip,
      },
    ],
    ...(props.centre === undefined ? {} : { centre: props.centre }),
    bearing: [
      // Body-scaled blocks leave the toes bearing on the track. The
      // placed plates supply both feet's full world targets themselves.
      ...(props.placed ? [] : [/^left(Foot|Toes)$/, /^right(Foot|Toes)$/]),
      // Each digit of the bridge bears on its own.
      /^leftThumbDistal$/,
      /^leftIndexDistal$/,
      /^rightThumbDistal$/,
      /^rightIndexDistal$/,
    ],
  });

  // The set needs a posture satisfying all the contact and measurement
  // rows. Further improvement of the preference within that feasible set
  // is a separate optimisation question (Wright and Tenny 2004, SIAM J.
  // Optim. 14(4), sec. 1, https://pages.cs.wisc.edu/~swright/papers/WriT04a.pdf).
  // The rows are judged by what a frame shows (`verification.md`): each
  // support within the film's site bound and attitude, each measured angle
  // and the centre within the fit's refinement resolution. The loop's exit
  // status only says whether sco met its own finer tolerance, so a set it
  // left a fraction of a millimetre off at its iteration limit stands.
  // The residuals read in millimetres.
  const site: number = AutoMovieEngineFilmTolerance.SITE * 1000;
  const refinement: number = AutoMovieEngineFilmTolerance.REFINEMENT * 1000;
  const sitesMet: boolean = solved.residuals.every(
    (
      residual: IAutoMovieMotionHumanBodyFitTypes.IResult["residuals"][number],
    ): boolean =>
      residual.point <= site &&
      residual.turn <= AutoMovieEngineFilmTolerance.SITE_ATTITUDE,
  );
  const measuresMet: boolean =
    solved.angles.every(
      (angle: number): boolean =>
        angle <= AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE,
    ) && solved.centre <= refinement;
  if (!sitesMet || !measuresMet)
    return refuseHumanMotion({
      kind: "reach",
      axis: "set",
      value: Math.max(
        solved.centre,
        ...solved.residuals.map(
          (
            r: IAutoMovieMotionHumanBodyFitTypes.IResult["residuals"][number],
          ): number => r.point,
        ),
      ),
      reason: `the sprint set did not meet its contacts, measured angles and centre: contacts ${solved.residuals.map((r: IAutoMovieMotionHumanBodyFitTypes.IResult["residuals"][number]): string => r.point.toFixed(2)).join(", ")} mm; angles ${solved.angles.map((angle: number): string => angle.toFixed(2)).join(", ")} degrees; centre ${solved.centre.toFixed(2)} mm (${solved.reason})`,
      fix: "use a stance whose contacts and measured set constraints are jointly reachable",
    }, filmTime);
  return { success: true, value: solved };
}
