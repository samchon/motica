import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { UP } from "../world-axes/UP";
import type { IQuadrupedHoofTrackWorldAnchor } from "./IQuadrupedHoofTrackWorldAnchor";
import type { QuadrupedHoofTrackAim } from "./QuadrupedHoofTrackAim";
import type { QuadrupedHoofTrackAnchor } from "./QuadrupedHoofTrackAnchor";
import type { QuadrupedHoofTrackTarget } from "./QuadrupedHoofTrackTarget";
import { blendQuadrupedSwingChord } from "./blendQuadrupedSwingChord";
import { prepareCarriedQuadrupedSwingChord } from "./prepareCarriedQuadrupedSwingChord";
import { weightQuadrupedSwingChord } from "./weightQuadrupedSwingChord";

/** Prepare the local aim of a planted hoof or its swing to the next anchor. */
export function prepareTargetQuadrupedHoofTrack(
  from: QuadrupedHoofTrackAnchor,
  to: QuadrupedHoofTrackAnchor | undefined,
  footing: AutoMovieArchetypeQuadrupedFooting.IPlan | undefined,
): AutoMovieArchetype.IAdmission<QuadrupedHoofTrackTarget> {
  const warnings: readonly IAutoMovieArchetypeError[] = [
    ...(from.kind === "straight" ? [] : from.warnings ?? []),
    ...(to === undefined || to.kind === "straight" ? [] : to.warnings ?? []),
  ];
  const advisory = warnings.length === 0 ? {} : { warnings };
  if (from.kind === "uncovered" || to?.kind === "uncovered")
    return {
      success: false,
      value: null,
      errors: [
        ...(from.kind === "uncovered" ? from.errors : []),
        ...(to?.kind === "uncovered" ? to.errors : []),
      ],
      ...advisory,
    };
  if (from.kind === "straight") {
    const planted: number = from.local + from.travel / 2;
    if (to?.kind !== "straight")
      return {
        success: true,
        value: (state: AutoMovieArchetypeTrajectory.IState): QuadrupedHoofTrackAim => ({
          z: planted - (state.progress - from.progress),
        }),
        ...advisory,
      };
    const lifting: number = from.progress + from.local + from.travel / 2;
    const landing: number = to.progress + to.local + to.travel / 2;
    const groundTravel: number = landing - lifting;
    const localStart: number = from.local - from.travel / 2;
    const localTravel: number =
      to.local + to.travel / 2 - from.local + from.travel / 2;
    const value: QuadrupedHoofTrackTarget = (
      state: AutoMovieArchetypeTrajectory.IState,
      amount: number,
      share: number = weightQuadrupedSwingChord(amount),
    ): QuadrupedHoofTrackAim => ({
      z: blendQuadrupedSwingChord(
        lifting + groundTravel * amount - state.progress,
        localStart + localTravel * amount,
        share,
      ),
    });
    return { success: true, value, ...advisory };
  }

  const next: IQuadrupedHoofTrackWorldAnchor | undefined = to?.kind === "world"
    ? to
    : undefined;
  const path: ReturnType<typeof prepareCarriedQuadrupedSwingChord> | undefined =
    next === undefined
      ? undefined
      : prepareCarriedQuadrupedSwingChord(
          from.point,
          from.released,
          next.point,
          next.landed,
        );
  const turned: ((amount: number) => IAutoMovieQuaternion) | undefined =
    next === undefined
      ? undefined
      : AutoMovieEngineQuaternion.prepareSlerp(from.rotation, next.rotation);
  const fromNormal: IAutoMovieVector3 | undefined = from.ground?.normal;
  const toNormal: IAutoMovieVector3 | undefined = next?.ground?.normal;
  const normalAt: ((amount: number) => IAutoMovieVector3) | undefined =
    fromNormal === undefined || toNormal === undefined
      ? undefined
      : AutoMovieEngineVector3.prepareLerp(fromNormal, toNormal);
  const value: QuadrupedHoofTrackTarget = (state: AutoMovieArchetypeTrajectory.IState, amount: number, share?: number): QuadrupedHoofTrackAim => {
    const chord: IAutoMovieVector3 = path?.(state.placement, amount, share) ?? from.point;
    // Crests between footholds use the actual height at the moving hoof.
    const beneath: AutoMovieArchetypeQuadrupedFooting.ISurface | undefined =
      path === undefined ? undefined : footing?.surfaceAt(chord);
    const raised: AutoMovieArchetypeQuadrupedFooting.ISurface | undefined =
      beneath !== undefined && beneath.point.y > chord.y ? beneath : undefined;
    const world: IAutoMovieVector3 =
      raised === undefined ? chord : { ...chord, y: raised.point.y };
    const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
      state.placement.rotation,
    );
    const local: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      inverse,
      AutoMovieEngineVector3.subtract(world, state.placement.translation),
    );
    const normal: IAutoMovieVector3 =
      fromNormal === undefined
        ? UP
        : raised !== undefined
          ? raised.normal
          : normalAt === undefined
            ? fromNormal
            : AutoMovieEngineVector3.normalize(normalAt(amount));
    const localNormal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      inverse,
      normal,
    );
    return {
      x: local.x,
      z: local.z,
      orientation: AutoMovieEngineQuaternion.multiply(inverse, turned?.(amount) ?? from.rotation),
      ...(fromNormal === undefined && localNormal.y === 1
        ? {}
        : { surface: { point: local, normal: localNormal } }),
    };
  };
  return { success: true, value, ...advisory };
}
