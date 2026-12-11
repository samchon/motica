import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanDefault,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { ZERO } from "../reference-frames/ZERO";
import type { IScatter } from "./IScatter";
import { defaulted } from "./defaulted";

/**
 * The arrival scatter of a launch aimed at a target: the endpoint's spread
 * for the throw's distance and the target's width (`Variation.accuracy`),
 * drawn as one bounded offset keyed "custody.release" (`Variation.offset`) and
 * kept within the aim's tolerance (`contact.touch` when it states none). The
 * distance is measured from where the hand holds the prop as the action
 * enters, so the draw and its report are fixed with the part. A stated
 * velocity and a rebound are exact.
 */
export function prepareScatter<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  prop: string,
  aim: IAutoMovieMotionHumanCustody.IAim<Instant>,
  t: number,
): IAutoMovieResult<IScatter, IAutoMovieMotionError, null> {
  if (aim.type !== "target" && aim.type !== "angle")
    return { success: true, value: { shift: ZERO, defaults: [], variations: [] } };
  const touch: IAutoMovieMotionHumanDefault.INumbered | undefined =
    aim.tolerance === undefined
      ? defaulted(context, "contact.touch")
      : undefined;
  const tolerance: number = aim.tolerance ?? touch!.value;
  const lead: number = aim.type === "target" ? aim.duration : 0;
  const aimed: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: aim.target })(t + lead);
  if (!aimed.success) return aimed;
  const held: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: { type: "held", prop } })(0);
  if (!held.success) return withContactWarnings(held, aimed);
  const target: IAutoMovieVector3 = aimed.value.position;
  const from: IAutoMovieVector3 = held.value.position;
  const released: IAutoMovieMotionHumanActionContext = { ...context, offset: context.offset + t };
  const accurate: ReturnType<typeof AutoMovieMotionHumanVariation.accuracy> = AutoMovieMotionHumanVariation.accuracy(released, {
    distance: Math.hypot(target.x - from.x, target.y - from.y, target.z - from.z),
    target: 2 * tolerance,
  });
  if (!accurate.success) return withContactWarnings(accurate, aimed, held);
  const drawn: ReturnType<typeof AutoMovieMotionHumanVariation.offset> = AutoMovieMotionHumanVariation.offset(released, {
    key: "custody.release",
    deviation: accurate.value.scatter,
    bound: tolerance,
    dimensions: 3,
  });
  const warnings: readonly IAutoMovieMotionError[] = [...(aimed.warnings ?? []), ...(held.warnings ?? []), ...(accurate.warnings ?? []), ...(drawn.warnings ?? [])];
  const metadata: Pick<typeof drawn, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (!drawn.success) return { ...drawn, ...metadata };
  const [x, y, z]: readonly number[] = drawn.value.offset;
  const value: IScatter = {
    shift: { x: x!, y: y!, z: z! },
    defaults: touch === undefined ? [] : [touch.use],
    variations: [...accurate.value.uses, drawn.value.use],
  };
  return { ...drawn, value, ...metadata };
}
