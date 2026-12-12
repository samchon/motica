import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanSeated,
  IAutoMoviePhysicalShape,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../../body-kinematics/prepareResolveHumanPosture";
import { prepareHumanColliderPlacement } from "../../collider-placement/prepareHumanColliderPlacement";
import { locateHumanObjectFinding } from "../../object-articulation/locateHumanObjectFinding";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { readHumanObjectArticulation } from "../../object-articulation/readHumanObjectArticulation";
import { ORIGIN } from "../../reference-frames/ORIGIN";
import { prepareSocket as seatedPrepareSocket } from "../../seated-placement/seated/prepareSocket";
import type { IBound } from "./IBound";
import type { IHumanMountOnFrameFrame } from "./IHumanMountOnFrameFrame";
import type { IPrepareMountSeatSeat } from "./IPrepareMountSeatSeat";
import type { IPrepareMountSeatSolid } from "./IPrepareMountSeatSolid";
import type { MountContext } from "./MountContext";
import type { SeatBox } from "./SeatBox";
import { prepareMountSeat } from "./prepareMountSeat";
import { stirrup } from "./stirrup";
import { top } from "./top";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Bind the posed material once for either preparation entry.
 */
export function bind(
  context: MountContext,
  seat: IAutoMovieMotionHumanSeated.ISeat,
  final: () => IHumanMountOnFrameFrame,
  shared: boolean = false,
  state?: Readonly<Record<string, number>>,
): IAutoMovieResult<IBound | undefined, IAutoMovieMotionError, null> {
  const carrier: string | undefined = seat.carrier;
  const name: string | undefined = seat.point;
  const left: string | undefined = seat.footrestPoints?.left;
  const right: string | undefined = seat.footrestPoints?.right;
  if (
    seat.astride !== true ||
    carrier === undefined ||
    name === undefined ||
    left === undefined ||
    right === undefined ||
    left === right
  )
    return { success: true, value: undefined };

  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, carrier);
  if (!binding.success) return binding;
  const prop: IAutoMovieMotionHumanPropReader = binding.value;
  const prepareSite: IAutoMovieMotionHumanPropReader["prepareSite"] =
    prop.prepareSite;
  const snapshot: IAutoMovieMotionHumanPropReader.ISnapshot | undefined =
    prop.snapshot?.(context.offset);
  if (
    snapshot === undefined &&
    (prepareSite === undefined ||
      prop.prop.hasArticulations === true ||
      (shared && prop.prop.point !== undefined))
  )
    return { ...binding, value: undefined };
  // Stated travels re-pose the carrier over the travels it holds at the start;
  // a carrier that cannot be posed has no material at them.
  const requested: ReturnType<typeof readHumanObjectArticulation> | undefined =
    state === undefined || prop.prop.articulate === undefined
      ? undefined
      : readHumanObjectArticulation(prop.prop, {
          ...(prop.state?.(context.offset) ?? {}),
          ...state,
        });
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [...(binding.warnings ?? [])];
  function report(finding: IAutoMovieArchetypeError): void {
    (finding.severity === "warning" ? warnings : errors).push(
      locateHumanObjectFinding(finding, context.offset, snapshot?.frame.position),
    );
  }
  if (state === undefined)
    for (const diagnostic of snapshot?.diagnostics ?? []) report(diagnostic);
  if (requested !== undefined) {
    for (const warning of requested.warnings ?? []) report(warning);
    if (!requested.success) for (const error of requested.errors) report(error);
  }
  if (errors.length !== 0) return { success: false, value: null, errors, warnings };
  const posed: Pick<IAutoMovieMotionHumanPropReader["prop"], "affordances" | "shapes"> | undefined =
    state === undefined ? (snapshot?.posed ?? prop.prop) : requested?.value ?? undefined;
  const affordances: readonly IAutoMovieAffordance[] | undefined =
    posed?.affordances;
  const shapes: readonly IAutoMoviePhysicalShape[] | undefined = posed?.shapes;
  if (affordances === undefined || shapes === undefined) return { success: true, value: undefined, warnings };

  const surface: IAutoMovieAffordance | undefined = affordances.find(
    (item: IAutoMovieAffordance): boolean =>
      item.id === name && item.kind === "seat" && item.astride === true,
  );
  const leftTread: IAutoMovieAffordance | undefined = stirrup(
    affordances,
    left,
  );
  const rightTread: IAutoMovieAffordance | undefined = stirrup(
    affordances,
    right,
  );
  if (
    surface?.width === undefined ||
    surface.depth === undefined ||
    leftTread === undefined ||
    rightTread === undefined
  )
    return { success: true, value: undefined, warnings };

  const named: IAutoMovieRigidTransform = {
    position: surface.frame.translation,
    rotation: surface.frame.rotation,
  };
  const local: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareRelative(named)(ORIGIN);
  const onDeck: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> = AutoMovieEngineRigidTransform.prepareCompose(local);
  const halfWidth: number = surface.width / 2;
  const depth: number = surface.depth;
  const deck: SeatBox | undefined = shapes.find(
    (shape: IAutoMoviePhysicalShape): shape is SeatBox =>
      shape.kind === "box" &&
      top(onDeck(shape.transform), shape, halfWidth, depth),
  );
  if (deck === undefined) return { success: true, value: undefined, warnings };

  let world: IAutoMovieRigidTransform;
  if (snapshot !== undefined)
    world = AutoMovieEngineRigidTransform.prepareCompose(snapshot.frame)(named);
  else {
    const site: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, IAutoMovieRigidTransform | null> =
      prepareSite!.call(prop, name)(context.offset);
    warnings.push(...(site.warnings ?? []));
    if (!site.success) return { ...site, value: null, warnings };
    world = site.value;
  }
  const posture: IAutoMovieMotionHumanPosture = { ...final(), limbs: {} };
  const socket: IAutoMovieHumanoidSurfaces.IFrame =
    context.body.surfaces.sockets.seat;
  const resolved: ReturnType<ReturnType<typeof prepareResolveHumanPosture>>["pose"] = prepareResolveHumanPosture(context.body)(posture).pose;
  const bones: IAutoMovieResolvedBones = preparePoseBones(context.body, [socket.bone])(
    resolved,
  );
  const point: IAutoMovieVector3 =
    AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(socket)(
      bones[AutoMovieEngineBoneIndex[socket.bone]]!,
    );
  const basis: IAutoMovieRigidTransform = {
    position: point,
    rotation: world.rotation,
  };
  const relative: ReturnType<typeof AutoMovieEngineRigidTransform.prepareRelative> = AutoMovieEngineRigidTransform.prepareRelative(basis);
  const pelvis: IPrepareMountSeatSolid[] = prepareHumanColliderPlacement(
    context.body,
  )(bones).flatMap(
    (
      part: IAutoMovieMotionHumanColliders.IPlaced,
    ): IPrepareMountSeatSolid[] => {
      const pose: IAutoMovieRigidTransform = relative(part.pose);
      return part.shapes.map(
        (shape: IAutoMoviePhysicalShape): IPrepareMountSeatSolid => ({
          pose,
          shape,
        }),
      );
    },
  );
  const admitted: IPrepareMountSeatSeat | undefined = prepareMountSeat({
    deck: { pose: local, shape: deck },
    pelvis,
    obstacles: shapes.flatMap(
      (shape: IAutoMoviePhysicalShape): IPrepareMountSeatSolid[] =>
        shape === deck ? [] : [{ pose: local, shape }],
    ),
  });
  if (admitted === undefined)
    return withContactWarnings(refuseHumanMotion({
      kind: "affordance",
      axis: "seat",
      value: name,
      feasible: null,
      reason: `the posed pelvis has no clear bearing region on ${carrier}.${name}`,
      fix: "use a saddle with a larger clear bearing surface for this rider",
    }, context.offset, world.position), { warnings });

  const target: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    world.position,
    AutoMovieEngineQuaternion.rotateVector(world.rotation, admitted.point),
  );
  // The root writer names the rest-frame seat socket. Retain the actual posed
  // anatomical socket even when hips angles displace it from that reference.
  const value: IBound = {
    subject: prop.prop.subject,
    reader: prop,
    frame: snapshot?.frame,
    named,
    treads: { left: leftTread, right: rightTread },
    seat: { affordance: surface, frame: world, deck },
    domain: admitted,
    affordances,
    shapes,
    goal: AutoMovieEngineVector3.add(
      target,
      AutoMovieEngineVector3.subtract(
        seatedPrepareSocket(context.body)(posture),
        point,
      ),
    ),
  };
  return { success: true, value, warnings };
}
