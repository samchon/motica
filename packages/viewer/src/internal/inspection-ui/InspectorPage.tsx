import type {
  IAutoMovieInspectionDiagnostics,
  IAutoMovieInspectionDroppedLabel,
  IAutoMovieInspectionLegendEntry,
  IAutoMovieInspectionPick,
  IAutoMovieInspectionTrail,
} from "@automovie/interface";
import {
  AutoMovieRenderDraw,
  AutoMovieRenderInspectionMarks,
  type IAutoMovieRenderDrawSubject,
} from "@automovie/render";
import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  type ChangeEvent,
  type Dispatch,
  type JSX,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  type SetStateAction,
} from "react";

import type { AutoMovieViewerInspector } from "../../inspector/AutoMovieViewerInspector";
import { AutoMovieViewerInspectorPlayhead } from "../../inspector/AutoMovieViewerInspectorPlayhead";
import type { IAutoMovieViewerInspectorProps } from "../../inspector/IAutoMovieViewerInspectorProps";
import type { IAutoMovieViewerInspectorScene } from "../../inspector/IAutoMovieViewerInspectorScene";
import type { IAutoMovieViewerInspectorState } from "../../inspector/IAutoMovieViewerInspectorState";
import type { IInspectorPickEntry } from "../inspection/IInspectorPickEntry";
import { createInspectorState } from "../inspection/createInspectorState";
import { describeInspectorPicks } from "../inspection/describeInspectorPicks";
import { formatInspectorAddress } from "../inspection/formatInspectorAddress";
import { mountInspectorScene } from "../inspection/mountInspectorScene";
import { reduceInspectorState } from "../inspection/reduceInspectorState";
import { createInspectorCanvasHost } from "./createInspectorCanvasHost";
import { handleInspectorKey } from "./handleInspectorKey";
import { InspectorDiagnosticsPanel } from "./panels/InspectorDiagnosticsPanel";
import { InspectorMarksPanel } from "./panels/InspectorMarksPanel";
import { InspectorMotionTrailPanel } from "./panels/InspectorMotionTrailPanel";
import { InspectorPickPanel } from "./panels/InspectorPickPanel";
import { InspectorRequestPanel } from "./panels/InspectorRequestPanel";
import { InspectorSelectionPanel } from "./panels/InspectorSelectionPanel";
import { InspectorShadePanel } from "./panels/InspectorShadePanel";
import { InspectorTimePanel } from "./panels/InspectorTimePanel";
import { InspectorViewPanel } from "./panels/InspectorViewPanel";

