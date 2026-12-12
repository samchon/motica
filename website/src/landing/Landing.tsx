import Link from "next/link";
import type { ReactElement } from "react";

import { SITE_BASE } from "../SITE_BASE";
import { BakedClient } from "../baked/BakedClient";
import { BakedManifest } from "../baked/BakedManifest";
import type { IBakedManifest } from "../baked/IBakedManifest";
import { CopyCommand } from "../components/landing/CopyCommand";
import { EvidenceGraph } from "../components/landing/EvidenceGraph";
import { Reveal } from "../components/landing/Reveal";
import { ScriptStage } from "../components/landing/ScriptStage";
import { SCENES } from "@automovie/gallery";
import type { IScene } from "@automovie/gallery";
import { LANDING_FILM } from "./LANDING_FILM";
import { LANDING_RAIL } from "./LANDING_RAIL";
import { landingFilmSource } from "./landingFilmSource";

const SCENE: IScene | undefined = SCENES.find((scene) => scene.id === LANDING_FILM.scene);
if (SCENE === undefined) throw new Error(`Cannot find ${LANDING_FILM.scene} in the gallery`);
const [FIRST_EXCHANGE, SECOND_EXCHANGE] = landingFilmSource(SCENE, LANDING_FILM);

/**
 * The landing page. It follows one scene from the decisions it rests on to the
 * frames it computes: the screenplay beside its take, the chain of documents
 * and code, the evidence graph that makes each layer state how it keeps the
 * decisions above it, the takes that vary one choice, how any action is
 * composed, and how to start.
 *
 * @returns The page.
 */
