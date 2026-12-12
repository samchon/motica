import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBearing,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionInfluence,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanInfluenceKeys } from "../motion-influence/humanInfluenceKeys";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import { prepareHumanTrackBase } from "../prepared-tracks/prepareHumanTrackBase";
import { findHumanBodySurfaceFrame } from "../reference-frames/findHumanBodySurfaceFrame";
import { locateHumanFrameFailure } from "../reference-frames/locateHumanFrameFailure";
import { siteOf } from "./siteOf";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Yield the chest wall along its surface normal under a moving contact.
 */
export function bearingCompress<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBearing.ICompress<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  if (props.depth <= 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "depth",
      value: props.depth,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: null,
        unit: "m",
        open: "minimum",
      },
      reason: `the chest cannot yield ${props.depth} m`,
      fix: "give a positive depth in metres",
    }, context.offset);
  const limit: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "compress.limit" });
  const most: number = limit.value * context.body.measure.chestDepth;
  if (props.depth > most)
    return refuseHumanMotion({
      kind: "reach",
      axis: "depth",
      value: props.depth,
      feasible: { kind: "range", minimum: 0, maximum: most, unit: "m" },
      reason: `the chest yields at most ${most.toFixed(3)} m`,
      fix: "give a depth within the chest's yield",
    }, context.offset);

  const window: ReturnType<typeof props.phases.influence> = props.phases.influence({
    start: props.start,
    end: props.end,
  });
  if (!window.success) return window;
  const influence: IAutoMovieMotionInfluence = window.value;
  const start: number = influence.start;
  const contact: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: props.by })(start);
  if (!contact.success)
    return withContactWarnings({
      ...contact,
      errors: contact.errors.map((error: IAutoMovieMotionError): IAutoMovieMotionError =>
        error.kind === "participant" || error.kind === "affordance"
          ? {
              ...error,
              kind: error.axis === "prop" ? "participant" : error.kind,
              axis: "by",
              source: error,
            }
          : error,
      ),
    }, window);
  const warnings: IAutoMovieMotionError[] = [
    ...(window.warnings ?? []),
    ...(contact.warnings ?? []),
  ];

  const site: IAutoMovieMotionFrameTargetSite | null = siteOf(props.site);
  const localSite: ReturnType<typeof findHumanBodySurfaceFrame> | undefined =
    site !== null && (site.entity ?? context.subject) === context.subject
      ? findHumanBodySurfaceFrame(context.body, site.site)
      : undefined;
  if (localSite?.success === false)
    return withContactWarnings(
      locateHumanFrameFailure(localSite, context.subject, context.offset + start),
      { warnings },
    );
  warnings.push(...(localSite?.warnings ?? []));
  const own: IAutoMovieHumanoidSurfaces.IFrame | undefined = localSite?.value;
  const bone: AutoMovieHumanoidBone =
    own?.bone ?? context.body.surfaces.regions.sternum.bone;
  let point: IAutoMovieVector3;
  let inward: IAutoMovieVector3;
  if (own !== undefined && props.site.type === "site") {
    point = { ...own.point };
    inward = AutoMovieEngineVector3.scale(own.normal, -1);
  } else {
    const pressed: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
      AutoMovieMotionHumanFrame.prepareAt(context, { target: props.site })(start);
    if (!pressed.success) return withContactWarnings(pressed, { warnings });
    const carried: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
      AutoMovieMotionHumanFrame.prepareAt(context, {
        target: { type: "link", link: bone },
      })(start);
    if (!carried.success) return withContactWarnings(carried, { warnings }, pressed);
    warnings.push(...(pressed.warnings ?? []), ...(carried.warnings ?? []));
    const local: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareRelative(carried.value)(pressed.value);
    point = local.position;
    inward = AutoMovieEngineQuaternion.rotateVector(local.rotation, {
      x: 0,
      y: -1,
      z: 0,
    });
  }
  const input: string = `bearing.compress ${props.start}-${props.end}`;
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [
      {
        ...prepareHumanTrackBase(humanInfluenceKeys(influence)),
        type: "compression",
        input,
        bone,
        point,
        inward,
        depth: prepareHumanCurve({
          type: "scalar",
          keys: [{ type: "stop", time: start, value: props.depth }],
        }),
      },
    ],
    inputs: [{ name: input, target: props.by }],
    defaults: [limit.use],
  });
  return withContactWarnings({ success: true, value }, { warnings });
}
