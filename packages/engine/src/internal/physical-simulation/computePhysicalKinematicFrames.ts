import type {
  IAutoMoviePhysicalCoupledTargetError,
  IAutoMoviePhysicalFrame,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulationInput,
  IAutoMoviePhysicsCache,
  IAutoMoviePreparePhysicalGeometry,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieEnginePhysics } from "../../physics/AutoMovieEnginePhysics";
import type { IAutoMovieEnginePhysicalBinding } from "../../physics/IAutoMovieEnginePhysicalBinding";
import { createNativePhysicalGeometryQueries } from "../physical-geometry/createNativePhysicalGeometryQueries";
import { prepareBindPhysicalKinematicFrame } from "../physical-kinematic-frame/prepareBindPhysicalKinematicFrame";
import { prepareCreatePhysicalKinematicFrame } from "../physical-kinematic-frame/prepareCreatePhysicalKinematicFrame";
import { indexPhysicalSimulationProfiles } from "./indexPhysicalSimulationProfiles";
import { preparePhysicalFloorShapes } from "./preparePhysicalFloorShapes";
import { refusePhysicalFloorEscape } from "./refusePhysicalFloorEscape";
import { yieldPhysicalSimulation } from "./yieldPhysicalSimulation";

/**
 * Compute authored frames and geometric relationships without a dynamics world.
 * Any coupled groups and their report sink come from the same intake.
 */
export async function computePhysicalKinematicFrames(
  input: IAutoMoviePhysicalSimulationInput.IInput,
  cache: IAutoMoviePhysicsCache,
  signal?: AbortSignal,
  progress?: (completed: number, total: number) => void,
  coupling?: IAutoMovieEnginePhysicalBinding.ICoupledTargetRun,
): Promise<IAutoMovieResult<null, IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalSimulationError>> {
  const count: number = Math.round(input.duration * input.rate);
  const profiles: Record<string, IAutoMoviePhysicalProfile> = indexPhysicalSimulationProfiles(input);
  for (const body of input.bodies)
    for (const segment of body.profile.segments)
      cache.ownership.push({
        body: body.id,
        bone: segment.bone,
        time: 0,
        kind: "authored",
      });
  const geometry:
    | Awaited<Promise<IAutoMoviePreparePhysicalGeometry.IQueries>>
    | undefined = input.bodies.some(
    (body: IAutoMoviePhysicalSimulationInput.IBody): boolean =>
      !!body.selfAvoidance ||
      body.targets.some(
        (target: IAutoMoviePhysicalSimulationInput.ITarget): boolean =>
          !!target.bindings?.length ||
          !!target.pointBounds?.length ||
          target.coupledGroup !== undefined,
      ),
  )
    ? createNativePhysicalGeometryQueries()
    : undefined;
  const create = prepareCreatePhysicalKinematicFrame(input);
  const bind = geometry === undefined
    ? undefined
    : prepareBindPhysicalKinematicFrame(input, geometry, profiles, coupling);
  const floorBodies = bind === undefined ? [] : input.bodies.map((body) => ({
    id: body.id,
    segments: body.profile.segments.map((segment) => ({
      bone: segment.bone,
      shapes: preparePhysicalFloorShapes(segment.shapes, input.floorBounds),
    })),
  }));
  let previous: IAutoMoviePhysicalFrame | undefined = cache.frames.at(-1);
  for (let step: number = 0; step <= count; step++) {
    signal?.throwIfAborted();
    const frame: IAutoMoviePhysicalFrame = create(step);
    const placement = bind?.(step, frame, previous);
    if (placement?.success === false) return { ...placement, value: null };
    const bound: AutoMovieEnginePhysics.IBindPhysicalKinematicFrameResult | undefined = placement?.value;
    if (bound !== undefined) {
      for (const { id, segments } of floorBodies)
        for (const { bone, shapes } of segments) {
          const pose = bound.frame.bodies[id]![bone]!;
          if (pose === frame.bodies[id]![bone]) continue;
          for (const { id: shape, escape } of shapes) {
            const bounds = escape(pose);
            if (bounds !== null)
              return refusePhysicalFloorEscape(input.floorBounds, bounds,
                id, bone, shape, bound.frame.time);
          }
        }
      for (const receipt of bound.contacts) cache.contacts.push(receipt);
      if (bound.fits !== undefined && coupling !== undefined)
        coupling.fits[step] = bound.fits;
    }
    const next: IAutoMoviePhysicalFrame = bound?.frame ?? frame;
    cache.frames.push(next);
    previous = next;
    if (step % input.yieldEvery === 0 || step === count)
      await yieldPhysicalSimulation(
        step,
        count,
        input.yieldEvery,
        signal,
        progress,
      );
  }
  return { success: true, value: null };
}