/** Compose the inspector panels and keep them synchronized with one mounted scene. */
export function InspectorPage(
  props: IAutoMovieViewerInspectorProps,
): JSX.Element {
  const [state, dispatch] = useReducer(
    reduceInspectorState,
    props.initialText,
    createInspectorState,
  );
  const [playhead] = useState<AutoMovieViewerInspectorPlayhead>(
    (): AutoMovieViewerInspectorPlayhead =>
      new AutoMovieViewerInspectorPlayhead(),
  );
  const [facts, setFacts] =
    useState<IAutoMovieViewerInspectorScene.IFacts | null>(null);
  const [legend, setLegend] = useState<IAutoMovieInspectionLegendEntry[]>([]);
  const [labels, setLabels] =
    useState<IAutoMovieViewerInspectorScene.ILabels>(UNLABELLED);
  const [motionTrails, setMotionTrails] = useState<{
    readonly trails: readonly IAutoMovieInspectionTrail[];
    readonly seconds: number;
  } | null>(null);
  const [picks, setPicks] = useState<readonly IAutoMovieInspectionPick[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const [diagnosticMessage, setDiagnosticMessage] = useState<string | null>(
    null,
  );
  const latestDiagnostics = useRef<IAutoMovieInspectionDiagnostics | null>(
    null,
  );
  const selectedPath = useRef<string>("");
  const [coveragePath, setCoveragePath] = useState<string>("");
  const [selectedCoverage, setSelectedCoverage] =
    useState<AutoMovieRenderInspectionMarks.ISelectedDiagnostics | null>(null);
  const showCoverage = useCallback((path: string): void => {
    const packet = latestDiagnostics.current;
    setSelectedCoverage(
      path === "" || packet === null
        ? null
        : AutoMovieRenderInspectionMarks.selectDiagnostics({
            observations: AutoMovieRenderInspectionMarks.reduceEpisodes([
              packet,
            ]),
            paths: [path],
          }),
    );
  }, []);
  const [incidents, setIncidents] = useState<
    IAutoMovieViewerInspectorScene.IIncident[]
  >([]);
  const [witnesses, setWitnesses] = useState<boolean>(true);
  const canvas: RefObject<HTMLCanvasElement | null> =
    useRef<HTMLCanvasElement>(null);
  const scene: RefObject<IAutoMovieViewerInspectorScene | null> =
    useRef<IAutoMovieViewerInspectorScene>(null);
  const { onRequestChange } = props;

  // A subject the request cannot name is shown as an error, with the subject choice still offered.
  const names: string[] = Object.keys(props.subjects);
  let name: string | null = null;
  let unnamed: string | null = null;
  try {
    name = AutoMovieRenderDraw.selectAutoMovieDrawSubject(
      names,
      state.request.subject,
    );
  } catch (error) {
    unnamed = error instanceof Error ? error.message : String(error);
  }

  // The scene lives as long as its subject; the effect reruns only then, so the request it captures is the one in force at mount.
  const request: IAutoMovieViewerInspectorState["request"] = state.request;
  const subject: IAutoMovieRenderDrawSubject | null =
    name === null ? null : props.subjects[name]!;
  useEffect((): (() => void) | undefined => {
    if (canvas.current === null || subject === null || name === null)
      return undefined;
    const mounted: IAutoMovieViewerInspectorScene =
      mountInspectorScene({
        subject,
        name,
        request,
        playhead,
        host: createInspectorCanvasHost(canvas.current),
        report: {
          ready: setFacts,
          legend: setLegend,
          labels: setLabels,
          motionTrails: (trails, seconds): void =>
            setMotionTrails(trails.length === 0 ? null : { trails, seconds }),
          picks: setPicks,
          error: setFailure,
          diagnostics: (packet: IAutoMovieInspectionDiagnostics): void => {
            latestDiagnostics.current = packet;
            setDiagnosticMessage(describeDiagnostics(packet));
            if (selectedPath.current !== "") showCoverage(selectedPath.current);
          },
          diagnosticIncident: (
            entry: IAutoMovieViewerInspectorScene.IIncident,
          ): void => {
            setIncidents(
              (
                list: IAutoMovieViewerInspectorScene.IIncident[],
              ): IAutoMovieViewerInspectorScene.IIncident[] =>
                [entry, ...list].slice(0, INCIDENT_LIMIT),
            );
            if (entry.kind === "first")
              console.error(
                `AutoMovie ${describeFinding(entry.observation)}`,
                entry.observation,
              );
            else
              console.error(
                `AutoMovie ${entry.episode.first.finding.paths.join(" / ")} ${entry.basis === "frames" ? "on consecutive frames" : "in painted playback samples, unchecked between them,"} from ${describeTime(entry.firstSample)} to ${describeTime(entry.episode.last)}. Worst ${entry.basis === "frames" ? "measured" : "observed"} at ${describeFinding(entry.episode.worst)}`,
                entry.episode,
              );
          },
          refused: (
            drawn: IAutoMovieViewerInspectorState["request"],
            message: string,
          ): void =>
            dispatch({ type: "restore", request: drawn, error: message }),
        },
      });
    scene.current = mounted;
    return (): void => {
      scene.current = null;
      setFacts(null);
      setLabels(UNLABELLED);
      setMotionTrails(null);
      setPicks([]);
      latestDiagnostics.current = null;
      setSelectedCoverage(null);
      setDiagnosticMessage(null);
      setIncidents([]);
      mounted.dispose();
    };
  }, [subject, name, playhead, showCoverage]);

  // Witness visibility is a display choice the mount reads on its next frame.
  useEffect((): void => {
    scene.current?.overlay(witnesses);
  }, [witnesses, subject]);

  // Every request reaches the scene and the page's address.
  useEffect((): void => {
    scene.current?.apply(request);
    onRequestChange?.(formatInspectorAddress(request));
  }, [request, onRequestChange]);

  // The column of sections moves under the transport when the inspector is
  // too narrow for both, measured on the inspector itself, since the page's
  // width is not the component's.
  const root: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow]: [boolean, Dispatch<SetStateAction<boolean>>] =
    useState<boolean>(false);
  useEffect((): (() => void) | undefined => {
    if (root.current === null || typeof ResizeObserver === "undefined")
      return undefined;
    const observer: ResizeObserver = new ResizeObserver(
      (entries: ResizeObserverEntry[]): void =>
        setNarrow((entries[0]?.contentRect.width ?? NARROW) < NARROW),
    );
    observer.observe(root.current);
    return (): void => observer.disconnect();
  }, []);

  // The playback keys, while focus is in the inspector; the handler leaves a
  // shortcut and a key a control answers itself to the page.
  function keys(event: KeyboardEvent<HTMLDivElement>): void {
    const result: AutoMovieViewerInspector.IHandleKeyResult =
      handleInspectorKey(
        {
          key: event.key,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          altKey: event.altKey,
          // The key goes to the focused element, which is the event's target.
          target: event.currentTarget.ownerDocument.activeElement,
        },
        playhead,
        facts?.fps ?? null,
      );
    if (!result.handled) return;
    event.preventDefault();
    if (result.seconds !== null)
      dispatch({ type: "time", seconds: result.seconds });
  }

  const inspection: IAutoMovieViewerInspectorState["request"]["inspection"] =
    request.inspection;
  const picked: IInspectorPickEntry[] = describeInspectorPicks(
    inspection.pick,
    picks,
  );
  return (
    <div
      ref={root}
      onKeyDown={keys}
      style={{
        display: "flex",
        flexDirection: narrow ? "column" : "row",
        gap: 12,
        fontFamily: "sans-serif",
        fontSize: 13,
      }}
    >
      <div style={{ flex: "1 1 auto", minWidth: 0 }}>
        <div style={{ position: "relative" }}>
          <canvas
            ref={canvas}
            tabIndex={0}
            role="application"
            aria-label="The inspected picture; Space or K plays or pauses, J and L seek a second, comma and full stop step a frame, Home and End go to the ends"
            style={{
              display: "block",
              width: "100%",
              aspectRatio:
                facts === null ? "16 / 9" : `${facts.width} / ${facts.height}`,
              background: "#222",
            }}
          />
          {labels.labels.map(
            (
              label: IAutoMovieViewerInspectorScene.ILabels["labels"][number],
            ): JSX.Element => (
              <span
                key={label.path}
                aria-label={label.path || "(root)"}
                style={{
                  position: "absolute",
                  left: label.left,
                  top: label.top,
                  width: label.width,
                  height: labels.lineHeight,
                  fontSize: labels.lineHeight * (2 / 3),
                  lineHeight: `${labels.lineHeight}px`,
                  fontFamily: "monospace",
                  background: "#000",
                  color: "#fff",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  pointerEvents: "none",
                }}
              >
                {label.text}
              </span>
            ),
          )}
          {picked.map(
            (entry: IInspectorPickEntry): JSX.Element => (
              <span
                key={`pick-${entry.label}`}
                aria-label={`Picked point ${entry.label}, ${entry.point}`}
                style={{
                  position: "absolute",
                  left: entry.left,
                  top: entry.top,
                  width: PICK_MARKER,
                  height: PICK_MARKER,
                  marginLeft: -PICK_MARKER / 2,
                  marginTop: -PICK_MARKER / 2,
                  boxSizing: "border-box",
                  border: "2px solid #fff",
                  borderRadius: "50%",
                  outline: "1px solid #000",
                  background: "#e0f",
                  color: "#fff",
                  fontFamily: "monospace",
                  fontSize: 10,
                  lineHeight: `${PICK_MARKER - 4}px`,
                  textAlign: "center",
                  pointerEvents: "none",
                }}
              >
                {entry.label}
              </span>
            ),
          )}
        </div>
        {labels.dropped > 0 && (
          <details>
            <summary>
              {labels.dropped} requested labels omitted from the picture
            </summary>
            <ul>
              {labels.droppedLabels.map(
                (label: IAutoMovieInspectionDroppedLabel): JSX.Element => (
                  <li key={label.path}>
                    {label.path || "(root)"}: {DROP_REASONS[label.reason]}
                  </li>
                ),
              )}
            </ul>
          </details>
        )}
        {witnesses && diagnosticMessage !== null && (
          <p role="status" style={{ margin: "4px 0" }}>
            {diagnosticMessage}
          </p>
        )}
        <InspectorTimePanel
          playhead={playhead}
          fps={facts?.fps ?? null}
          dispatch={dispatch}
        />
        {[unnamed, failure, state.error]
          .flatMap((message: string | null): string[] =>
            message === null ? [] : [message],
          )
          .map(
            (message: string): JSX.Element => (
              <p
                key={message}
                role="alert"
                style={{ color: "#c00", margin: "4px 0" }}
              >
                {message}
              </p>
            ),
          )}
      </div>
      <div
        style={
          narrow
            ? { width: "100%" }
            : { flex: "0 0 300px", overflowY: "auto", maxHeight: "100vh" }
        }
      >
        {names.length > 1 ? (
          <label style={{ display: "block", marginBottom: 8 }}>
            Subject{" "}
            <select
              value={request.subject ?? ""}
              onChange={(event: ChangeEvent<HTMLSelectElement>): void =>
                dispatch({
                  type: "subject",
                  name: event.target.value === "" ? null : event.target.value,
                })
              }
            >
              <option value="">(choose)</option>
              {names.map(
                (candidate: string): JSX.Element => (
                  <option key={candidate} value={candidate}>
                    {candidate}
                  </option>
                ),
              )}
            </select>
          </label>
        ) : null}
        <Section title="View" open>
          <InspectorViewPanel
            request={request}
            views={facts?.views ?? []}
            dispatch={dispatch}
          />
        </Section>
        <Section title="Shade" open>
          <InspectorShadePanel request={request} dispatch={dispatch} />
        </Section>
        <Section
          title="Marks"
          note={
            inspection.marks.length === 0
              ? "none on"
              : `${inspection.marks.length} on`
          }
        >
          <InspectorMarksPanel
            request={request}
            marks={facts?.marks ?? []}
            markKinds={facts?.markKinds ?? []}
            legend={legend}
            dispatch={dispatch}
          />
          {motionTrails === null || inspection.trail.length === 0 ? null : (
            <InspectorMotionTrailPanel {...motionTrails} />
          )}
        </Section>
        <Section
          title="Selection"
          note={
            inspection.parts.length +
              inspection.hide.length +
              inspection.label.length +
              inspection.color.length ===
            0
              ? `${facts?.paths.length ?? 0} paths`
              : `${inspection.parts.length} selected, ${inspection.hide.length} hidden, ${inspection.label.length} labelled`
          }
        >
          <InspectorSelectionPanel
            request={request}
            paths={facts?.paths ?? []}
            dispatch={dispatch}
          />
        </Section>
        {picked.length === 0 ? null : (
          <Section
            title="Picks"
            open
            note={`${picked.length} ${picked.length === 1 ? "point" : "points"}`}
          >
            <InspectorPickPanel entries={picked} />
          </Section>
        )}
        <Section
          title="Diagnostics"
          open={incidents.length !== 0}
          note={
            incidents.length === 0
              ? "none reported"
              : `${incidents.length} reported`
          }
        >
          <InspectorDiagnosticsPanel
            incidents={incidents}
            coveragePath={coveragePath}
            selectedCoverage={selectedCoverage}
            onCoveragePath={(value): void => {
              selectedPath.current = value.trim();
              setCoveragePath(value);
              showCoverage(selectedPath.current);
            }}
            paths={facts?.paths ?? []}
            witnesses={witnesses}
            onWitnesses={setWitnesses}
            playhead={playhead}
            dispatch={dispatch}
          />
        </Section>
        <Section
          title="Request"
          note={
            props.captureCommand ? "address and capture command" : "address"
          }
        >
          <InspectorRequestPanel
            request={request}
            dispatch={dispatch}
            captureCommand={props.captureCommand}
          />
        </Section>
      </div>
    </div>
  );
}

