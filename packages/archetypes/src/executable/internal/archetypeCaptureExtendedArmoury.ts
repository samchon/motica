import {
  AutoMovieEngineAir,
  AutoMovieEngineGravity,
  AutoMovieEngineMotionProfile,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieResult,
  IAutoMovieError,
  IAutoMovieMotionProp,
  IAutoMovieProjectile,
  IAutoMovieProjectileState,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeAssembly } from "../../core/AutoMovieArchetypeAssembly";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeArmour } from "../../weapons/AutoMovieArchetypeArmour";
import { AutoMovieArchetypeCannon } from "../../weapons/AutoMovieArchetypeCannon";
import { AutoMovieArchetypeProjectile } from "../../weapons/AutoMovieArchetypeProjectile";
import { AutoMovieArchetypeSiegeEngine } from "../../weapons/AutoMovieArchetypeSiegeEngine";
import type { ArchetypeCaptureSubjectFactory } from "./capture-subjects/ArchetypeCaptureSubjectFactory";
import type { IArchetypeCaptureSubject } from "./capture-subjects/IArchetypeCaptureSubject";
import { archetypeCaptureKinds } from "./capture-subjects/archetypeCaptureKinds";
import { createStillArchetypeCaptureSubject } from "./capture-subjects/createStillArchetypeCaptureSubject";
import { requireArchetypeFixture } from "../../internal/seeded-parameters/requireArchetypeFixture";

/**
 * Museum armour pieces, both siege engines/arm swings and a field-gun launch.
 * Armour remains an unworn static model; there is no Human or Motion consumer.
 * The siege's arm/release is shown without substituting a hand-thrown stone for
 * its differently sized projectile. Cannon flight is explicitly drag-free.
 *
 * @returns Named static armour/siege subjects, each kind's arm throw and a
 *   cannon/shot launch.
 * @throws {RangeError} If a siege arm does not swing as a pendulum or the shot
 *   does not match the gun's calibre.
 */
export function archetypeCaptureExtendedArmoury(): Readonly<
  Record<string, ArchetypeCaptureSubjectFactory>
