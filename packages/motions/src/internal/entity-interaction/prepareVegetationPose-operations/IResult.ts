import type { AutoMovieEngineWind } from "@automovie/engine";

import type { AutoMovieMotionProp } from "../../../entity/AutoMovieMotionProp";

export type IResult<Link extends string, Refusal extends string = never> =
  AutoMovieMotionProp.IRootResult<Link, AutoMovieEngineWind.RefusalKind | "hinge" | "clock" | Refusal>;
