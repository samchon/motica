import { AutoMovieEngineMath, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanFoot,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  prepareHumanFootPoint,
} from "../../../dance-choreography/prepareHumanFootPoint";
import type { StaggerPendulum } from "../StaggerPendulum";
import {
  STAGGER_ADAPTED_TOLERANCE,
} from "../stagger-bounds/STAGGER_ADAPTED_TOLERANCE";
import { STAGGER_LATERAL } from "../stagger-bounds/STAGGER_LATERAL";
import { STAGGER_REACTION } from "../stagger-bounds/STAGGER_REACTION";
import { STAGGER_STEP_LENGTH } from "../stagger-bounds/STAGGER_STEP_LENGTH";
import { STAGGER_STEP_TIME } from "../stagger-bounds/STAGGER_STEP_TIME";
import { STAGGER_TRANSFER } from "../stagger-bounds/STAGGER_TRANSFER";
import {
  projectStaggerVectorToFloor,
} from "../stagger-pendulum/projectStaggerVectorToFloor";
import type {
  IStaggerRecoveryState,
} from "../stagger-recover/IStaggerRecoveryState";
import type {
  IStaggerRecoveryStep,
} from "../stagger-recover/IStaggerRecoveryStep";
import type { IStaggerStepResult } from "./IStaggerStepResult";
import type {
  IStaggerStepFootPoints,
} from "./prepare-stagger-step/IStaggerStepFootPoints";

/**
 * Prepare to take one step on the pendulum.
 *
 * @param pendulum The pendulum.
 * @param admit Whether the legs hold a candidate step, read at the
 *   pendulum's state before the step, at the given instants, whose feet cross
 *   when the flag says so (`staggerAdmission`); every landing is the aimed
 *   one when absent, the pendulum alone.
 * @returns The reader of a step, by the state it starts from, the stepping
 *   foot, the seconds both feet bear before the weight shifts, and whether
 *   this is a sideways push's first step with the leg it unloads
 *   (`staggerBounds.LATERAL`): whether it catches the body, whether the
 *   landing crosses, and the state advanced through the step.
 */
