import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { admitPutDownRigidFrame } from "./preparePutDownTargetRequireRigid";
import { readPutDownTargetSocketFrame } from "./preparePutDownTargetSocketFrame";

/**
 * Read a receiver's world socket with its frame and model findings.
 *
 * A receiver's displayed contact follows its articulation. Otherwise the
 * prop's rigid frame carries the declared socket.
 */
export function readPutDownTargetWorldSocket(
  reader: IAutoMovieMotionHumanPropReader,
  id: string,
): (t: number) => IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
  const { prop } = reader;
  const socket: ReturnType<typeof readPutDownTargetSocketFrame> = readPutDownTargetSocketFrame(reader, id);
  const point: ReturnType<NonNullable<IAutoMovieMotionHumanProp["point"]>> | undefined =
    prop.point?.(id);
  return (t) => {
    const placed: IAutoMovieMotionHumanProp.IPlacedPoint | undefined = point?.(
      t,
      reader.state?.(t) ?? {},
    );
    if (placed?.rotation !== undefined) {
      const moving: IAutoMovieRigidTransform = {
        position: placed.point,
        rotation: placed.rotation,
      };
      return admitPutDownRigidFrame(`${prop.subject}.${id}`, moving, t);
    }
    const world: ReturnType<typeof admitPutDownRigidFrame> = admitPutDownRigidFrame(prop.subject, reader.frame(t), t);
    if (!world.success) return world;
    const local: ReturnType<typeof socket> = socket(t);
    return local.success
      ? { ...local, value: AutoMovieEngineRigidTransform.prepareCompose(world.value)(local.value) }
      : local;
  };
}