> {
  const subjects: Record<string, ArchetypeCaptureSubjectFactory> = {
    "siege-engines": (): IArchetypeCaptureSubject => createStillArchetypeCaptureSubject(
    archetypeCaptureKinds(
      "siege",
      AutoMovieArchetypeSiegeEngine.KINDS,
      (kind: AutoMovieArchetypeSiegeEngine.Kind): AutoMovieArchetype =>
        requireArchetypeFixture(AutoMovieArchetypeSiegeEngine.create({ kind })),
    ),
    ),
    "armour-pieces": (): IArchetypeCaptureSubject => createStillArchetypeCaptureSubject(
    archetypeCaptureKinds(
      "armour",
      AutoMovieArchetypeArmour.KINDS,
      (kind: AutoMovieArchetypeArmour.Kind): AutoMovieArchetype => {
        const result: ReturnType<typeof AutoMovieArchetypeArmour.create> =
          AutoMovieArchetypeArmour.create({ kind });
        if (!result.success)
          throw new AggregateError(
            result.errors,
            `The ${kind} capture requires an admitted armour model`,
          );
        return result.value;
      },
    ),
    ),
  };
  for (const kind of AutoMovieArchetypeSiegeEngine.KINDS)
    subjects[`siege-${kind}-throw`] = (): IArchetypeCaptureSubject => {
      const engine: Extract<ReturnType<typeof AutoMovieArchetypeSiegeEngine.create>, IAutoMovieResult.ISuccess<unknown>>["value"] =
        requireArchetypeFixture(AutoMovieArchetypeSiegeEngine.create({
          kind,
        }));
      // The pin is drawn over half a second on the minimum-jerk profile, then
      // the arm swings for one exact period of its pendulum.
      const release: number = 0.5;
      const swing: IAutoMovieMotionProp.ITrack<AutoMovieArchetypeSiegeEngine.Affordance> =
        AutoMovieArchetypeSiegeEngine.swing(engine, release);
      if (swing.profile.type !== "pendulum")
        throw new RangeError("A siege engine's arm swings as a pendulum.");
      const arm: IAutoMovieResult<AutoMovieEngineMotionProfile.IPendulumPlan, IAutoMovieError, null> =
        AutoMovieEngineMotionProfile.prepare(swing.profile);
      const pin: ReturnType<typeof AutoMovieEngineMotionProfile.prepare> =
        AutoMovieEngineMotionProfile.prepare({
          type: "minimum-jerk",
          from: 0,
          to: engine.affordance("pin").travel!,
          start: 0,
          end: release,
        });
      if (!arm.success) throw new AggregateError(arm.errors, "The capture requires an admitted pendulum profile.");
      if (!pin.success) throw new AggregateError(pin.errors, "The capture requires an admitted minimum-jerk profile.");
      const end: number = release + arm.value.period;
      return {
        duration: end,
        instants: [
          { time: release, label: "pin-release" },
          { time: end, label: "swing-period-end" },
        ],
        members: [
          {
            name: `${kind}-arm`,
            at: (t: number): IArchetypeCaptureExtendedArmouryAtResult => ({
              archetype: requireArchetypeFixture(engine.articulate({
                arm: arm.value.at(t).value,
                pin: pin.value.at(t).value,
              })),
            }),
          },
        ],
      };
    };
  subjects["cannon-launch"] = (): IArchetypeCaptureSubject => {
    const gun: Extract<ReturnType<typeof AutoMovieArchetypeCannon.create>, IAutoMovieResult.ISuccess<unknown>>["value"] =
      requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeCannon.create({
        kind: "fieldGun",
      })).articulate({ elevation: 5 }));
    const shot: Extract<ReturnType<typeof AutoMovieArchetypeProjectile.create>, IAutoMovieResult.ISuccess<unknown>>["value"] =
      requireArchetypeFixture(AutoMovieArchetypeProjectile.create({
        kind: "roundShot",
        model: "sixPounder",
      }));
    const launch: AutoMovieArchetypeCannon.ILaunch =
      requireArchetypeFixture(AutoMovieArchetypeCannon.launch(gun));
    if (shot.dimensions.diameter !== launch.calibre)
      throw new RangeError(
        "The canonical shot must match the actual six-pounder muzzle launch calibre",
      );
    const flight: IAutoMovieProjectile = {
      origin: { ...launch.origin },
      velocity: AutoMovieEngineVector3.scale(launch.direction, launch.speed),
      gravity: { x: 0, y: -AutoMovieEngineGravity.STANDARD, z: 0 },
    };
    const fire: number = 0.1;
    const shotAt: (t: number) => IAutoMovieProjectileState =
      AutoMovieEngineAir.prepareProjectile(flight);
    return {
      duration: fire + 0.04,
      instants: [
        { time: 0, label: "aimed" },
        { time: fire, label: "muzzle-release" },
        { time: fire + 0.04, label: "drag-free-window-end" },
      ],
      members: [
        {
          name: "field-gun-and-shot",
          at: (
            t: number,
          ): IArchetypeCaptureExtendedArmouryAtResultShape => {
            const state: IAutoMovieProjectileState = shotAt(
              Math.max(0, t - fire),
            );
            return {
              archetype: requireArchetypeFixture(AutoMovieArchetypeAssembly.of(
                "capture-cannon-launch",
                "Actual 6-pdr muzzle launch",
                {
                  cannon: {
                    archetype: gun,
                    placement: AutoMovieArchetypeFrame.upright({
                      x: 0,
                      y: 0,
                      z: 0,
                    }),
                  },
                  shot: {
                    archetype: shot,
                    placement: AutoMovieArchetypeFrame.upright(
                      AutoMovieEngineVector3.subtract(
                        state.position,
                        shot.affordance("body").frame.translation,
                      ),
                    ),
                  },
                },
              )),
            };
          },
        },
      ],
    };
  };
  return subjects;
}

interface IArchetypeCaptureExtendedArmouryAtResult {
  archetype: AutoMovieArchetype;
}

interface IArchetypeCaptureExtendedArmouryAtResultShape {
  archetype: AutoMovieArchetype;
}