export function prepareStaggerStep(
  pendulum: StaggerPendulum,
  admit?: (
    state: IStaggerRecoveryState,
    step: IStaggerRecoveryStep,
    instants: readonly number[],
    crossing: boolean,
  ) => boolean,
): (
  state: IStaggerRecoveryState,
  side: AutoMovieHumanSide,
  reaction: number,
  unloaded: boolean,
) => IStaggerStepResult {
  const body: StaggerPendulum["body"] = pendulum.body;
  const flat: typeof projectStaggerVectorToFloor = projectStaggerVectorToFloor;
  const REACTION: typeof STAGGER_REACTION = STAGGER_REACTION;
  const TRANSFER: typeof STAGGER_TRANSFER = STAGGER_TRANSFER;
  const LATERAL: typeof STAGGER_LATERAL = STAGGER_LATERAL;
  const STEP_TIME: typeof STAGGER_STEP_TIME = STAGGER_STEP_TIME;
  const STEP_LENGTH: typeof STAGGER_STEP_LENGTH = STAGGER_STEP_LENGTH;
  const { centre, forward, across, entered, width, length }: StaggerPendulum =
    pendulum;
  const reactionTime: number = REACTION.seconds;
  const transferTime: number = TRANSFER.seconds;
  const unloadedTransfer: number =
    LATERAL.footOff * (reactionTime + transferTime) - reactionTime;
  const unloadedSwing: number =
    (LATERAL.swing * (STEP_TIME.forward + STEP_TIME.backward)) / 2;
  const points: Record<AutoMovieHumanSide, IStaggerStepFootPoints> = {
    left: {
      ball: prepareHumanFootPoint(body, "left", "ball")(),
      heel: prepareHumanFootPoint(body, "left", "heel")(),
      sole: prepareHumanFootPoint(body, "left", "sole")(),
    },
    right: {
      ball: prepareHumanFootPoint(body, "right", "ball")(),
      heel: prepareHumanFootPoint(body, "right", "heel")(),
      sole: prepareHumanFootPoint(body, "right", "sole")(),
    },
  };
  return (
    state: IStaggerRecoveryState,
    side: AutoMovieHumanSide,
    reaction: number,
    unloaded: boolean,
  ): IStaggerStepResult => {
    const stance: AutoMovieHumanSide = side === "left" ? "right" : "left";
    const read: IStaggerStepFootPoints = points[side];
    let moved: IStaggerRecoveryState =
      reaction > 0 ? pendulum.bear(state, ["left", "right"], reaction) : state;

    // The leg a sideways push unloads leaves the floor sooner and swings
    // longer than a forward or backward step's (`LATERAL`).
    moved = pendulum.transfer(
      moved,
      stance,
      unloaded ? unloadedTransfer : transferTime,
    );
    const from: IAutoMovieMotionHumanFoot.IPlacement = moved.feet[side];
    const swing: number = unloaded
      ? unloadedSwing
      : pendulum.bound(
          flat(
            AutoMovieEngineVector3.subtract(
              AutoMovieEngineVector3.add(centre, pendulum.xi(moved)),
              from.ankle,
            ),
          ),
          STEP_TIME,
        );
    const start: number = moved.t;

    // Over the swing the stance foot alone bears, its centre of pressure
    // held where the weight shift ended, the stance foot's point nearest the
    // extrapolated centre of mass at lift-off.
    moved = pendulum.hold(moved, swing);
    const land: number = moved.t;

    // The aim: the landing point where the extrapolated centre of mass will
    // be once the landed foot has taken the weight, over the measured weight
    // shift (`StaggerPendulum.loaded`).
    const goal: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      centre,
      pendulum.loaded(moved, transferTime),
    );
    const ball: IAutoMovieVector3 = read.ball(from);
    const heel: IAutoMovieVector3 = read.heel(from);
    const toes: IAutoMovieVector3 = flat(
      AutoMovieEngineVector3.subtract(ball, heel),
    );
    const sole: IAutoMovieVector3 = read.sole(from);
    const aim: IAutoMovieVector3 = flat(
      AutoMovieEngineVector3.subtract(goal, sole),
    );
    const aimed: number = AutoMovieEngineVector3.length(aim);
    const toeLength: number = AutoMovieEngineVector3.length(toes);
    const ratio: number =
      aimed > 0 && toeLength > 0
        ? AutoMovieEngineVector3.dot(aim, toes) / (aimed * toeLength)
        : 0;
    const lands: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
      sole,
      ratio >= 0 ? heel : ball,
    )(Math.abs(ratio));
    const wanted: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      from.ankle,
      flat(AutoMovieEngineVector3.subtract(goal, lands)),
    );

    // The region: the step's length from where the foot stood beside the
    // stance foot.
    const beside: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      moved.feet[stance].ankle,
      flat(
        AutoMovieEngineVector3.subtract(
          entered[side].ankle,
          entered[stance].ankle,
        ),
      ),
    );
    function reached(ankle: IAutoMovieVector3): IAutoMovieVector3 {
      const travel: IAutoMovieVector3 = flat(
        AutoMovieEngineVector3.subtract(ankle, beside),
      );
      const longest: number =
        pendulum.bound(travel, STEP_LENGTH) * body.measure.stature;
      const distance: number = AutoMovieEngineVector3.length(travel);
      return distance > longest
        ? AutoMovieEngineVector3.add(
            beside,
            AutoMovieEngineVector3.scale(travel, longest / distance),
          )
        : ankle;
    }
    const ankle0: IAutoMovieVector3 = reached(wanted);

    // A landing on the stance foot's far side, or nearer it than the feet
    // stand side by side, crosses it: it lands in front of it or behind it,
    // at least a sole's length ahead of or behind the stance foot, the one
    // nearer the aim.
    const sign: number = side === "left" ? 1 : -1;
    const crossing: boolean =
      sign *
        AutoMovieEngineVector3.dot(
          AutoMovieEngineVector3.subtract(ankle0, moved.feet[stance].ankle),
          across,
        ) <
      width;
    function crossed(way: number): IAutoMovieVector3 {
      const ahead: number = AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(ankle0, moved.feet[stance].ankle),
        forward,
      );
      const shift: number =
        way > 0 ? Math.max(0, length - ahead) : Math.min(0, -length - ahead);
      return reached(
        AutoMovieEngineVector3.add(
          ankle0,
          AutoMovieEngineVector3.scale(forward, shift),
        ),
      );
    }
    function off(ankle: IAutoMovieVector3): number {
      return AutoMovieEngineVector3.length(
        flat(AutoMovieEngineVector3.subtract(ankle, wanted)),
      );
    }
    function crosses(ankle: IAutoMovieVector3): boolean {
      return (
        sign *
          AutoMovieEngineVector3.dot(
            AutoMovieEngineVector3.subtract(ankle, moved.feet[stance].ankle),
            across,
          ) <
        width
      );
    }
    const sides: IAutoMovieVector3[] = crossing
      ? ((
          front: IAutoMovieVector3,
          back: IAutoMovieVector3,
        ): IAutoMovieVector3[] =>
          off(front) <= off(back) ? [front, back] : [back, front])(
          crossed(1),
          crossed(-1),
        )
      : [ankle0];
    function stepTo(ankle: IAutoMovieVector3): IStaggerRecoveryStep {
      return {
        side,
        from,
        to: { ankle: { ...ankle, y: from.ankle.y }, rotation: from.rotation },
        start,
        land,
      };
    }
    let chosen: IAutoMovieVector3 = sides[0]!;
    if (admit !== undefined) {
      // The centre of mass's trajectory up to the touch-down does not depend on
      // where the foot lands, so each candidate landing is admitted on the
      // same trajectory: the stance leg at mid-swing once, then the aimed
      // landing, the other side of a crossing, and else the farthest point
      // the legs hold on the way back to where the foot stood beside the
      // stance foot, as a step past the legs' reach shortens toward the
      // stance foot (step adaptation, Khadiv et al. 2016), bisected to
      // `ADAPTED` of the way, its admission taken as monotone along it.
      const admits: NonNullable<typeof admit> = admit;
      function landing(ankle: IAutoMovieVector3): boolean {
        return admits(moved, stepTo(ankle), [land], crosses(ankle));
      }
      if (!admit(moved, stepTo(sides[0]!), [(start + land) / 2], false))
        return { done: null, crossing, state };
      const held: IAutoMovieVector3 | undefined = sides.find(landing);
      if (held !== undefined) chosen = held;
      else {
        const toward: (ratio: number) => IAutoMovieVector3 =
          AutoMovieEngineVector3.prepareLerp(beside, sides[0]!);
        if (!landing(beside)) return { done: null, crossing, state };
        chosen = toward(
          AutoMovieEngineMath.bracketedBisection(
            (ratio: number): boolean => landing(toward(ratio)),
            0,
            1,
            STAGGER_ADAPTED_TOLERANCE,
            "lower",
          ),
        );
      }
    }
    const to: IAutoMovieMotionHumanFoot.IPlacement = stepTo(chosen).to;
    const landed: IStaggerRecoveryState = {
      feet: { ...moved.feet, [side]: to },
      phases: moved.phases,
      steps: [...moved.steps, { side, from, to, start, land }],
      s: moved.s,
      v: moved.v,
      t: moved.t,
    };

    // From the touch-down both feet may bear, but a foot takes no weight as
    // it touches down: the centre of pressure stays where the swing held it
    // until the next weight shift, or the close's, carries it onto the
    // landed foot (`StaggerPendulum.transfer`), so it never jumps.

    // Caught once the extrapolated centre of mass lies inside the base the
    // two feet now make, the zero-step capture region (Koolen et al. 2012).
    return {
      done: pendulum.captured(landed),
      crossing: crosses(chosen),
      state: landed,
    };
  };
}
