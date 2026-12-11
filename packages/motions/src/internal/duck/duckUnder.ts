import type { AutoMovieEngineMotionKeyCurve } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanDuck,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import type { IAngles } from "./IAngles";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanJointTrack } from "../prepared-tracks/prepareHumanJointTrack";
import { BOWED } from "./BOWED";
import type { IKey } from "./IKey";
import { duckPrepareDepth } from "./duckPrepareDepth";
import { prepareDucked } from "./prepareDucked";
import { sunk } from "./sunk";

/**
 * Ducks under an edge over a window, the head going down before the edge
 * arrives and coming up after it has passed.
 */
export function duckUnder<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanDuck.IUnder<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const margins: IAutoMovieMotionHumanDefault.INumbered | undefined =
    props.margin === undefined
      ? AutoMovieMotionHumanDefaults.number(context, { key: "duck.margin" })
      : undefined;
  const margin: number = props.margin ?? margins!.value;
  const leads: IAutoMovieMotionHumanDefault.INumbered | undefined =
    props.lead === undefined
      ? AutoMovieMotionHumanDefaults.number(context, { key: "duck.lead" })
      : undefined;
  const lead: number = props.lead ?? leads!.value;
  const start: number = Math.max(0, props.phases.time(props.start) - lead);
  const end: number = Math.min(
    props.phases.end,
    props.phases.time(props.end) + lead,
  );
  const ramp: number = Math.min(lead, (end - start) / 2);
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const edge: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAtResult> =
    AutoMovieMotionHumanFrame.prepareAtResult(context, { target: props.edge });
  const depth: ReturnType<typeof duckPrepareDepth> = duckPrepareDepth(context.body, {
    posture: entry,
    margin,
  });
  const ducked: (
    duck: IAutoMovieMotionHumanDuck.IDuck,
  ) => IAutoMovieMotionHumanPosture = prepareDucked(context.body, entry);
  const full: IKey[] = [];
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  const times: readonly number[] = end - ramp === start + ramp
    ? [start + ramp]
    : [start + ramp, end - ramp];
  for (const time of times) {
    const frame: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> = edge(time);
    if (frame.warnings !== undefined) warnings.push(...frame.warnings);
    if (!frame.success) {
      errors.push(...frame.errors);
      continue;
    }
    const duck: ReturnType<typeof depth> = depth(frame.value);
    if (duck.warnings !== undefined) warnings.push(...duck.warnings);
    if (!duck.success) {
      for (const finding of duck.errors)
        errors.push({
          ...finding,
          performer: context.subject,
          location: { ...finding.location, subject: context.subject, filmTime: context.offset + time },
        });
      continue;
    }
    full.push({ time, posture: ducked(duck.value), duck: duck.value });
  }
  if (errors.length !== 0)
    return { success: false, value: null, errors, ...(warnings.length === 0 ? {} : { warnings }) };
  const rest: readonly IKey[] =
    ramp > 0
      ? [start, end].map(
          (time: number): IKey => ({
            time,
            posture: entry,
            duck: { share: 0, drop: 0 },
          }),
        )
      : [];
  const keys: readonly IKey[] = [...full, ...rest].sort(
    (a: IKey, b: IKey): number => a.time - b.time,
  );
  const window: { start: number; end: number } = { start, end };
  const bow: IAutoMovieMotionHumanPreparedTrack[] = BOWED.map(
    ({ bone, angles }: (typeof BOWED)[number]): IAutoMovieMotionHumanPreparedTrack => {
      const [bent, spread, turned]: IAngles = angles(entry) ?? [0, 0, 0];
      return prepareHumanJointTrack({
        ...window,
        bone,
        blend: "add",
        angles: keys.map(
          (key: IKey): AutoMovieEngineMotionKeyCurve.IVectorKey => {
            const [f, a, w]: IAngles = angles(key.posture) ?? [0, 0, 0];
            return {
              type: "stop",
              time: key.time,
              value: { x: f - bent, y: a - spread, z: w - turned },
            };
          },
        ),
      });
    },
  );
  const drops: boolean = keys.some((key: IKey): boolean => key.duck.drop > 0);
  if (drops) {
    const legs: ReturnType<typeof sunk> = sunk(context, keys, window);
    if (legs.warnings !== undefined) warnings.push(...legs.warnings);
    if (!legs.success) return { ...legs, ...(warnings.length === 0 ? {} : { warnings }) };
    bow.push(...legs.value);
  }
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: bow,
    defaults: [margins, leads].flatMap(
      (
        numbered: IAutoMovieMotionHumanDefault.INumbered | undefined,
      ): IAutoMovieMotionHumanDefault.IUse[] =>
        numbered === undefined ? [] : [numbered.use],
    ),
  });
  return { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
}
