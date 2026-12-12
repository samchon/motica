import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieModelPart,
  IAutoMovieQuaternion,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeEquineCare } from "../../animals/AutoMovieArchetypeEquineCare";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { UP } from "../world-axes/UP";
import { ZERO } from "../world-axes/ZERO";
import type { IEquineCareBinding } from "./IEquineCareBinding";
import type { IQuadrupedBar } from "./IQuadrupedBar";
import type { IQuadrupedBarrelBar } from "./IQuadrupedBarrelBar";
import { posedQuadrupedBarrel } from "./posedQuadrupedBarrel";
import { readQuadrupedBar } from "./readQuadrupedBar";

/** Read an equid's care points. */
export function ofEquineCareArchetype(
  animal: Pick<AutoMovieArchetype, "archetype" | "record" | "parts">,
): AutoMovieArchetypeEquineCare.IPoints {
  const parts: Map<string, IAutoMovieModelPart> = new Map(
    animal.parts.map(
      (part: IAutoMovieModelPart): [string, IAutoMovieModelPart] => [
        part.id,
        part,
      ],
    ),
  );
  function placed(id: string): IAutoMovieModelPart {
    const part: IAutoMovieModelPart | undefined = parts.get(id);
    if (part === undefined)
      throw new RangeError(`An equid's care points need its placed ${id}`);
    return part;
  }
  const bindings: Map<string, IEquineCareBinding> = new Map();
  const affordances: IAutoMovieAffordance[] = [];
  function bind(record: IAutoMovieAffordance, id: string): void {
    const part: IAutoMovieModelPart = placed(id);
    const was: IAutoMovieTransform | null = part.transform;
    if (was === null)
      throw new RangeError(`An equid's care points need its placed ${id}`);
    affordances.push(record);
    bindings.set(record.id, {
      part: id,
      index: animal.parts.indexOf(part),
      record,
      origin: { ...was.translation },
      inverse: AutoMovieEngineQuaternion.inverse(was.rotation),
    });
  }
  function add(
    id: string,
    part: string,
    point: IAutoMovieVector3,
    normal: IAutoMovieVector3,
    along: IAutoMovieVector3,
    held: number | null,
  ): void {
    bind(
      {
        id,
        kind: held === null ? "surface" : "handle",
        frame: AutoMovieArchetypeFrame.facing(point, normal, along),
        extent: null,
        ...(held === null
          ? {}
          : { grip: "power", aperture: 2 * held, symmetry: "round" }),
      },
      part,
    );
  }

  // The barrel's flanks at the middle of the trunk, stroked backward.
  const trunk: IQuadrupedBarrelBar = posedQuadrupedBarrel(animal, "trunk");
  const middle: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
    trunk.from,
    trunk.to,
  )(0.5);
  const back: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.subtract(trunk.from, trunk.to),
  );
  for (const [id, sign] of [
    ["groomLeft", 1],
    ["groomRight", -1],
  ] as const)
    add(
      id,
      "trunk",
      AutoMovieEngineVector3.addScaled(
        middle,
        { x: sign, y: 0, z: 0 },
        trunk.section.halfWidth,
      ),
      { x: sign, y: 0, z: 0 },
      back,
      null,
    );

  // The poll's crown, dorsal to the head capsule's axis.
  const head: IQuadrupedBar = readQuadrupedBar(placed("head"));
  const along: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.subtract(head.to, head.from),
  );
  const up: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.addScaled(UP, along, -along.y),
  );
  add(
    "poll",
    "head",
    AutoMovieEngineVector3.addScaled(head.from, up, head.radius),
    up,
    { x: 1, y: 0, z: 0 },
    null,
  );

  // The headgear socket is the head's own frame at the poll, +Y along the head and +X to the left: a fitted halter's `seat` (`createHalter`) is laid on it.
  bind(
    {
      id: "headgear",
      kind: "socket",
      frame: AutoMovieArchetypeFrame.facing(head.from, along, {
        x: 1,
        y: 0,
        z: 0,
      }),
      extent: null,
    },
    "head",
  );

  // The saddle socket is the model's own frame carried by the trunk: a saddle prop made in that frame (`EquineSaddleProp`) is laid on it.
  bind(
    {
      id: "saddle",
      kind: "socket",
      frame: AutoMovieArchetypeFrame.upright(ZERO),
      extent: null,
    },
    "trunk",
  );

  // Each hoof held round the middle of its pastern bar, a handle whose frame lies on the bar's axis with its outer side as the normal, as a handler beside the limb takes it.
  for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS) {
    const id: AutoMovieArchetypeQuadrupedBody.Bone =
      AutoMovieArchetypeQuadrupedBody.BONES[limb][3];
    const pastern: IQuadrupedBar = readQuadrupedBar(placed(id));
    const axis: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.subtract(pastern.to, pastern.from),
    );
    const sign: number = limb.startsWith("left") ? 1 : -1;
    const outside: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.addScaled(
        { x: sign, y: 0, z: 0 },
        axis,
        -sign * axis.x,
      ),
    );
    add(
      `${limb}Hoof`,
      id,
      AutoMovieEngineVector3.prepareLerp(pastern.from, pastern.to)(0.5),
      outside,
      axis,
      pastern.radius,
    );
  }
  return {
    affordances,
    frame: (
      sample: AutoMovieArchetypeRide.IPose<string, string>,
      id: string,
    ): AutoMovieArchetype.IAdmission<IAutoMovieTransform> => {
      const binding: IEquineCareBinding | undefined = bindings.get(id);
      if (binding === undefined)
        return refuseArchetypeOperation({
          kind: "parameter",
          archetype: "equid",
          axis: "point",
          value: id,
          feasible: { kind: "alternatives", values: [...bindings.keys()] },
          reason: `no care point ${id}`,
          fix: "name one of the equid's care points",
        });
      const posed: readonly IAutoMovieModelPart[] = sample.archetype.parts;
      const indexed: IAutoMovieModelPart | undefined = posed[binding.index];
      const now: IAutoMovieTransform | null | undefined = (
        indexed?.id === binding.part
          ? indexed
          : posed.find(
              (candidate: IAutoMovieModelPart): boolean =>
                candidate.id === binding.part,
            )
      )?.transform;
      if (now === null || now === undefined)
        throw new RangeError(`The posed equid lost its placed ${binding.part}`);
      const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
        now.rotation,
        binding.inverse,
      );
      const value: IAutoMovieTransform = AutoMovieArchetypeFrame.compose(
        sample.placement,
        AutoMovieArchetypeFrame.move(
          {
            rotation: turn,
            translation: AutoMovieEngineVector3.subtract(
              now.translation,
              AutoMovieEngineQuaternion.rotateVector(turn, binding.origin),
            ),
          },
          binding.record.frame,
        ),
      );
      return { success: true, value };
    },
  };
}
