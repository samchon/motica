"use client";

import {
  type Dispatch,
  type ReactElement,
  type SetStateAction,
  useState,
} from "react";

import type { ILandingFilm } from "../../landing/ILandingFilm";

/**
 * The landing page's evidence graph, built from the film's own statements:
 * each beat answers the brief decisions it keeps, each module states how it
 * plays its beats, and the film plays the screenplay file. Pointing at a node
 * lights what it answers to and what answers to it, and shows the written
 * statement. A switch deletes the last module's statement for the last beat,
 * and the report beside the graph turns to the check's failure.
 *
 * The drawing is an image described in words, so its nodes take no focus;
 * the switch is the graph's one control.
 *
 * @param props The film whose documents the graph joins.
 * @returns The figure.
 */
export function EvidenceGraph(props: { film: ILandingFilm }): ReactElement {
  const { film }: { film: ILandingFilm } = props;
  const [broken, setBroken]: [boolean, Dispatch<SetStateAction<boolean>>] =
    useState<boolean>(false);
  const [focus, setFocus]: [
    string | null,
    Dispatch<SetStateAction<string | null>>,
  ] = useState<string | null>(null);
  const last: string = film.beats.at(-1)!.anchor;
  const owner: ILandingFilm["modules"][number] | undefined = film.modules.find(
    (m: ILandingFilm["modules"][number]): boolean => m.beats.includes(last),
  );

  // Columns of rows, each row's middle at an even spacing.
  const rows: number = Math.max(film.beats.length, film.decisions.length);
  function middle(
    index: number,
    count: number,
  ): number {
    return (rows - 1) / 2 + index - (count - 1) / 2;
  }
  const nodes: INode[] = [
    ...film.decisions.map(
      (label: string, i: number): INode => ({
        id: `brief:${label}`,
        column: 0,
        row: middle(i, film.decisions.length),
        label,
      }),
    ),
    ...film.beats.map(
      (beat: ILandingFilm.IBeat, i: number): INode => ({
        id: beat.anchor,
        column: 1,
        row: middle(i, film.beats.length),
        label: `#${beat.anchor}`,
      }),
    ),
    ...film.modules.map(
      (module: ILandingFilm["modules"][number], i: number): INode => ({
        id: `code:${module.file}`,
        column: 2,
        row: middle(i * 2, film.modules.length * 2 - 1),
        label: module.file.split("/").at(-1)!,
      }),
    ),
    { id: "film", column: 3, row: (rows - 1) / 2, label: "round.ts" },
  ];
  const edges: IEdge[] = [
    ...film.beats.flatMap((beat: ILandingFilm.IBeat): IEdge[] =>
      beat.cites.map(
        (label: string): IEdge => ({ from: beat.anchor, to: `brief:${label}` }),
      ),
    ),
    ...film.modules.flatMap(
      (module: ILandingFilm["modules"][number]): IEdge[] =>
        module.beats
          .filter(
            (anchor: string): boolean =>
              !(broken && module === owner && anchor === last),
          )
          .map(
            (anchor: string): IEdge => ({
              from: `code:${module.file}`,
              to: anchor,
            }),
          ),
    ),
    ...film.beats.map(
      (beat: ILandingFilm.IBeat): IEdge => ({ from: "film", to: beat.anchor }),
    ),
  ];
  const lit: Set<string> =
    focus === null ? new Set<string>() : reach(focus, edges);
  function x(column: number): number {
    return 24 + column * 196;
  }
  function y(row: number): number {
    return 48 + row * 56;
  }
  function find(id: string): INode {
    return nodes.find((n: INode): boolean => n.id === id)!;
  }

  return (
    <div className="am-graph">
      <figure className="am-graph-figure">
        <svg
          viewBox={`0 0 760 ${y(rows - 1) + 28}`}
          role="img"
          aria-labelledby="am-graph-title am-graph-desc"
        >
          <title id="am-graph-title">The evidence graph of one scene</title>
          <desc id="am-graph-desc">
            {film.beats
              .map(
                (beat: ILandingFilm.IBeat): string =>
                  `Beat ${beat.anchor} cites ${beat.cites.join(" and ")}.`,
              )
              .join(" ")}{" "}
            {film.modules
              .map(
                (module: ILandingFilm["modules"][number]): string =>
                  `${module.file} cites ${module.beats
                    .filter(
                      (a: string): boolean =>
                        !(broken && module === owner && a === last),
                    )
                    .join(", ")}.`,
              )
              .join(" ")}{" "}
            The film plays the screenplay file, every beat in order.
            {broken ? ` The beat ${last} is cited by no module.` : ""}
          </desc>
          {["Brief", "Screenplay", "Code", "Film"].map(
            (name: string, column: number): ReactElement => (
              <text key={name} x={x(column)} y={14} className="am-graph-column">
                {name}
              </text>
            ),
          )}
          {edges.map((edge: IEdge): ReactElement => {
            const a: INode = find(edge.from);
            const b: INode = find(edge.to);
            return (
              <path
                key={`${edge.from}-${edge.to}`}
                d={`M${x(a.column) - 6} ${y(a.row)} C ${x(a.column) - 90} ${y(a.row)}, ${x(b.column) + 90} ${y(b.row)}, ${x(b.column) + 6} ${y(b.row)}`}
                className="am-graph-edge"
                data-on={lit.has(edge.from) && lit.has(edge.to)}
              />
            );
          })}
          {nodes.map(
            (node: INode): ReactElement => (
              <g
                key={node.id}
                className="am-graph-node"
                data-on={lit.has(node.id)}
                data-missing={broken && node.id === last}
                onMouseEnter={(): void => setFocus(node.id)}
                onMouseLeave={(): void => setFocus(null)}
              >
                <circle cx={x(node.column)} cy={y(node.row)} r={7} />
                <text x={x(node.column) + 12} y={y(node.row) + 4}>
                  {node.label}
                </text>
              </g>
            ),
          )}
        </svg>
      </figure>
      <div className="am-graph-side">
        <button
          type="button"
          className="am-graph-switch"
          aria-pressed={broken}
          onClick={(): void => setBroken(!broken)}
        >
          {broken
            ? `Restore the statement for #${last}`
            : `Delete the statement for #${last}`}
        </button>
        <pre className="am-terminal" data-failed={broken} aria-live="polite">
          {(broken ? film.report.failing : film.report.passing).join("\n")}
          {"\n"}
          <span className="am-terminal-exit">exit {broken ? 1 : 0}</span>
        </pre>
        <p className="am-graph-statement" aria-live="polite">
          {statement(film, focus, broken, last)}
        </p>
        <p className="am-graph-note">
          An abridged report in the format <code>@wrtnlabs/evidence</code>{" "}
          prints, for this example.
        </p>
      </div>
    </div>
  );
}

