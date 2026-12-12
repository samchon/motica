import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IShareHolder } from "./IShareHolder";
import type { IShareKey } from "./IShareKey";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Resolve shared windows and require continuous coverage of the path. */
export function holderWindows<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.IShare<Instant>,
  sites: readonly IAutoMovieAffordance[],
  path: readonly IShareKey[],
): IAutoMovieResult<readonly IShareHolder[], IAutoMovieMotionError, null> {
  const actionEnd: number = props.phases.end;
  const shared: boolean = props.holders.some(
    ({ subject }: IAutoMovieMotionHumanCustody.IHolder<Instant>): boolean =>
      subject !== undefined && subject !== context.subject,
  );
  const holders: IShareHolder[] = [];
  for (const [index, holder] of props.holders.entries()) {
    const axis: string = `holders[${index}]`;
    if (shared && holder.subject === undefined)
      return refuseHumanMotion({
        kind: "parameter",
        axis: `${axis}.subject`,
        value: holder.subject,
        reason: "an implicit holder would change identity across the acts",
        fix: "give each holder's subject on every copy of the shared list",
      }, context.offset);
    const subject: string = holder.subject ?? context.subject;
    const start: number =
      holder.start === undefined ? 0 : props.phases.time(holder.start);
    const end: number =
      holder.end === undefined ? actionEnd : props.phases.time(holder.end);
    if (start < 0 || end > actionEnd || start >= end)
      return refuseHumanMotion({
        kind: "parameter",
        axis: `${axis}.end`,
        value: end,
        reason: `${subject}'s ${holder.side} grip needs a forward window inside the action`,
        fix: "name an opening before the release, both inside the phases",
      }, context.offset + Math.max(0, start));
    const site: IAutoMovieAffordance | undefined = sites.find(
      (site: IAutoMovieAffordance): boolean => site.id === holder.site,
    );
    if (site === undefined)
      return refuseHumanMotion({
        kind: "affordance",
        axis: `${axis}.site`,
        value: holder.site,
        feasible: {
          kind: "alternatives",
          values: sites.map(({ id }: IAutoMovieAffordance): string => id),
        },
        reason: `prop "${props.prop}" declares no site "${holder.site}"`,
        fix: "name a site the prop declares",
      }, context.offset + start);
    holders.push({
      index,
      subject,
      side: holder.side,
      site,
      startsHeld: holder.start === undefined,
      continues: holder.end === undefined,
      start,
      end,
      ...(holder.freedom === undefined ? {} : { freedom: holder.freedom }),
    });
  }
  const ordered: readonly IShareHolder[] = [...holders].sort(
    (a: IShareHolder, b: IShareHolder): number => a.start - b.start,
  );
  const closed: Map<string, Map<AutoMovieHumanSide, number>> = new Map();
  const last: number = path[path.length - 1]!.time;
  let covered: number = path[0]!.time;
  let holding: boolean = false;
  for (const holder of ordered) {
    const hands: Map<AutoMovieHumanSide, number> =
      closed.get(holder.subject) ?? new Map();
    if ((hands.get(holder.side) ?? -Infinity) >= holder.start)
      return refuseHumanMotion({
        kind: "parameter",
        axis: `holders[${holder.index}].start`,
        value: holder.start,
        reason: `${holder.subject}'s ${holder.side} hand has another grip at that instant`,
        fix: "leave time to move that hand between sites",
      }, context.offset + holder.start);
    hands.set(holder.side, holder.end);
    closed.set(holder.subject, hands);
    if (holder.start <= covered && holder.end >= covered) {
      holding = true;
      covered = holder.end;
    }
  }
  if (!holding || covered < last)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "holders",
      value: covered,
      reason: `the shared prop has no continuous grip from the first path key through ${last} s`,
      fix: "keep at least one grip closed at each second of the path",
    }, context.offset + covered);
  return { success: true, value: holders };
}
