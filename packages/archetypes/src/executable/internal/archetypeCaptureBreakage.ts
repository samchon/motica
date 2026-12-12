import { AutoMovieEngineAir, AutoMovieEngineGravity } from "@automovie/engine";
import type { IAutoMovieProjectileState, IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeWall } from "../../architecture/AutoMovieArchetypeWall";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeAssembly } from "../../core/AutoMovieArchetypeAssembly";
import type { AutoMovieArchetypeFracture } from "../../core/AutoMovieArchetypeFracture";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeDrinkware } from "../../props/AutoMovieArchetypeDrinkware";
import type { ArchetypeCaptureSubjectFactory } from "./capture-subjects/ArchetypeCaptureSubjectFactory";
import type { IArchetypeCaptureSubject } from "./capture-subjects/IArchetypeCaptureSubject";
import { requireArchetypeFixture } from "../../internal/seeded-parameters/requireArchetypeFixture";

/**
 * Declared breaks, each followed briefly in free flight: an empty beer bottle,
 * whose producer declares its whole body as one fragment, and a breaching
 * wall, each of whose breached masonry blocks is one. These subjects invent no
 * shard pattern. Remainder dynamics and impacts are not part of that fracture
 * API.
 *
 * @returns The subjects, each with an authored 1 s fracture instant and a
 *   0.35 s flight window.
 * @throws {RangeError} If a producer exposes no declared break at its
 *   subject's hit.
 */
export function archetypeCaptureBreakage(): Readonly<
  Record<string, ArchetypeCaptureSubjectFactory>
> {
  return {
    "fracture-beer-bottle": (): IArchetypeCaptureSubject => captureBreakage(
      "bottle",
      requireArchetypeFixture(AutoMovieArchetypeDrinkware.create({ kind: "beerBottle", fill: 0 })),
      { energy: 40, momentum: { x: 0.2, y: 0, z: 0 } },
      AutoMovieArchetypeFrame.upright({ x: 0, y: 1.2, z: 0 }),
    ),
    "fracture-wall-breach": (): IArchetypeCaptureSubject => captureBreakage(
      "wall",
      requireArchetypeFixture(AutoMovieArchetypeWall.create({
        kind: "full",
        height: 2.5,
        length: 2.4384,
        thickness: 0.2,
        breach: { centre: 0, bottom: 0.8, width: 0.9, height: 0.85 },
        fractureEnergy: 2000,
      })),
      { energy: 2000, momentum: { x: 0, y: 0, z: -400 } },
      AutoMovieArchetypeFrame.upright({ x: 0, y: 0, z: 0 }),
    ),
  };
}

/**
 * One archetype intact until the fracture instant, then its remainder in place
 * and each fragment in free flight from the archetype's placement.
 *
 * @param name The archetype's name in the member and assembly ids.
 * @param archetype The archetype.
 * @param hit The hit that breaks it.
 * @param placement Where it stands.
 * @returns The subject.
 * @throws {RangeError} If the hit breaks off no declared fragment.
 */
function captureBreakage<Id extends string, Dimension extends string>(
  name: string,
  archetype: AutoMovieArchetype<Id, Dimension>,
  hit: AutoMovieArchetypeFracture.IHit,
  placement: IAutoMovieTransform,
): IArchetypeCaptureSubject {
  const broken: AutoMovieArchetypeFracture.IPieces<Id, Dimension> | null =
    requireArchetypeFixture(archetype.broken(hit));
  if (broken === null || broken.fragments.length === 0)
    throw new RangeError(
      `The canonical ${name} must expose its actual declared ${hit.energy} J break`,
    );
  const event: number = 1;
  const fragments: readonly IArchetypeCaptureBreakageFragment[] =
    broken.fragments.map(
      (
        piece: AutoMovieArchetypeFracture.IPiece<Dimension, Id>,
      ): IArchetypeCaptureBreakageFragment => ({
        id: piece.id,
        archetype: piece.archetype,
        flight: AutoMovieEngineAir.prepareProjectile({
          origin: { ...placement.translation },
          velocity: { ...piece.velocity },
          gravity: { x: 0, y: -AutoMovieEngineGravity.STANDARD, z: 0 },
        }),
      }),
    );
  return {
    duration: event + 0.35,
    instants: [
      { time: 0, label: "intact" },
      { time: event, label: "fracture" },
      { time: event + 0.35, label: "free-flight-window-end" },
    ],
    members: [
      {
        name: `actual-${name}-fracture`,
        at: (t: number): IArchetypeCaptureBreakageAtResult => {
          if (t < event)
            return {
              archetype: requireArchetypeFixture(AutoMovieArchetypeAssembly.of(
                `capture-intact-${name}`,
                `Intact ${name}`,
                { [name]: { archetype, placement } },
              )),
            };
          const members: Record<string, AutoMovieArchetypeAssembly.IMember> =
            {};
          if (broken.remainder !== null)
            members.remainder = { archetype: broken.remainder, placement };
          for (const fragment of fragments) {
            const state: IAutoMovieProjectileState = fragment.flight(
              t - event,
            );
            members[`fragment-${fragment.id}`] = {
              archetype: fragment.archetype,
              placement: AutoMovieArchetypeFrame.upright(state.position),
            };
          }
          return {
            archetype: requireArchetypeFixture(AutoMovieArchetypeAssembly.of(
              `capture-broken-${name}`,
              `Actual declared ${name} pieces`,
              members,
            )),
          };
        },
      },
    ],
  };
}

interface IArchetypeCaptureBreakageFragment {
  id: string;
  archetype: AutoMovieArchetype;
  flight: (t: number) => IAutoMovieProjectileState;
}

interface IArchetypeCaptureBreakageAtResult {
  archetype: AutoMovieArchetype;
}
