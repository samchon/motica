import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShape,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanFastenGeometry as IPrepareHumanFastenGeometryHumanFastenGeometry } from "./IHumanFastenGeometry";
import { OPPOSITION as PREPARE_HUMAN_FASTEN_GEOMETRY_OPPOSITION } from "./OPPOSITION";
import { X as PREPARE_HUMAN_FASTEN_GEOMETRY_X } from "./X";
import { buttonOpposite as prepareHumanFastenGeometryButtonOpposite } from "./buttonOpposite";
import { fastenAffordance } from "./fastenAffordance";
import { fastenSite as prepareHumanFastenGeometryFastenSite } from "./fastenSite";
import { fixedFastenProp } from "./fixedFastenProp";
import { flatButtonIndex } from "./flatButtonIndex";
import { flatButtonOpening } from "./flatButtonOpening";
import { outward as prepareHumanFastenGeometryOutward } from "./outward";
import { readHumanValidation } from "../../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Port the fixed button and zip admissions into the hand command. */
export function prepare(
  context: IAutoMovieMotionHumanActionContext,
  fastener: IAutoMovieMotionHumanHand.IFastener,
  direction: "close" | "open",
  time: number,
  wrist: IAutoMovieVector3,
  touch: number,
): IAutoMovieResult<IPrepareHumanFastenGeometryHumanFastenGeometry, IAutoMovieMotionError, null> {
  const film: number = context.offset + time;
  const thumbSite: IAutoMovieMotionFrameTargetSite =
    fastener.type === "zip" ? fastener.pull[0] : fastener.button;
  const axis: string = fastener.type === "zip"
    ? "fastener.pull"
    : "fastener.button";
  const subject: string | undefined = thumbSite.entity;
  if (subject === undefined)
    return fastenAffordance(axis, thumbSite.site, "the fastener site needs a prop", "name its prop", film);
  const bound: ReturnType<typeof fixedFastenProp> = fixedFastenProp(
    context,
    subject,
    axis,
    time,
  );
  if (!bound.success) return bound;
  const reader: IAutoMovieMotionHumanPropReader = bound.value;
  const faced: ReturnType<typeof prepareHumanFastenGeometryFastenSite> = prepareHumanFastenGeometryFastenSite(
    reader,
    thumbSite.site,
    axis,
    film,
  );
  if (!faced.success) return faced;
  const thumb: IAutoMovieAffordance = faced.value;
  const id: string | undefined = fastener.type === "zip"
    ? fastener.articulation
    : thumb.rides;
  const slider: IAutoMovieAffordance | undefined = reader.prop.affordances?.find(
    (site: IAutoMovieAffordance): boolean => site.id === id,
  );
  if (
    slider?.kind !== "slider" ||
    slider.rides !== undefined ||
    slider.follows !== undefined ||
    slider.travel === undefined ||
    slider.travel <= 0 ||
    !(slider.parts?.length) ||
    thumb.rides !== slider.id ||
    thumb.follows !== undefined ||
    reader.prop.articulate === undefined
  )
    return fastenAffordance(
      fastener.type === "zip" ? "fastener.articulation" : axis,
      id,
      "the moving face must ride an independent geometry slider with positive travel",
      "bind the fastener geometry and its working sites to the slider",
      film,
    );
  const min: number = -(slider.reverse ?? 0);
  const max: number = slider.travel;
  const state: ReturnType<typeof readHumanValidation<number>> = readHumanValidation(context, () => reader.state?.(film)?.[slider.id] ?? 0, time);
  if (!state.success) return state;
  const from: number = state.value;
  // On the stock pouch increasing travel opens the coupled lips. The button
  // slider's upper stop is the fastened one.
  const to: number = fastener.type === "zip"
    ? (fastener.travel ?? (direction === "open" ? max : min))
    : direction === "close"
      ? max
      : min;
  if (to < min || to > max || from < min || from > max)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "fastener.travel",
      value: to < min || to > max ? to : from,
      feasible: { kind: "range", minimum: min, maximum: max, unit: "m" },
      reason: "the slider needs both travels within its stops",
      fix: "set its starting and ending travels within the slider's stops",
    }, film);
  const deltaAxis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    slider.frame.rotation,
    PREPARE_HUMAN_FASTEN_GEOMETRY_X,
  );
  const initial: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    deltaAxis,
    from,
  );
  const localDelta: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    deltaAxis,
    to - from,
  );
  const located: ReturnType<typeof readHumanValidation<IAutoMovieRigidTransform>> = readHumanValidation(context, () => reader.frame(film), time);
  if (!located.success) return located;
  const frame: IAutoMovieRigidTransform = located.value;
  const world: (point: IAutoMovieVector3) => IAutoMovieVector3 =
    AutoMovieEngineRigidTransform.preparePoint(frame);
  const worldDirection: (direction: IAutoMovieVector3) => IAutoMovieVector3 =
    AutoMovieEngineRigidTransform.prepareDirection(frame);
  const first: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    thumb.frame.translation,
    initial,
  );
  const normal: IAutoMovieVector3 = prepareHumanFastenGeometryOutward(thumb);
  let opposite: IAutoMovieVector3;
  let indexSite: string | undefined;
  if (fastener.type === "zip") {
    // The former Operate.zip (154140829^, handling/internal/zip.ts) projects
    // both face normals onto the measured gap.
    // YKK specifies drawing the slider straight along the teeth.
    const target: IAutoMovieMotionFrameTargetSite = fastener.pull[1];
    if (target.entity !== subject || target.site === thumb.id)
      return fastenAffordance(axis, fastener.pull, "the pull needs two distinct sites on one prop", "name its thumb and index faces", film);
    const received: ReturnType<typeof prepareHumanFastenGeometryFastenSite> = prepareHumanFastenGeometryFastenSite(
      reader,
      target.site,
      axis,
      film,
    );
    if (!received.success) return received;
    const index: IAutoMovieAffordance = received.value;
    const gap: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      thumb.frame.translation,
      index.frame.translation,
    );
    const width: number = AutoMovieEngineVector3.length(gap);
    if (
      index.rides !== slider.id ||
      index.follows !== undefined ||
      width <= touch ||
      AutoMovieEngineVector3.dot(gap, normal) < PREPARE_HUMAN_FASTEN_GEOMETRY_OPPOSITION * width ||
      AutoMovieEngineVector3.dot(gap, prepareHumanFastenGeometryOutward(index)) > -PREPARE_HUMAN_FASTEN_GEOMETRY_OPPOSITION * width
    )
      return fastenAffordance(axis, fastener.pull, "the two pull faces must oppose along their gap and ride the same slider", "set each site's +Y outward along the line between the sites", film);
    opposite = AutoMovieEngineVector3.add(index.frame.translation, initial);
    indexSite = index.id;
  } else {
    const openingAxis: string = "fastener.opening";
    if (fastener.opening.entity !== reader.prop.subject)
      return fastenAffordance(openingAxis, fastener.opening, "the opening must be on the button's prop", "name a stationary opening on the same prop", film);
    const aperture: ReturnType<typeof prepareHumanFastenGeometryFastenSite> = prepareHumanFastenGeometryFastenSite(
      reader,
      fastener.opening.site,
      openingAxis,
      film,
    );
    if (!aperture.success) return aperture;
    const opening: IAutoMovieAffordance = aperture.value;
    const shapes: readonly IAutoMoviePhysicalShape[] = reader.prop.shapes?.filter(
      (shape: IAutoMoviePhysicalShape): boolean => slider.parts!.includes(shape.id),
    ) ?? [];
    const shape: IAutoMoviePhysicalShape | undefined = shapes.length === 1
      ? shapes[0]
      : undefined;
    if (fastener.opposite === undefined) {
      const received: ReturnType<typeof prepareHumanFastenGeometryButtonOpposite> = prepareHumanFastenGeometryButtonOpposite(opening, shape, thumb, initial, localDelta, direction, film);
      if (!received.success) return received;
      opposite = received.value;
    } else {
      if (shape?.kind !== "box" || shape.halfExtents.y <= 0 ||
          shape.halfExtents.y >= Math.min(shape.halfExtents.x, shape.halfExtents.z))
        return fastenAffordance(axis, thumb.id, "the slider needs one flat box for the named button faces", "bind a box that is thinnest along its local Y to the slider", film);
      const received: ReturnType<typeof flatButtonIndex> = flatButtonIndex(
        reader,
        fastener.opposite,
        slider,
        shape,
        thumb,
        film,
      );
      if (!received.success) return received;
      const index: IAutoMovieAffordance = received.value;
      const cleared: ReturnType<typeof flatButtonOpening> = flatButtonOpening(reader, opening, shape, initial, localDelta, direction, film);
      if (!cleared.success) return cleared;
      opposite = AutoMovieEngineVector3.add(index.frame.translation, initial);
      indexSite = index.id;
    }
    if (AutoMovieEngineVector3.dot(worldDirection(normal), AutoMovieEngineVector3.subtract(wrist, world(first))) <= touch)
      return fastenAffordance(axis, thumb.id, "the button's working face points away from the approaching hand", "move the hand to the +Y side of the face", film);
  }
  const value: IPrepareHumanFastenGeometryHumanFastenGeometry = {
    subject,
    articulation: slider.id,
    from,
    to,
    thumb: world(first),
    index: world(opposite),
    delta: worldDirection(localDelta),
    forward: worldDirection(
      AutoMovieEngineQuaternion.rotateVector(
        thumb.frame.rotation,
        PREPARE_HUMAN_FASTEN_GEOMETRY_X,
      ),
    ),
    thumbSite: thumb.id,
    ...(indexSite === undefined ? {} : { indexSite }),
  };
  return { success: true, value };
}
