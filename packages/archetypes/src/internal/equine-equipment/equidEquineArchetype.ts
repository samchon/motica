import { AutoMovieArchetypeEquine } from "../../animals/AutoMovieArchetypeEquine";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { isArchetypeError } from "../seeded-parameters/isArchetypeError";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import { EquineHeaded } from "../equine-body-placement/EquineHeaded";
import { EquineNodding } from "../equine-body-placement/EquineNodding";
import { EquineQuartered } from "../equine-body-placement/EquineQuartered";
import { massEquineArchetype } from "../equine-body-placement/massEquineArchetype";
import { EQUINE_BREATHING_NOSTRILS } from "../quadruped-anatomy/EQUINE_BREATHING_NOSTRILS";
import { EQUINE_BREATHING_RIBCAGE } from "../quadruped-anatomy/EQUINE_BREATHING_RIBCAGE";
import { layQuadrupedBodyArchetype } from "../quadruped-anatomy/layQuadrupedBodyArchetype";
import { rigEquineArchetype } from "../quadruped-anatomy/rigEquineArchetype";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { EQUINE_PACK_BANDS } from "./EQUINE_PACK_BANDS";
import type { EquineTackDimensions } from "./EquineTackDimensions";
import type { EquineTackSelection } from "./EquineTackSelection";
import { layEquineTack } from "./layEquineTack";
import { selectEquineTack } from "./selectEquineTack";

/**
 * An equid of a profile with its tack: the shared quadruped body from the
 * profile's proportions, under the chosen tack as
 * `AutoMovieArchetypeHorse.create` describes it.
 */
export function equidEquineArchetype(
  profile: AutoMovieArchetypeEquine.IProfile | undefined,
  params: AutoMovieArchetypeEquine.IParams,
  draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeEquine.Dimension>,
  errors: IAutoMovieArchetypeError[],
): AutoMovieArchetype.IConstruction<AutoMovieArchetypeEquine.Affordance, AutoMovieArchetypeEquine.Dimension> {
  const tack: AutoMovieArchetypeEquine.Tack = params.tack ?? "saddle";
  draw.model("tack", tack, {
    bare: {},
    harness: {},
    both: {},
    pack: {},
    saddle: {},
    bareback: {},
    sidesaddle: {},
    surcingle: {},
    double: {},
    trick: {},
  } satisfies Readonly<Record<AutoMovieArchetypeEquine.Tack, object>>);
  const seatSize: number | undefined = draw.model<AutoMovieArchetypeEquine.Seat>(
    "seat", params.seat, AutoMovieArchetypeEquine.SEATS,
  ).figures.seatSize;
  const reinWidth: number | undefined = draw.model<AutoMovieArchetypeEquine.Rein>(
    "rein", params.rein, AutoMovieArchetypeEquine.REINS,
  ).figures.reinWidth;
  // A pack saddle draws its own dimension beside the equid's.
  const bands: Readonly<Partial<Record<AutoMovieArchetypeEquine.Free, IAutoMovieArchetypeBand>>> =
    tack === "pack"
      ? { ...profile?.bands, ...EQUINE_PACK_BANDS }
      : profile?.bands ?? {};
  const drawn: Partial<Record<AutoMovieArchetypeEquine.Free, number>> = {
    ...draw.dimensions(bands),
    ...profile?.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  if (profile === undefined || seatSize === undefined || reinWidth === undefined)
    throw new Error(`${draw.archetype}: the admitted equid recipe has no profile, seat or rein figure`);
  function need(name: AutoMovieArchetypeEquine.Free): number {
    const value: number | undefined = drawn[name];
    if (value === undefined)
      throw new Error(
        `${draw.archetype}: no band or figure gives ${name}`,
      );
    return value;
  }
  const selected: EquineTackSelection = selectEquineTack(
    tack,
    drawn.croupClearance,
    profile.archetype,
  );
  const free: Record<Exclude<AutoMovieArchetypeEquine.Free, "croupClearance">, number> = {
    withersHeight: need("withersHeight"),
    stirrupDrop: need("stirrupDrop"),
    stirrupWidth: need("stirrupWidth"),
    tempo: need("tempo"),
    breechingDrop: need("breechingDrop"),
  };
  const girth: number = draw.derive("girth", profile.girth(free.withersHeight));
  const d: EquineTackDimensions = {
    ...free,
    girth,
    mass: draw.derive(
      "mass",
      profile.mass ?? massEquineArchetype(free.withersHeight, girth),
    ),
    seatSize,
    reinWidth,
  };
  const builder: AutoMovieArchetypeBuilder<AutoMovieArchetypeEquine.Affordance, AutoMovieArchetypeEquine.Dimension> =
    new AutoMovieArchetypeBuilder({
      id: params.id,
      name: profile.names[tack] ?? profile.archetype,
      draw,
      material: "skin",
    });
  const h: number = d.withersHeight;
  const at: AutoMovieArchetypeEquine.IRig = rigEquineArchetype(d, profile.body);
  builder.publish({
    kind: "quadruped",
    species: {
      archetype: profile.archetype,
      stance: profile.body.stance,
      table: profile.table,
      foot: "hoof",
      nodding: EquineNodding,
      headed: EquineHeaded,
      quartered: EquineQuartered,
      noddingContacts: [],
    },
    barrel: layQuadrupedBodyArchetype(profile.body, builder, h, at, true),
    breathing: {
      ribcage: EQUINE_BREATHING_RIBCAGE,
      nostrils: EQUINE_BREATHING_NOSTRILS,
    },
  });

  // The tack's read weight is its own, beside the equid's (`layEquineTack`).
  try {
    return {
      success: true,
      value: builder.build(d.mass + layEquineTack(selected, builder, d, at), {
        rests: profile.body.foot,
      }),
    };
  } catch (error) {
    if (isArchetypeError(error))
      return refusedArchetypeConstruction([error]);
    throw error;
  }
}