/**
 * Plain words for why a requested label is missing, so the omission reads
 * without hue or the picture.
 */
const DROP_REASONS: Readonly<
  Record<IAutoMovieInspectionDroppedLabel.Reason, string>
> = {
  overlap: "overlaps a kept label",
  offscreen: "outside the picture",
  "behind-camera": "behind the camera",
  "depth-clipped": "outside the camera's depth range",
};

/** No labels, the state before a paused picture places any. */
const UNLABELLED: IAutoMovieViewerInspectorScene.ILabels = {
  labels: [],
  lineHeight: 0,
  dropped: 0,
  droppedLabels: [],
};

/**
 * Side of a picked point's marker in CSS pixels: room for a two-digit order.
 */
const PICK_MARKER: number = 16;

/**
 * Below this width, in pixels, the sections move under the transport.
 */
const NARROW: number = 900;

/**
 * Most recent incidents the Diagnostics section keeps; the console keeps every
 * one.
 */
const INCIDENT_LIMIT: number = 50;

/**
 * One collapsible section of the column: a heading that says what is active,
 * over its panel.
 */
function Section(props: ISectionProps): JSX.Element {
  return (
    <details
      open={props.open === true}
      style={{ borderTop: "1px solid #ddd", padding: "6px 0" }}
    >
      <summary style={{ cursor: "pointer", fontWeight: 600 }}>
        {props.title}
        {props.note === undefined ? null : (
          <span style={{ fontWeight: "normal", color: "#666" }}>
            : {props.note}
          </span>
        )}
      </summary>
      <div style={{ paddingTop: 6 }}>{props.children}</div>
    </details>
  );
}

