import {
  AutoMovieEngineMotionKeyChannels,
  type IAutoMovieEngineMotionKeyChannelRotation,
  type IAutoMovieEngineMotionKeyChannelVector,
} from "@automovie/engine";
import type {
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import type { ILeggedRefusal } from "./ILeggedRefusal";

import type { ILimbKey } from "./ILimbKey";
import type { IPostureLimb } from "./IPostureLimb";
import type { IPostureLimbReader } from "./IPostureLimbReader";
import { refuseLeggedPosture } from "./refuseLeggedPosture";

/** Sample the limb's tip and joint guides on one clock. */
export function prepareLeggedPostureLimbCurves<Link extends string>(
  limb: IPostureLimb<Link>,
): IPostureLimbReader<Link> | ILeggedRefusal {
  const { keys, links, parent, close, bend } = limb;
  const interpolation: IAutoMovieEngineMotionKeyChannelRotation["interpolation"] =
    keys.map(
      ({ type }: ILimbKey): IAutoMovieEngineMotionKeyChannelRotation["interpolation"][number] => ({
        type,
      }),
    );
  const channels: [
    IAutoMovieEngineMotionKeyChannelVector,
    IAutoMovieEngineMotionKeyChannelRotation,
    ...AutoMovieEngineMotionKeyChannels.IChannel[],
  ] = [
    {
      type: "vector",
      values: keys.map(({ tip }: ILimbKey): IAutoMovieVector3 => tip.position),
      interpolation,
    },
    {
      type: "rotation",
      values: keys.map(
        ({ tip }: ILimbKey): IAutoMovieQuaternion => tip.rotation,
      ),
      interpolation,
    },
  ];
  // The cannon fixes the hock's offset from the planted paw. Its own local
  // curve would also inherit both changing proximal turns, which can carry
  // the hock and the tibia's lower rim below the ground during the rise.
  let distal: number | undefined;
  if (keys[0]?.distal !== undefined) {
    distal = channels.length;
    channels.push({
      type: "rotation",
      values: keys.map((key: ILimbKey): IAutoMovieQuaternion => key.distal!),
      interpolation,
    });
  }
  let weight: number | undefined;
  if (bend !== null) {
    weight = channels.length;
    channels.push({
      type: "scalar",
      values: keys.map((key: ILimbKey): number => (key.seated ? 1 : 0)),
      interpolation,
    });
  }
  const guideStart: number = channels.length;
  for (let slot: number = 0; slot < links.length; ++slot)
    channels.push({
      type: "rotation",
      values: keys.map((key: ILimbKey): IAutoMovieQuaternion => key.rotations[slot]!),
      interpolation,
    });
  const prepared = AutoMovieEngineMotionKeyChannels.prepare({
    times: keys.map(({ time }: ILimbKey): number => time),
    channels,
  });
  const goalFix: string = "Give finite leg goals over strictly increasing seconds.";
  if (!prepared.success) {
    const match: RegExpExecArray | null = /^channels\[(\d+)\]\./.exec(
      prepared.errors[0]?.axis ?? "",
    );
    const channel: number = match === null ? -1 : Number(match[1]);
    const fix: string =
      channel === distal
        ? "Give the hock compatible world attitudes."
        : channel === weight
          ? "Give ordered seated bend keys."
          : channel >= guideStart
            ? "Give the limb compatible quaternion keys."
            : goalFix;
    return refuseLeggedPosture("keys", limb.id, fix, fix, null, prepared.errors);
  }
  const at = prepared.value.prepareRead([
    { channel: 0, demand: "value" },
    { channel: 1, demand: "value" },
    ...links.map(
      (_: Link, slot: number) => ({ channel: guideStart + slot, demand: "value" }) as const,
    ),
    ...(weight === undefined
      ? []
      : [{ channel: weight, demand: "value" } as const]),
    ...(weight === undefined || distal === undefined
      ? []
      : [{ channel: distal, demand: "value" } as const]),
  ]);
  if (!at.success)
    return refuseLeggedPosture("keys", limb.id, goalFix, goalFix, null, at.errors);
  const read = at.value;
  const guideEnd: number = 2 + links.length;
  return {
    parent,
    place(
      t: number,
      carrier: IAutoMovieRigidTransform,
      pose: Partial<Record<Link, IAutoMovieQuaternion>>,
    ): void {
      const values = read(t);
      const placed: readonly IAutoMovieQuaternion[] = close(
        carrier,
        values.slice(2, guideEnd) as readonly IAutoMovieQuaternion[],
        values[0],
        values[1],
        bend === null
          ? undefined
          : {
              bend: bend(carrier, values[guideEnd] as number),
              distal: values[guideEnd + 1] as IAutoMovieQuaternion | undefined,
            },
      );
      for (const [slot, link] of links.entries()) pose[link] = placed[slot]!;
    },
  };
}
