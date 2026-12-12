import type {
  AutoMovieHumanoidRegion,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanHand,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IPrepareHumanKeyedSupportContactSurface as ISurface } from "./IPrepareHumanKeyedSupportContactSurface";
import { prepareHumanKeyedSupportContactBodyPart as bodyPart } from "./prepareHumanKeyedSupportContactBodyPart";
import { prepareHumanKeyedSupportContactParameter as parameter } from "./prepareHumanKeyedSupportContactParameter";

export function prepareHumanKeyedSupportContactSurface(
  context: IAutoMovieMotionHumanActionContext,
  effector: IAutoMovieMotionHumanBase.ISupportEffector,
  axis: string,
  time: number,
): IAutoMovieResult<ISurface, IAutoMovieMotionError, null> {
  const { regions, sockets }: IAutoMovieHumanoidSurfaces.ISurfaces =
    context.body.surfaces;
  const side: "Left" | "Right" = "side" in effector && effector.side === "right"
    ? "Right"
    : "Left";
  function named(region: AutoMovieHumanoidRegion, part: ISurface["part"]): IAutoMovieResult.ISuccess<ISurface, IAutoMovieMotionError> {
    return { success: true, value: { region, part, frame: regions[region] } };
  }
  switch (effector.type) {
    case "foot":
      return {
        success: true,
        value: {
          part: `${effector.side}Foot`,
          frame: sockets[`${effector.point ?? "sole"}${side}`],
        },
      };
    case "hand": {
      const name: IAutoMovieMotionHumanHand.Surface = effector.surface ?? "palm";
      if (name === "grip" || name === "fist")
        return {
          success: true,
          value: { part: `${effector.side}Hand`, frame: sockets[`${name}${side}`] },
        };
      return named(`${name}${side}`, `${effector.side}Hand`);
    }
    case "elbow":
      return named(`elbow${side}`, `${effector.side}LowerArm`);
    case "forearm":
      if (effector.at !== undefined && effector.at !== 0.5)
        return parameter(context, `${axis}.effector.at`, effector.at, "this support uses the canonical forearm region", "use the forearm midpoint or a named region", time);
      return named(`forearm${side}`, `${effector.side}LowerArm`);
    case "shin":
      if (effector.at !== undefined && effector.at !== 0.7)
        return parameter(context, `${axis}.effector.at`, effector.at, "this support uses the canonical shin region", "use the default shin point or a named region", time);
      return named(`shin${side}`, `${effector.side}LowerLeg`);
    case "knee":
      return named(`knee${side}`, `${effector.side}LowerLeg`);
    case "pelvis":
      return named(
        effector.point === "leftHip"
          ? "hipLeft"
          : effector.point === "rightHip"
            ? "hipRight"
            : "seat",
        "seat",
      );
    case "back":
      return named("upperBack", "back");
    case "chest":
      return named("sternum", "chest");
    case "head":
      return named(
        effector.point === "back" ? "headBack" : (effector.point ?? "forehead"),
        "head",
      );
    case "region":
      return named(
        effector.region,
        bodyPart(effector.region, regions[effector.region].bone),
      );
    case "held":
    case "worn":
      return parameter(
        context,
        `${axis}.effector`,
        effector.type,
        "this support needs an anatomical point on the body",
        "use the part carrying the prop or bear through the prop separately",
        time,
      );
  }
}
