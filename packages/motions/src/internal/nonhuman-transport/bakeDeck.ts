import {
  AutoMovieEngineGravity,
  AutoMovieEnginePhysicalSimulation,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPrecisionDeck,
  IAutoMoviePhysicalCoupledTargetError,
  IAutoMoviePhysicalSimulation,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieResult,
} from "@automovie/interface";

import type { ContactSample } from "./bakeDeck-operations/ContactSample";
import { RATE } from "./bakeDeck-operations/RATE";
import { placed } from "./bakeDeck-operations/placed";

/**
 * Bake a released ball on its playing surface and its effect on loose targets:
 * a bowling ball on the lane and its pins, a cue ball on the table and its
 * object balls, a putt on the green.
 *
 * Read the ball and target frames from the shared native cache with its film
 * clock offset. A delivery that touches no target has no target impact. Contact
 * order and target motion follow the supplied profiles and materials.
 * Parameter input: The world release state, fixed surface, placed targets and
 * simulation extent.
 * Returns: A fixed-step replay of the actual ball and target transforms and the
 * first target contact, if any.
 * For invalid duration, release time or a non-rigid input.
 * Engine admission owns profiles, coordinates and solver bounds.
 */
export async function bakeDeck(
  input: IAutoMovieMotionHumanPrecisionDeck,
): Promise<IAutoMovieResult<
  IAutoMovieMotionHumanPrecisionDeck.IResult,
  IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulation.IPrefix | null
>> {
  const steps: number = Math.round(input.duration * RATE);
  if (steps < 1 || input.maximumSteps < steps || steps > 0xffffffff - 1)
    return refuse("budget", "$input.duration", steps,
      `1 through ${Math.min(input.maximumSteps, 0xffffffff - 1)} complete ${RATE} Hz intervals`,
      "Choose a positive deck duration inside its fixed-step budget.");
  if (input.release < 0)
    return refuse("settings", "$input.release", input.release, "a nonnegative film second",
      "Place the release at or after the start of the film.");
  for (const rigid of [input.surface, input.ball, ...input.targets])
    if (rigid.profile.segments.length !== 1)
      return refuse("body", "$input.profile", rigid.profile.segments.length,
        "one rigid segment per deck body", `Use a single rigid segment for ${rigid.id}.`);

  const bodies: IAutoMoviePhysicalSimulationInput.IBody[] = [
    placed(input.surface, steps, false),
    placed(input.ball, steps, true, input.ball.velocity),
    ...input.targets.map(
      (
        target: IAutoMovieMotionHumanPrecisionDeck.IRigid,
      ): IAutoMoviePhysicalSimulationInput.IBody => placed(target, steps, true),
    ),
  ];
  const computed =
    await AutoMovieEnginePhysicalSimulation.compute({
      duration: input.duration,
      rate: RATE,
      substeps: 4,
      gravity: AutoMovieEngineGravity.DOWN,
      floor: input.floor,
      floorBounds: input.floorBounds,
      bodies,
      impulses: [],
      checkpointEvery: RATE,
      yieldEvery: RATE,
      maximumSteps: input.maximumSteps,
      maximumSegments: bodies.length,
    });
  if (!computed.success)
    return {
      ...computed,
      errors: computed.errors.map((error) => {
        const time = error.location?.filmTime;
        if (time === undefined) return error;
        const location = { ...error.location, filmTime: input.release + time };
        return { ...error, location };
      }),
    };
  const simulation = computed.value;
  const targetIds: readonly string[] = input.targets.map(
    (target: IAutoMovieMotionHumanPrecisionDeck.IRigid): string => target.id,
  );
  let firstTarget:
    | IAutoMovieMotionHumanPrecisionDeck.ITargetContact
    | undefined;
  for (const contact of simulation.cache.contacts) {
    if (contact.source !== "solver" || (contact.impulse ?? 0) <= 0) continue;
    const target: string =
      contact.a.body === input.ball.id
        ? contact.b.body
        : contact.b.body === input.ball.id
          ? contact.a.body
          : "";
    if (!targetIds.includes(target)) continue;
    const local: number =
      contact.samples?.find(
        (sample: ContactSample): boolean => sample.impulse > 0,
      )?.start ?? contact.start;
    const time: number = input.release + local;
    if (firstTarget === undefined || time < firstTarget.time)
      firstTarget = { id: target, time };
  }
  return { success: true, value: {
    release: input.release,
    cache: simulation.cache,
    ...(firstTarget === undefined ? {} : { firstTarget }),
  } };

  function refuse(
    kind: "budget" | "settings" | "body",
    path: string,
    value: unknown,
    expected: string,
    fix: string,
  ): IAutoMovieResult.IFailure<null, IAutoMoviePhysicalSimulationError> {
    return {
      success: false,
      value: null,
      errors: [{
        domain: "physical-simulation", kind, severity: "error", path, value, expected,
        reason: "The requested deck simulation cannot be prepared.",
        fix,
      }],
    };
  }
}