/** One node of the graph. */
interface INode {
  /** Its key among the nodes and edges. */
  id: string;

  /** Its column: brief, screenplay, code or film. */
  column: number;

  /** Its row, from the top; a fraction centres it. */
  row: number;

  /** What it shows. */
  label: string;
}

/** One citation: the citing node and the cited one. */
interface IEdge {
  /** The citing node's id. */
  from: string;

  /** The cited node's id. */
  to: string;
}

/** Every node a node depends on or is depended on by, itself included. */
function reach(start: string, edges: IEdge[]): Set<string> {
  const out: Set<string> = new Set<string>([start]);
  for (const direction of ["down", "up"] as const) {
    const queue: string[] = [start];
    while (queue.length !== 0) {
      const id: string = queue.pop()!;
      for (const edge of edges) {
        const next: string | null =
          direction === "down"
            ? edge.from === id
              ? edge.to
              : null
            : edge.to === id
              ? edge.from
              : null;
        if (next !== null && !out.has(next)) {
          out.add(next);
          queue.push(next);
        }
      }
    }
  }
  return out;
}

/**
 * The written statement behind a node: what a decision is answered by, what
 * a beat answers and says, the reasons a module gives for its beats, or what
 * the film plays.
 */
function statement(
  film: ILandingFilm,
  focus: string | null,
  broken: boolean,
  last: string,
): string {
  if (focus === null)
    return "Point at a node to read the statement that answers it.";
  if (focus === "film")
    return `round.ts plays ${film.file.split("/").at(-1)!}, every beat in order.`;
  if (focus.startsWith("brief:")) {
    const decision: string = focus.slice("brief:".length);
    const beats: string[] = film.beats
      .filter((b: ILandingFilm.IBeat): boolean => b.cites.includes(decision))
      .map((b: ILandingFilm.IBeat): string => `#${b.anchor}`);
    return `${decision} is answered by ${beats.join(", ")}.`;
  }
  if (focus.startsWith("code:")) {
    const file: string = focus.slice("code:".length);
    const module = film.modules.find((entry) => entry.file === file);
    return film.beats
      .filter(({ anchor }) => module?.beats.includes(anchor) && !(broken && anchor === last))
      .map(({ anchor, text }) => `#${anchor}: ${text}`)
      .join(" ");
  }
  const beat: ILandingFilm.IBeat | undefined = film.beats.find(
    (b: ILandingFilm.IBeat): boolean => b.anchor === focus,
  );
  return beat === undefined
    ? ""
    : `#${beat.anchor} keeps ${beat.cites.join(" and ")}: ${beat.text}`;
}
