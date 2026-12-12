import type {
  IAutoMovieContactReceipt,
  IAutoMoviePhysicalCoupledTargetError,
  IAutoMoviePhysicalRecoveryState,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieEngineXpbdWorld } from "../../physics/AutoMovieEngineXpbdWorld";
import type { IAutoMovieEnginePhysicalBinding } from "../../physics/IAutoMovieEnginePhysicalBinding";
import type { PreparePhysicalReleaseSampler } from "../physical-contact-release/PreparePhysicalReleaseSampler";
import { prepareSamplePhysicalContactRelease } from "../physical-contact-release/prepareSamplePhysicalContactRelease";
import { preparePhysicalContactTargetSeed } from "../physical-contact-targets/preparePhysicalContactTargetSeed";
import type { IPhysicalContactTrackingBody } from "../physical-contact-tracking/IPhysicalContactTrackingBody";
import { prepareTrackPhysicalCoupledTargets } from "../physical-contact-tracking/prepareTrackPhysicalCoupledTargets";
import { preparePhysicalContactSupportGoals } from "../physical-support-planning/preparePhysicalContactSupportGoals";
import type { PhysicalBodyTrack } from "./PhysicalBodyTrack";
import type { TrackPhysicalWorldPhysicalScene } from "./TrackPhysicalWorldPhysicalScene";
import type { TrackPhysicalWorldSupportReceipts } from "./TrackPhysicalWorldSupportReceipts";
import { prepareReadPhysicalScene } from "./prepareReadPhysicalScene";
import { prepareTrackPhysicalBody } from "./prepareTrackPhysicalBody";

/**
 * Prepare the trackers of a bound world's bodies.
 * @returns The reader of one substep of a step, which applies bounded PD forces
 * and equal-opposite joint torques before the fixed step; each body leaves the
 * interval's scene to the next.
 */
export function prepareTrackPhysicalWorld(
  world: AutoMovieEngineXpbdWorld,
  input: IAutoMoviePhysicalSimulationInput.IInput,
  bound: IAutoMovieEnginePhysicalBinding,
  supportReceipts?: TrackPhysicalWorldSupportReceipts,
  prepareReleaseSampler?: PreparePhysicalReleaseSampler,
): (
  step: number,
) => (
  diagnostics: IAutoMoviePhysicalSimulationInput.IDiagnostic[],
  recovery: Record<string, IAutoMoviePhysicalRecoveryState>,
  contacts: readonly IAutoMovieContactReceipt[],
  t: number,
) => IAutoMovieResult<null, IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalSimulationError> {
  const readScene: ReturnType<typeof prepareReadPhysicalScene> =
    prepareReadPhysicalScene(bound);
  const preparedBodies = input.bodies.map((body, index): IPhysicalContactTrackingBody => ({
    body,
    index,
    seed: preparePhysicalContactTargetSeed(body, index, bound),
    sample: prepareReleaseSampler?.(body.id) ??
      prepareSamplePhysicalContactRelease(body),
    supports: preparePhysicalContactSupportGoals(
      body,
      input.floor,
      input.contactTolerance!,
      input.rate,
    ),
  }));
  const trackCoupled = bound.coupling === undefined
    ? undefined
    : prepareTrackPhysicalCoupledTargets(input, bound, preparedBodies);
  const bodies: ((step: number) => PhysicalBodyTrack)[] = preparedBodies.map(
    (body): ((step: number) => PhysicalBodyTrack) =>
      prepareTrackPhysicalBody(
        world,
        input,
        bound,
        body,
        readScene,
        trackCoupled,
        supportReceipts,
      ),
  );
  const completed: IAutoMovieResult.ISuccess<null, IAutoMoviePhysicalCoupledTargetError> = { success: true, value: null };
  return (
    step: number,
  ): ((
    diagnostics: IAutoMoviePhysicalSimulationInput.IDiagnostic[],
    recovery: Record<string, IAutoMoviePhysicalRecoveryState>,
    contacts: readonly IAutoMovieContactReceipt[],
    t: number,
  ) => IAutoMovieResult<null, IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalSimulationError>) => {
    const tracks: PhysicalBodyTrack[] = bodies.map(
      (prepare: (step: number) => PhysicalBodyTrack): PhysicalBodyTrack =>
        prepare(step),
    );
    return (
      diagnostics: IAutoMoviePhysicalSimulationInput.IDiagnostic[],
      recovery: Record<string, IAutoMoviePhysicalRecoveryState>,
      contacts: readonly IAutoMovieContactReceipt[],
      t: number,
    ): IAutoMovieResult<null, IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalSimulationError> => {
      let scene: TrackPhysicalWorldPhysicalScene | undefined;
      for (const track of tracks) {
        const result = track(diagnostics, recovery, contacts, t, scene);
        if (!result.success) return result;
        scene = result.value;
      }
      return completed;
    };
  };
}
