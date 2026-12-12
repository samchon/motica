import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieEnginePlanarSupport } from "../../kinematics/AutoMovieEnginePlanarSupport";
import { DEG2RAD } from "../rotation/quaternion/DEG2RAD";
import { prepareSolveTwoBoneIK } from "../two-bone-reach/prepareSolveTwoBoneIK";
import { liftPlanarSupportAngle } from "./liftPlanarSupportAngle";
import { readFoldedPlanarSupportAngles } from "./readFoldedPlanarSupportAngles";
import { readPlanarSupportRadialExtent } from "./readPlanarSupportRadialExtent";

/** Close the terminal contact and then the two-bone triangle for one trial. */
export function preparePlanarSupportCandidate(
  props: AutoMovieEnginePlanarSupport.IProps,
  roundoff: number,
  angleRoundoff: number,
): (
  z4: number,
  fourth: number,
  lastTurn: number,
) => AutoMovieEnginePlanarSupport.IPose | undefined {
  const { root, links, joints } = props;
  const floor: number = props.floor - root.y;
  const contact: number = floor + (props.terminal.lift ?? 0);
  const { first: upper, second: lower, third: middle, fourth: terminal } = links;
  const solve: ReturnType<typeof prepareSolveTwoBoneIK> = prepareSolveTwoBoneIK(
    upper.length,
    lower.length,
  );
  const inner: number = Math.abs(upper.length - lower.length);
  const outer: number = upper.length + lower.length;
  const branches: readonly (-1 | 1)[] =
    props.bend === undefined ? [-1, 1] : [props.bend];

  return (z4: number, fourth: number, lastTurn: number): AutoMovieEnginePlanarSupport.IPose | undefined => {
    const third: number = fourth - lastTurn;
    const terminalSine: number = Math.sin(fourth);
    const terminalDrop: number = terminal.length * Math.cos(fourth);
    const y4: number = contact + readPlanarSupportRadialExtent(terminal, terminalSine) + Math.max(0, -terminalDrop);
    const y3: number = y4 + terminalDrop;
    const z3: number = z4 - terminal.length * terminalSine;
    const middleSine: number = Math.sin(third);
    const y2: number = y3 + middle.length * Math.cos(third);
    const z2: number = z3 - middle.length * middleSine;
    if (Math.min(y2, y3) - readPlanarSupportRadialExtent(middle, middleSine) < floor - roundoff)
      return undefined;

    const distance: number = Math.hypot(y2, z2);
    if (distance < inner - roundoff || distance > outer + roundoff)
      return undefined;
    if (distance <= roundoff && inner === 0) {
      for (const bend of branches) {
        const turn: number | undefined = liftPlanarSupportAngle(-bend * Math.PI, joints.second, angleRoundoff);
        if (turn === undefined) continue;
        for (const first of readFoldedPlanarSupportAngles(joints, links, third, turn, angleRoundoff)) {
          const posed: AutoMovieEnginePlanarSupport.IPose | undefined = placed(first, turn, bend);
          if (posed !== undefined) return posed;
        }
      }
    }
    if (distance === 0) return undefined;

    const aim: number = Math.atan2(z2, -y2);
    // Test a tangent at a representationally indistinguishable distance before
    // acos, whose derivative is singular there. The placed links still need
    // to close within arithmetic roundoff of the original points.
    if (Math.abs(distance - outer) <= roundoff) {
      const tangent: AutoMovieEnginePlanarSupport.IPose | undefined = solveBranches(0, 0);
      if (tangent !== undefined) return tangent;
    } else if (inner > 0 && Math.abs(distance - inner) <= roundoff) {
      const tangent: AutoMovieEnginePlanarSupport.IPose | undefined = solveBranches(upper.length < lower.length ? Math.PI : 0, Math.PI);
      if (tangent !== undefined) return tangent;
    }
    const triangle: ReturnType<typeof solve> = solve(distance);
    return solveBranches(triangle.lift * DEG2RAD, Math.PI - triangle.bend * DEG2RAD);

    function solveBranches(lift: number, bendAngle: number): AutoMovieEnginePlanarSupport.IPose | undefined {
      for (const bend of branches) {
        const first: number | undefined = liftPlanarSupportAngle(aim + bend * lift, joints.first, angleRoundoff);
        if (first === undefined) continue;
        const turn: number | undefined = liftPlanarSupportAngle(-bend * bendAngle, joints.second, angleRoundoff);
        if (turn === undefined) continue;
        const posed: AutoMovieEnginePlanarSupport.IPose | undefined = placed(first, turn, bend);
        if (posed !== undefined) return posed;
      }
      return undefined;
    }

    function placed(
      first: number,
      turn: number,
      bend: -1 | 1,
    ): AutoMovieEnginePlanarSupport.IPose | undefined {
      const second: number = first + turn;
      const middleTurn: number | undefined = liftPlanarSupportAngle(third - second, joints.third, angleRoundoff);
      if (middleTurn === undefined) return undefined;
      const upperSine: number = Math.sin(first);
      const lowerSine: number = Math.sin(second);
      const y1: number = -upper.length * Math.cos(first);
      const z1: number = upper.length * upperSine;
      if (
        Math.min(0, y1) - readPlanarSupportRadialExtent(upper, upperSine) < floor - roundoff ||
        Math.min(y1, y2) - readPlanarSupportRadialExtent(lower, lowerSine) < floor - roundoff ||
        Math.hypot(y2 - y1 + lower.length * Math.cos(second), z2 - z1 - lower.length * lowerSine) > roundoff
      )
        return undefined;
      const thirdDirection: number = second + middleTurn;
      return {
        points: {
          root: { ...root },
          firstEnd: point(y1, z1),
          secondEnd: point(y2, z2),
          thirdEnd: point(y3, z3),
          terminal: props.terminal.minimum === props.terminal.maximum
            ? { x: root.x, y: root.y + y4, z: props.terminal.minimum }
            : point(y4, z4),
        },
        directions: { first, second, third: thirdDirection, fourth: thirdDirection + lastTurn },
        bend,
      };
    }
  };

  function point(y: number, z: number): IAutoMovieVector3 {
    return { x: root.x, y: root.y + y, z: root.z + z };
  }
}
