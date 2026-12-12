import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanClimbLadder,
  IAutoMovieResult,
} from "@automovie/interface";

import { HumanLadder } from "../climbing/HumanLadder";
import type { IBaseClimbCourse as IClimbPlan } from "../climbing/IBaseClimbCourse";
import { planTreeClimb } from "../climbing/planTreeClimb";
import { prepareLadderCourse } from "../climbing/prepareLadderCourse";
import { prepareLadderDescent } from "../climbing/prepareLadderDescent";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { prepareBaseRopeCourse } from "../jump-rope/prepareBaseRopeCourse";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { planLadderAccess } from "../support-contacts/planLadderAccess";
import { planHumanHang } from "../suspension-exercise/planHumanHang";
import type { IHumanPlan } from "./IHumanPlan";
import { placeHumanActionResult } from "./placeHumanActionResult";
import { prepareBaseHandsCourse } from "./prepareBaseHandsCourse";

/** Bind the fixed geometry and use the existing access or branch course. */
function prepareCourse(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IMeasureClimb,
  start: number,
  horizon?: number,
): IAutoMovieResult<IClimbPlan, IAutoMovieMotionError, IClimbPlan | null> {
  const { route, hands }: IAutoMovieMotionHumanBase.IMeasureClimb = props;
  if (route.type !== "rope" && hands !== undefined && !(hands.includes("left") && hands.includes("right")))
    return refuseHumanMotion({
      kind: "affordance", axis: "hands", value: hands,
      reason: "the staged courses require both hands",
      fix: "stage a two-handed ladder, branch or hand-over-hand course",
    });
  const { offset }: IAutoMovieMotionHumanActionContext = context;
  const at: IAutoMovieMotionHumanActionContext = {
    ...context,
    offset: offset + start,
  };
  switch (route.type) {
    case "ladder": {
      const count: number = Math.abs(route.rungs);
      if (!(Number.isInteger(count) && count > 0))
        return refuseHumanMotion({
          kind: "parameter", axis: "route.rungs", value: route.rungs,
          reason: "the course changes by a nonzero whole number of rungs",
          fix: "give a positive rung count for ascent or a negative count for descent",
        });
      const direction: IAutoMovieMotionHumanClimbLadder.Direction = route.rungs < 0
        ? "down"
        : "up";
      if (route.landing?.direction !== undefined && route.landing.direction !== direction)
        return refuseHumanMotion({
          kind: "parameter", axis: "route.landing.direction", value: route.landing.direction,
          reason: "the landing direction and signed rung count disagree",
          fix: "match the landing direction to the sign of rungs",
        }, at.offset);
      const ladder: ReturnType<typeof HumanLadder> = HumanLadder(at, route.ladder);
      if (!ladder.success) return ladder;
      if (route.landing === undefined) {
        if (direction === "down")
          return carry(prepareLadderDescent(at, route.ladder, ladder.value, count, route.grips ?? "rungs"));
        const course: ReturnType<typeof prepareLadderCourse> = prepareLadderCourse(
          at,
          route.ladder,
          ladder.value,
          count,
          route.grips ?? "rungs",
        );
        if (!course.success) return course;
        const prepared: ReturnType<typeof planHumanHang> = withContactWarnings(planHumanHang(at, {
          phases: course.value.phases,
          stances: course.value.stances,
          braced: true,
        }), course);
        if (!prepared.success) return prepared;
        const hang: IHumanPlan = prepared.value;
        const { still: _still, ...moving }: IHumanPlan = hang;
        const value: IClimbPlan = {
          ...moving,
          base: { kind: "hanging" },
          events: course.value.phases.events(),
          defaults: [...course.value.defaults, ...(hang.defaults ?? [])],
        };
        return { ...prepared, value };
      }
      const landing: IAutoMovieMotionHumanClimbLadder.ILanding = {
        ...route.landing,
        direction,
      };
      return carry(planLadderAccess(
        { ...at, params: { ladder: route.ladder, rungs: count, landing } },
        ladder.value,
        landing,
        route.grips,
      ));
    }
    case "branches": {
      return carry(planTreeClimb({
        ...at,
        params: route.to === "ground"
          ? { kind: "descend", tree: route.tree, branch: "entered", drop: false }
          : { kind: "climb", tree: route.tree, branch: route.to },
      }));
    }
    case "hands": {
      const course = readHumanValidation(at, () => prepareBaseHandsCourse(at, route, horizon));
      return course.success ? course.value : course;
    }
    case "rope": {
      return prepareBaseRopeCourse(
        context,
        route,
        hands ?? ["left", "right"],
        start,
        horizon,
      );
    }
  }

  function carry(source: ReturnType<typeof planLadderAccess>): IAutoMovieResult<IClimbPlan, IAutoMovieMotionError, IClimbPlan | null> {
    return placeHumanActionResult(source, at);
  }
}

export { prepareCourse as prepareBaseClimbCourse };
