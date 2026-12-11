import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { HumanFrameAtResult } from "./HumanFrameAtResult";
import type { IEntityBinding } from "./IEntityBinding";
import type { IEntityReader } from "./IEntityReader";
import type { EntityStage } from "./EntityStage";
import { humanFrameHeading } from "./humanFrameHeading";
import { humanFrameTurn } from "./humanFrameTurn";
import { isHumanWorldFrameTree as isWorldTree } from "./isHumanWorldFrameTree";
import { prepareFrameTargetTransform } from "./prepareFrameTargetTransform";
import { readWorldFrameTarget } from "./readWorldFrameTarget";

/** Interpolate two live origins and keep the axis choice on the same sample. */
export function prepareBetweenFrameTarget(
  subject: string,
  target: Extract<IAutoMovieMotionFrameTarget, { type: "between" }>,
  share: number,
  a: EntityStage,
  b: EntityStage,
): EntityStage {
  const axes: NonNullable<typeof target.axes> = target.axes ?? "a";
  const world: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
  const allWorld: boolean =
    axes !== "root" && isWorldTree(target.a) && isWorldTree(target.b);
  return (binding: IEntityBinding): IEntityReader => {
    const fromEntity: IEntityReader = a(binding);
    const toEntity: IEntityReader = b(binding);
    const fixed: boolean = allWorld && fromEntity.fixed !== undefined && toEntity.fixed !== undefined;
    const first: HumanFrameAtResult = prepareFrameTargetTransform(
      binding.scope,
      fromEntity,
    );
    const second: HumanFrameAtResult = prepareFrameTargetTransform(
      binding.scope,
      toEntity,
    );
    const heading: ReturnType<IEntityBinding["scope"]["reader"]>["root"] | undefined = axes === "root"
      ? binding.scope.reader(subject).root
      : undefined;
    return readWorldFrameTarget((film, input): ReturnType<HumanFrameAtResult> => {
      const start: ReturnType<HumanFrameAtResult> = first(film, input);
      if (!start.success) return start;
      const end: ReturnType<HumanFrameAtResult> = second(film, input);
      if (!end.success) return withContactWarnings(end, start);
      const from: IAutoMovieRigidTransform = start.value;
      const to: IAutoMovieRigidTransform = end.value;
      return withContactWarnings({
        ...end,
        value: {
          position: AutoMovieEngineVector3.addScaled(
            from.position,
            AutoMovieEngineVector3.subtract(to.position, from.position),
            share,
          ),
          rotation: heading !== undefined
            ? humanFrameTurn(humanFrameHeading(heading(film, input).rotation))
            : axes === "a"
              ? from.rotation
              : axes === "b"
                ? to.rotation
                : world,
        },
      }, start);
    }, fixed ? subject : undefined);
  };
}
