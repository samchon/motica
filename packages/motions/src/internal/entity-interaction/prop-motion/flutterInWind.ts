import {
  AutoMovieEngineWind,
  type AutoMovieEnginePhysicalProp,
} from "@automovie/engine";

import type { AutoMovieMotionProp } from "../../../entity/AutoMovieMotionProp";
import { bindPropResult } from "./bindPropResult";
import { flutter } from "./flutter";

/**
 * Stage a falling leaf, card or sheet in the shot's wind field.
 *
 * @see AutoMovieEngineWind.prepare
 * @see flutter
 */
export function flutterInWind<Link extends string>(
  props: AutoMovieMotionProp.IWindFlutter<Link>,
): AutoMovieMotionProp.IRootResult<Link, AutoMovieEnginePhysicalProp.RefusalKind | AutoMovieEngineWind.RefusalKind> {
  const { entity, motion, wind }: AutoMovieMotionProp.IWindFlutter<Link> = props;
  const field: ReturnType<typeof AutoMovieEngineWind.prepare> =
    AutoMovieEngineWind.prepare(wind);
  if (!field.success)
    return bindPropResult(entity, "flutterInWind", { ...field, value: null }, motion.start, {
        filmTime: motion.start, point: motion.from.position,
      }, motion.from);
  return flutter({ entity, motion: { ...motion, wind: field.value.at } });
}
