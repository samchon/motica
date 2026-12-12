import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieEnginePlanarSupport } from "../../kinematics/AutoMovieEnginePlanarSupport";
import { PLANAR_SUPPORT_LINKS } from "./PLANAR_SUPPORT_LINKS";
import { readPlanarSupportRadialExtent } from "./readPlanarSupportRadialExtent";

/** Forward closure when all native joint intervals are singletons. */
export function readLockedPlanarSupport(
  props: AutoMovieEnginePlanarSupport.IProps,
  roundoff: number,
  angleRoundoff: number,
): AutoMovieEnginePlanarSupport.IPose | undefined {
  const { root, links, joints, terminal } = props;
  const first: number = joints.first.minimum;
  const second: number = first + joints.second.minimum;
  const third: number = second + joints.third.minimum;
  const fourth: number = third + joints.fourth.minimum;
  const directions: AutoMovieEnginePlanarSupport.IPose["directions"] = { first, second, third, fourth };
  const side: number = Math.sin(joints.second.minimum);
  const bend: -1 | 1 = Math.abs(side) <= angleRoundoff ? props.bend ?? -1 : side > 0 ? -1 : 1;
  if (props.bend !== undefined && props.bend !== bend) return undefined;

  const floor: number = props.floor - root.y;
  let y: number = 0;
  let z: number = 0;
  const output: IAutoMovieVector3[] = [];
  for (const name of PLANAR_SUPPORT_LINKS) {
    const link: AutoMovieEnginePlanarSupport.ILink = links[name];
    const direction: number = directions[name];
    const sine: number = Math.sin(direction);
    const next: number = y - link.length * Math.cos(direction);
    const bottom: number = Math.min(y, next) - readPlanarSupportRadialExtent(link, sine);
    if (bottom < floor - roundoff) return undefined;
    if (name === "fourth" && Math.abs(bottom - floor - (terminal.lift ?? 0)) > roundoff)
      return undefined;
    y = next;
    z += link.length * sine;
    output.push({ x: root.x, y: root.y + y, z: root.z + z });
  }
  if (z < terminal.minimum - root.z - roundoff || z > terminal.maximum - root.z + roundoff)
    return undefined;
  const [firstEnd, secondEnd, thirdEnd, end] = output;
  return {
    points: {
      root: { ...root },
      firstEnd: firstEnd!,
      secondEnd: secondEnd!,
      thirdEnd: thirdEnd!,
      terminal: { ...end!, z: Math.max(terminal.minimum, Math.min(terminal.maximum, end!.z)) },
    },
    directions,
    bend,
  };
}