export function Landing(): ReactElement {
  const manifest: IBakedManifest = BakedManifest.read();
  const scene: IScene = SCENE!;
  const rail: string[] = LANDING_RAIL.filter(
    (name: string): boolean => manifest.motions[name] !== undefined,
  );

  return (
    <main className="am-landing">
      {/* Hero */}
      <section className="am-hero" aria-labelledby="am-hero-title">
        <div className="am-hero-copy">
          <h1 id="am-hero-title">
            A 3D film production tool
            <br />
            <em>for coding agents.</em>
          </h1>
          <div className="am-hero-side">
            <p className="am-hero-lede">
              Tell your coding agent the story you want. It writes the
              screenplay with you, stages it in 3D and renders it, then keeps
              the render as the film or hands it to a video diffusion model.
            </p>
            <div className="am-hero-actions">
              <Link className="am-button am-button-primary" href="/docs/">
                Read the docs
              </Link>
              <Link className="am-button" href="/scenes/">
                Scene studies
              </Link>
            </div>
            <CopyCommand command="npx automovie create my-film" />
          </div>
        </div>
        <ScriptStage film={LANDING_FILM} />
      </section>

      {/* Why */}
      <section className="am-why" aria-labelledby="am-why-title">
        <Reveal className="am-why-inner">
          <h2 id="am-why-title" className="am-section-title">
            A prompt alone leaves the motion
            <br />to the video model.
          </h2>
          <div className="am-why-columns">
            <p>
              A prompt can describe a fight. It cannot put a fist on a jaw at
              4.2 seconds, keep both feet on the floor through the turn, or make
              the next take match this one.
            </p>
            <p>
              AutoMovie gives the model who is where, what they do, what they
              touch and when. It renders a hint video and the control channels
              the model takes (pose, depth, normal, outline and mask) from one
              performance, aligned frame for frame.
            </p>
          </div>
        </Reveal>
      </section>

      {/* Pipeline */}
      <section className="am-chain" aria-labelledby="am-chain-title">
        <header className="am-chain-head">
          <h2 id="am-chain-title" className="am-section-title">
            Each stage cites
            <br />
            the one above it.
          </h2>
          <p>
            A short runs brief to screenplay; a series runs settings, treatments
            and scripts first. Each layer cites the decisions it keeps from the
            layers above, and the code cites the screenplay beats it stages.{" "}
            <Link
              className="am-text-link"
              href="/docs/screenplay/writing/"
            >
              How the agent writes
            </Link>
          </p>
        </header>
        <ol className="am-chain-steps">
          <Reveal as="li" className="am-chain-step">
            <div className="am-chain-text">
              <span className="am-chain-number">1</span>
              <h3>Decide</h3>
              <p>
                The brief gives each character, place and recurring prop a
                record, and settles every rule the premise depends on: a
                fighter&apos;s stance, his temper, the ring. The screenplay must
                answer each one.
              </p>
            </div>
            <div className="am-chain-panel">
              <p className="am-panel-file">{LANDING_FILM.brief.file}</p>
              <pre className="am-doc">{LANDING_FILM.brief.text.join("\n")}</pre>
            </div>
          </Reveal>
          <Reveal as="li" className="am-chain-step">
            <div className="am-chain-text">
              <span className="am-chain-number">2</span>
              <h3>Write</h3>
              <p>
                One file per scene, one heading per beat, and each beat records
                who is in it, what they intend, what comes of it and where the
                camera stands.
              </p>
            </div>
            <div className="am-chain-panel">
              <p className="am-panel-file">{LANDING_FILM.file}</p>
              <pre className="am-doc am-doc-script">
                {LANDING_FILM.record.join("\n")}
              </pre>
            </div>
          </Reveal>
          <Reveal as="li" className="am-chain-step">
            <div className="am-chain-text">
              <span className="am-chain-number">3</span>
              <h3>Program</h3>
              <p>
                The agent composes each performance from typed actions and
                states, beside the code, how it plays each beat. An action the
                vocabulary lacks does not type-check; a placement the body
                cannot reach is refused with the reason and a fix.
              </p>
            </div>
            <div className="am-chain-panel">
              <p className="am-panel-file">{LANDING_FILM.modules[0]!.file}</p>
              <pre className="am-doc am-doc-code">
                {lines(FIRST_EXCHANGE!)}
              </pre>
            </div>
          </Reveal>
          <Reveal as="li" className="am-chain-step">
            <div className="am-chain-text">
              <span className="am-chain-number">4</span>
              <h3>Answer</h3>
              <p>
                Every beat answers in writing for each principle and decision it
                keeps. <code>pnpm run evidence</code> fails while one is left
                without its answer, so the agent cannot report a scene done
                while one is open.
              </p>
            </div>
            <div className="am-chain-panel">
              <p className="am-panel-file">{LANDING_FILM.answer.file}</p>
              <pre className="am-doc">{lines(LANDING_FILM.answer.text)}</pre>
            </div>
          </Reveal>
          <Reveal as="li" className="am-chain-step">
            <div className="am-chain-text">
              <span className="am-chain-number">5</span>
              <h3>Render</h3>
              <p>
                The engine computes each frame from the code and a seed. A
                defect is found on a still, fixed in the module that caused it
                and recomputed at the same second.
              </p>
            </div>
            <div className="am-chain-panel am-chain-panel-still">
              {manifest.scenes[LANDING_FILM.scene] === undefined ? (
                <div className="am-figure-canvas" aria-hidden="true" />
              ) : (
                <img
                  src={BakedClient.address("scene", LANDING_FILM.scene, "svg")}
                  alt="A still of the kickboxing take: the key pose solid, the poses around it faint, and the hands' paths."
                  width={480}
                  height={360}
                  loading="lazy"
                />
              )}
              <ul className="am-channels" aria-label="What a hint delivers">
                {[
                  "hint video",
                  "pose",
                  "depth",
                  "normal",
                  "outline",
                  "mask",
                ].map(
                  (c: string): ReactElement => (
                    <li key={c}>{c}</li>
                  ),
                )}
              </ul>
            </div>
          </Reveal>
        </ol>
      </section>

      {/* Evidence graph */}
      <section className="am-room" aria-labelledby="am-room-title">
        <div className="am-room-inner">
          <header className="am-room-head">
            <h2 id="am-room-title" className="am-section-title">
              Every decision, answered in writing.
            </h2>
            <p>
              The beat or the code that keeps a principle or a decision must say
              how, or why it does not apply. Point at a node to see what it
              answers to. Then delete one
              statement.
            </p>
          </header>
          <EvidenceGraph film={LANDING_FILM} />
          <ul className="am-room-facts">
            <li>
              <h3>Separate reviewers</h3>
              <p>
                The author, the answerer and the reviewer work in separate
                contexts, and the reviewer reads the screenplay without its
                answers.
              </p>
            </li>
            <li>
              <h3>Reviews expire</h3>
              <p>
                A review is tied to the text it read; edit a beat and its review
                is stale until it is read again.
              </p>
            </li>
            <li>
              <h3>Acceptance</h3>
              <p>
                The acceptance record names who examined the frames and who
                watched the film at normal speed.
              </p>
            </li>
          </ul>
          <Link
            className="am-button am-button-light"
            href="/docs/screenplay/evidence/"
          >
            How Evidence works
          </Link>
        </div>
      </section>

      {/* Library */}
      <section className="am-library" aria-labelledby="am-library-title">
        <header className="am-library-head">
          <h2 id="am-library-title" className="am-section-title">
            Every action is a typed call.
          </h2>
          <p>
            The engine solves the primitives: a hand reaching its target, a foot
            planted, a grip closed, the balance kept, an instant timed to
            another body. Actions are typed calls over them that chain, overlay
            and sync into a performance. What the library lacks, a production
            adds as an action of its own.
          </p>
        </header>
        <ul className="am-rail" aria-label="Some motions">
          {rail.map(
            (name: string): ReactElement => (
              <li key={name}>
                <a href={`${SITE_BASE}/motions/${name}/`}>
                  <img
                    src={BakedClient.address("motion", name, "svg")}
                    alt=""
                    width={240}
                    height={180}
                    loading="lazy"
                  />
                  <span>{name}</span>
                </a>
              </li>
            ),
          )}
        </ul>
        <nav className="am-library-links" aria-label="Library">
          <Link href="/scenes/">
            <strong>Scene studies</strong>
            <span>Whole performances, each with its takes and its code.</span>
          </Link>
          <Link href="/motions/">
            <strong>Motions</strong>
            <span>Every action and its named variants, by family.</span>
          </Link>
          <Link href="/archetypes/">
            <strong>Archetypes</strong>
            <span>Coarse seeded objects and the contacts an action reads.</span>
          </Link>
          <Link href="/gallery/">
            <strong>Gallery</strong>
            <span>
              Short 3D takes that combine motions, performers and objects.
            </span>
          </Link>
        </nav>
      </section>

      {/* Coarse models, detailed motion */}
      <section className="am-motion" aria-labelledby="am-motion-title">
        <div className="am-motion-copy">
          <h2 id="am-motion-title" className="am-section-title">
            Simple figures,
            <br />
            exact motion.
          </h2>
          <p>
            People are block figures and sets are coarse models until the
            motion is accepted. A video model or detailed 3D supplies the
            surfaces later. A fist meets the struck region, each foot lands on
            the floor at its step, both hands close on a grip, all scaled to
            the body that performs it.
          </p>
          <p>
            One composition plays the same way every time. A seed changes the
            detail of a performance, such as where each step falls, but not
            what happens. A different body or skill performs the same code.
          </p>
          <Link className="am-text-link" href="/docs/film/staging/">
            Staging in 3D
          </Link>
        </div>
        <figure className="am-chain-panel am-motion-code">
          <p className="am-panel-file">{LANDING_FILM.modules[1]!.file}</p>
          <pre className="am-doc am-doc-code">
            {lines(SECOND_EXCHANGE!, LANDING_FILM.marked)}
          </pre>
          <figcaption className="am-panel-note">
            The code of the round at the top of this page from Kai&apos;s answer
            on: his counters land on Ren&apos;s guard, and a feint, a liver hook
            and a head kick put him down. Every instant is computed from these
            lines.{" "}
            <Link className="am-text-link" href={`/scenes/${scene.id}/`}>
              The whole scene
            </Link>
          </figcaption>
        </figure>
      </section>

      {/* Start */}
      <section className="am-start" aria-labelledby="am-start-title">
        <h2 id="am-start-title" className="am-section-title">
          Start a production.
        </h2>
        <ol className="am-start-steps">
          <li>
            <p>Create it and install.</p>
            <CopyCommand command="npx automovie create my-film" />
            <CopyCommand command="cd my-film && pnpm install" />
          </li>
          <li>
            <p>
              Open it in a coding agent that reads AGENTS.md and say what to
              make.
            </p>
            <blockquote className="am-prompt">
              Write a three-minute short about two sparring partners whose
              friendly round stops being friendly. Deliver the motion hint.
            </blockquote>
          </li>
          <li>
            <p>
              The agent asks which decisions you keep, records them in
              PROJECT.md, writes the screenplay, stages the scenes and hands
              you the film with what it verified.
            </p>
            <div className="am-hero-actions">
              <Link className="am-button am-button-primary" href="/docs/setup/">
                Setup
              </Link>
              <Link className="am-button" href="/docs/first-film/">
                Your first film
              </Link>
            </div>
          </li>
        </ol>
      </section>
    </main>
  );
}

/**
 * Lines of code, each `@evidence` tag and its reason marked so the citations
 * stand out, and each line holding one of the given fragments marked as the
 * line a passage points at.
 */
function lines(
  text: readonly string[],
  marked: readonly string[] = [],
): ReactElement[] {
  return text.map(
    (line: string, index: number): ReactElement => (
      <span
        key={index}
        className={
          line.includes("@evidence") ||
          line.startsWith(" *   ") ||
          line.startsWith("## @")
            ? "am-line-evidence"
            : marked.some((m: string): boolean => line.includes(m))
              ? "am-line-mark"
              : undefined
        }
      >
        {line}
        {"\n"}
      </span>
    ),
  );
}