/**
 * Describe a sample's clock to the millisecond without inventing an output
 * frame; the logged object keeps the exact seconds.
 */
function describeTime(time: IAutoMovieInspectionDiagnostics.ITime): string {
  const seconds: string = `${Number(time.filmTime.toFixed(3))} s`;
  return time.outputFrame === undefined
    ? seconds
    : `${seconds} (frame ${time.outputFrame})`;
}

/**
 * Display the named parts and the checker-owned measurements of one finding.
 */
function describeFinding(
  observation: IAutoMovieInspectionDiagnostics.IObservation,
): string {
  const { finding, time } = observation;
  const paths: string = finding.paths.join(" / ");
  const measures: string[] = (finding.witness.measurements ?? []).map(
    (entry: IAutoMovieInspectionDiagnostics.IMeasurement): string =>
      `${entry.name} ${entry.value} ${entry.unit}`,
  );
  return [
    `${describeTime(time)} · ${finding.message}`,
    ...(paths === "" ? [] : [paths]),
    ...measures,
  ].join(" · ");
}

/**
 * Show the strongest current finding and any limits on what this sample could
 * check.
 */
function describeDiagnostics(
  packet: IAutoMovieInspectionDiagnostics,
): string | null {
  const strongest: IAutoMovieInspectionDiagnostics.IFinding | undefined =
    packet.findings.find(
      (finding: IAutoMovieInspectionDiagnostics.IFinding): boolean =>
        finding.confidence === "confirmed" && finding.category === "error",
    ) ?? packet.findings[0];
  const unavailable: string[] = [];
  for (const row of packet.coverage)
    if (
      !row.success &&
      (row.type === "deferred" || (row.type === "unsupported" && row.required))
    )
      if (!unavailable.includes(row.reason)) unavailable.push(row.reason);
  const messages: string[] = [];
  if (strongest !== undefined) {
    const status: string =
      strongest.confidence === "candidate" ? "Possible" : "Confirmed";
    messages.push(
      `${status} — ${describeFinding({ finding: strongest, time: strongest.witness.time ?? packet.time })}`,
    );
  }
  if (unavailable.length !== 0)
    messages.push(
      `At ${describeTime(packet.time)}. Inspection incomplete · ${unavailable.join(" · ")}`,
    );
  return messages.length === 0 ? null : messages.join(" · ");
}

interface ISectionProps {
  title: string;
  note?: string;
  open?: boolean;
  children: ReactNode;
}
