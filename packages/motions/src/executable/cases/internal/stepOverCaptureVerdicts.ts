import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanPerformance,
} from "@automovie/interface";

import { AutoMovieMotionHumanDominance } from "../../../authoring/AutoMovieMotionHumanDominance";
import { MARGIN } from "../../../internal/body-kinematics/step-over/MARGIN";
import { TRAIL } from "../../../internal/body-kinematics/step-over/TRAIL";
import { prepareHumanFootSockets } from "../../../internal/foot-support/prepareHumanFootSockets";
import type { IObstacle } from "../../../internal/obstacle-clearance/human-obstacle/IObstacle";
import type { IMotionCaptureCase } from "../../internal/IMotionCaptureCase";

/** Check the two displayed swing soles over the stock kerb and on landing. */
export function stepOverCaptureVerdicts(
  performance: IAutoMovieMotionHumanPerformance.IView,
  subject: string,
  obstacle: IObstacle,
): IMotionCaptureCase.IVerdict[] {
  const segment = performance.segments(subject).find(({ name }) => name === "stepOver")!;
  const lead = AutoMovieMotionHumanDominance.foot(segment.context);
  const trail: AutoMovieHumanSide = lead === "left" ? "right" : "left";
  const displayed = performance.bones(subject);
  const far = obstacle.at.z + obstacle.depth;
  const top = obstacle.at.y + obstacle.height;
  const readTime = (name: string): number => segment.motion.events.find((event) => event.name === name)!.time;
  return [
    ...read(lead, readTime("leadToeOff"), readTime("leadContact"), MARGIN),
    ...read(trail, readTime("trailToeOff"), readTime("trailContact"), TRAIL),
  ];

  function read(side: AutoMovieHumanSide, start: number, end: number, margin: number): IMotionCaptureCase.IVerdict[] {
    const sockets = prepareHumanFootSockets(segment.context.body, side);
    const onTop: number[] = [Infinity, Infinity, Infinity];
    const ticks = Math.ceil((end - start) * 120);
    for (let index = 0; index <= ticks; ++index) {
      const time = segment.offset + start + (end - start) * index / ticks;
      sockets(displayed(time)).forEach(({ point }, socket) => {
        if (obstacle.at.z <= point.z && point.z <= far)
          onTop[socket] = Math.min(onTop[socket]!, point.y - top);
      });
    }
    const floor = sockets(displayed(segment.offset + end));
    const lowest = Math.min(...floor.map(({ point }) => point.y));
    const part = `${side}Foot`;
    const plants = segment.motion.contacts.filter((contact) => contact.part === part && contact.kind === "plant");
    const tolerance = AutoMovieEngineFilmTolerance.SITE;
    return [
      {
        name: `${side} heel, ball and toe clear the kerb`,
        passed: onTop.every((distance) => distance < Infinity && distance >= margin - tolerance),
        detail: `${onTop.map((distance) => (distance * 1000).toFixed(1)).join(", ")} mm, required ${(margin * 1000).toFixed(1)} mm`,
      },
      {
        name: `${side} foot lands beyond the kerb and bears on the floor`,
        passed: floor.every(({ point }) => point.z > far) && Math.abs(lowest) <= tolerance &&
          plants.length === 2 && plants[0]!.end === start / segment.motion.end && plants[1]!.start === end / segment.motion.end,
        detail: `lowest sole point ${(1000 * lowest).toFixed(1)} mm from the floor at ${(segment.offset + end).toFixed(3)} s`,
      },
    ];
  }
}
