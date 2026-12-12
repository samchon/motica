import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { releaseHumanContacts } from "../action-preparation/releaseHumanContacts";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { admitHumanParts } from "./admitHumanParts";
import { joinHumanParts } from "./joinHumanParts";
import { orderHumanTracks } from "./orderHumanTracks";

/** Return a composed action or its independently admitted parts and findings. */
export function prepareHumanAuthoringResult(
  context: Context,
  props: IAutoMovieMotionHumanAuthoring.IPrepareResult,
): IPreparedResult {
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  let keeping: boolean = true;
  const kept: IAutoMovieMotionHumanPreparedPart[] = [];
  for (const part of [props.base, ...props.parts]) {
    if (!("success" in part)) {
      if (keeping) kept.push(part);
      continue;
    }
    if (part.warnings !== undefined) warnings.push(...part.warnings);
    if (keeping && part.value !== null) kept.push(part.value);
    if (!part.success) {
      errors.push(...part.errors);
      keeping = false;
    }
  }
  const metadata: Pick<IPreparedResult, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  const [base, ...parts]: readonly IAutoMovieMotionHumanPreparedPart[] = kept;
  if (base === undefined) return { success: false, value: null, errors, ...metadata };
  const admitted: ReturnType<typeof admitHumanParts> =
    admitHumanParts(context, { phases: props.phases, base, parts });
  if (keeping && admitted.success) {
    const value: IAutoMovieMotionHumanPrepared = compose({ ...props, base, parts });
    if (props.decisive === undefined || value.decisive !== undefined)
      return { success: true, value, ...metadata };
    return {
      success: false,
      value,
      errors: [toHumanMotionError({
        kind: "parameter",
        axis: "decisive",
        value: props.decisive,
        feasible: {
          kind: "alternatives",
          values: value.events.map((event: IAutoMovieMotionEvent): string => event.name),
        },
        reason: `the act names no event "${props.decisive}"`,
        fix: "name the decisive instant by one of the act's events",
      })],
      ...metadata,
    };
  }
  if (!admitted.success) errors.push(...admitted.errors);
  if (admitted.value === null)
    return { success: false, value: null, errors, ...metadata };
  const {
    decisive: _decisive, interrupts: _interrupts, ...retained
  }: IAutoMovieMotionHumanAuthoring.IPrepareResult = props;
  const [keptBase, ...keptParts]: readonly [
    IAutoMovieMotionHumanPreparedPart, ...IAutoMovieMotionHumanPreparedPart[],
  ] = admitted.value;
  const value: IAutoMovieMotionHumanPrepared = compose({
    ...retained,
    phases: { end: props.phases.end, events: (): [] => [] },
    base: keptBase,
    parts: keptParts,
  });
  return { success: false, value, errors, ...metadata };
}

function compose(props: IPrepare): IAutoMovieMotionHumanPrepared {
  const joined: IAutoMovieMotionHumanPreparedPart = joinHumanParts([
    props.base,
    ...props.parts,
  ]);
  const added: Pick<
    IAutoMovieMotionHumanPreparedPart,
    "tracks" | "events" | "contacts" | "variations"
  > = {
    tracks: joined.tracks.slice(props.base.tracks.length),
    events: joined.events.slice(props.base.events.length),
    contacts: joined.contacts.slice(props.base.contacts.length),
    variations: joined.variations.slice(props.base.variations.length),
  };
  const phased: readonly IAutoMovieMotionEvent[] = props.phases.events();
  const events: readonly IAutoMovieMotionEvent[] = [
    ...phased,
    ...props.base.events.filter(
      (event: IAutoMovieMotionEvent): boolean =>
        !phased.some(
          (named: IAutoMovieMotionEvent): boolean =>
            named.name === event.name,
        ),
    ),
    ...added.events,
  ];
  const missing: boolean =
    props.decisive !== undefined &&
    !events.some(
      (event: IAutoMovieMotionEvent): boolean =>
        event.name === props.decisive,
    );
  let {
    balanceWindow,
    physicalWindow,
  }: IPrepare = props;
  for (const track of props.base.tracks) {
    if (track.type !== "posture" || track.over) continue;
    if (balanceWindow === undefined) balanceWindow = track.balanceWindow;
    if (physicalWindow === undefined) physicalWindow = track.physicalWindow;
    if (balanceWindow !== undefined && physicalWindow !== undefined) break;
  }
  return {
    ...joined,
    end: props.phases.end,
    tracks: orderHumanTracks(joined.tracks, joined.inputs),
    events,
    contacts: [
      ...releaseHumanContacts(
        props.base.contacts,
        added.tracks,
        props.phases.end,
      ),
      ...added.contacts,
    ],
    variations: [
      ...props.base.variations,
      ...(props.phases.uses ?? []),
      ...added.variations,
    ],
    cues: [...joined.cues].sort(
      (
        a: IAutoMovieMotionHumanAuthoring.ICue,
        b: IAutoMovieMotionHumanAuthoring.ICue,
      ): number =>
        a.time - b.time ||
        (a.entity < b.entity ? -1 : a.entity > b.entity ? 1 : 0) ||
        (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
    ),
    interrupts: props.interrupts ?? {},
    ...(props.accepts === undefined ? {} : { accepts: props.accepts }),
    ...(props.family === undefined ? {} : { family: props.family }),
    ...(props.overlay === undefined ? {} : { overlay: props.overlay }),
    ...(props.physical === undefined ? {} : { physical: props.physical }),
    ...(physicalWindow === undefined ? {} : { physicalWindow }),
    ...(props.balance === undefined ? {} : { balance: props.balance }),
    ...(balanceWindow === undefined ? {} : { balanceWindow }),
    ...(props.decisive === undefined || missing ? {} : { decisive: props.decisive }),
    ...(props.yields === undefined ? {} : { yields: props.yields }),
  };
}

type Context = Pick<IAutoMovieMotionHumanActionContext, "subject"> &
  Partial<Pick<IAutoMovieMotionHumanActionContext, "body">>;
type IPreparedResult = IAutoMovieResult<
  IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null
>;

type IPrepare = Omit<IAutoMovieMotionHumanAuthoring.IPrepare, "phases"> & {
  phases: Pick<
    IAutoMovieMotionHumanAuthoring.IPrepare["phases"],
    "end" | "events" | "uses"
  >;
};
