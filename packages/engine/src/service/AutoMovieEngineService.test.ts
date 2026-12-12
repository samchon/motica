import assert from "node:assert/strict";
import { nclose, vclose } from "@automovie/config";
import { AutoMovieServiceDiscipline, AutoMovieServiceFlow, AutoMovieServiceMedium, AutoMovieServiceUnit, IAutoMovieBuiltEnvironment, type IAutoMovieBuiltSpace, IAutoMovieConstraintViolation, type IAutoMovieFluidDomain, type IAutoMovieLowerWetZoneDrainage, IAutoMovieMesh, IAutoMovieMeshGeometry, IAutoMovieModel, IAutoMoviePropBox, IAutoMovieServiceNetwork, IAutoMovieServiceNode, IAutoMovieServicePenetration, IAutoMovieServicePort, IAutoMovieServiceSegment, IAutoMovieServiceSystem, IAutoMovieStageSetPiece, IAutoMovieConstraintValidation, IAutoMovieVector3, type IAutoMovieViolationAppendSink, IAutoMovieWetZone } from "@automovie/interface";
import { describe, test } from "vitest";
import { AutoMovieEngineArchitecture } from "../architecture/AutoMovieEngineArchitecture";
import { AutoMovieEngineFluid } from "../fluid/AutoMovieEngineFluid";
import { hasViolation } from "../internal/test/archetypes/hasViolation";
import { hasWarning } from "../internal/test/archetypes/hasWarning";
import { namedFacts } from "../internal/test/archetypes/namedFacts";
import { validationHasNoWarnings } from "../internal/test/archetypes/validationHasNoWarnings";
import { validationHasWarning } from "../internal/test/archetypes/validationHasWarning";
import { validationHasWarningCount } from "../internal/test/archetypes/validationHasWarningCount";
import { violationCount } from "../internal/test/archetypes/violationCount";
import { node } from "../internal/test/engine/serviceFixturesInternal/node";
import { port } from "../internal/test/engine/serviceFixturesInternal/port";
import { segment } from "../internal/test/engine/serviceFixturesInternal/segment";
import { serviceEnvironment } from "../internal/test/engine/serviceFixturesInternal/serviceEnvironment";
import { serviceNetwork } from "../internal/test/engine/serviceFixturesInternal/serviceNetwork";
import { sleeve } from "../internal/test/engine/serviceFixturesInternal/sleeve";
import { system } from "../internal/test/engine/serviceFixturesInternal/system";
import { wetZone } from "../internal/test/engine/serviceFixturesInternal/wetZone";
import { withNode } from "../internal/test/engine/serviceFixturesInternal/withNode";
import { withPort } from "../internal/test/engine/serviceFixturesInternal/withPort";
import { withSegment } from "../internal/test/engine/serviceFixturesInternal/withSegment";
import { withSleeve } from "../internal/test/engine/serviceFixturesInternal/withSleeve";
import { withSystem } from "../internal/test/engine/serviceFixturesInternal/withSystem";
import { withZone } from "../internal/test/engine/serviceFixturesInternal/withZone";
import { AutoMovieEngineService } from "./AutoMovieEngineService";

function reached(
  props: Parameters<typeof AutoMovieEngineService.serviceSystemReach>[0],
): string[] {
  const result = AutoMovieEngineService.serviceSystemReach(props);
  assert.ok(result.success);
  return result.value;
}

function readSchematic(
  props: Parameters<typeof AutoMovieEngineService.serviceNetworkSchematic>[0],
): NonNullable<ReturnType<typeof AutoMovieEngineService.serviceNetworkSchematic>["value"]> {
  const result = AutoMovieEngineService.serviceNetworkSchematic(props);
  assert.ok(result.success);
  return result.value;
}

describe("AutoMovieEngineService circulation loops", (): void => {
  const environment: IAutoMovieBuiltEnvironment = serviceEnvironment();

  /**
   * A recirculating hot water loop, wholly inside the plant room.
   *
   * Three fittings and three runs close on themselves: the heater emits, a riser
   * tee passes the medium on through a ring fitting, a tap draws from it, and the
   * return leg comes back into the heater. It stays in one logical space so that
   * nothing here answers for a wall crossing — the point under test is the cycle,
   * not the sleeve, and a fixture that needed both would not tell which one
   * failed.
   */
  function circulation(
    overrides: Partial<IAutoMovieServiceNetwork> = {},
  ): IAutoMovieServiceNetwork {
    return {
      version: 1,
      id: "plant-circulation",
      units: "meter",
      environment: "bathhouse",
      systems: [
        system({
          id: "loop",
          discipline: "plumbing",
          medium: "hot-water",
          unit: "cubic-meter-per-second",
          flow: "undirected",
          root: "heater",
          capacity: 0.01,
        }),
      ],
      nodes: [
        node({
          id: "heater",
          kind: "equipment",
          space: "plant",
          position: { x: 7.5, y: 1, z: 1 },
          ports: [
            port({
              id: "heater-flow",
              system: "loop",
              medium: "hot-water",
              direction: "out",
              section: 0.002,
              position: { x: 7.5, y: 1, z: 1 },
            }),
            port({
              id: "heater-return",
              system: "loop",
              medium: "hot-water",
              direction: "in",
              demand: 0.0005,
              section: 0.002,
              position: { x: 7.5, y: 1, z: 1 },
            }),
          ],
        }),
        node({
          id: "riser-tee",
          kind: "junction",
          space: "plant",
          position: { x: 7.5, y: 2.5, z: 1 },
          ports: [
            port({
              id: "riser-in",
              system: "loop",
              medium: "hot-water",
              direction: "in",
              section: 0.002,
              position: { x: 7.5, y: 2.5, z: 1 },
            }),
            port({
              id: "riser-ring",
              system: "loop",
              medium: "hot-water",
              direction: "bidirectional",
              section: 0.002,
              position: { x: 7.5, y: 2.5, z: 1 },
            }),
          ],
        }),
        node({
          id: "loop-tap",
          kind: "fixture",
          space: "plant",
          position: { x: 9, y: 2.5, z: 1 },
          state: { name: "throttled", opening: 0.5 },
          ports: [
            port({
              id: "tap-draw",
              system: "loop",
              medium: "hot-water",
              direction: "in",
              demand: 0.0002,
              section: 0.002,
              position: { x: 9, y: 2.5, z: 1 },
            }),
            port({
              id: "tap-return",
              system: "loop",
              medium: "hot-water",
              direction: "out",
              section: 0.002,
              position: { x: 9, y: 2.5, z: 1 },
            }),
          ],
        }),
      ],
      segments: [
        segment({
          id: "flow-riser",
          system: "loop",
          from: "heater-flow",
          to: "riser-in",
          route: [
            { x: 7.5, y: 1, z: 1 },
            { x: 7.5, y: 2.5, z: 1 },
          ],
          radius: 0.02,
          section: 0.002,
        }),
        segment({
          id: "flow-branch",
          system: "loop",
          from: "riser-ring",
          to: "tap-draw",
          route: [
            { x: 7.5, y: 2.5, z: 1 },
            { x: 9, y: 2.5, z: 1 },
          ],
          radius: 0.02,
          section: 0.002,
        }),
        segment({
          id: "return-leg",
          system: "loop",
          from: "tap-return",
          to: "heater-return",
          route: [
            { x: 9, y: 2.5, z: 1 },
            { x: 9, y: 1, z: 1 },
            { x: 7.5, y: 1, z: 1 },
          ],
          radius: 0.02,
          section: 0.002,
        }),
      ],
      penetrations: [],
      zones: [],
      ...overrides,
    };
  }

  /** The same loop declared to be traversed in one named direction. */
  function flowing(flow: AutoMovieServiceFlow): IAutoMovieServiceNetwork {
    return circulation({
      systems: circulation().systems.map(
        (entry: IAutoMovieServiceSystem): IAutoMovieServiceSystem => ({
          ...entry,
          flow,
        }),
      ),
    });
  }

  /**
   * A circulation network closes on itself, and every rule that walks the graph
   * has to survive that.
   *
   * This suite's supply, drainage, vent, power, air and fire examples are trees:
   * one root, one path to each fitting, and a walk that ends because it runs out
   * of edges. A recirculating leg is the case that is not — the medium leaves the
   * plant, is drawn from on the way round, and comes back into the machine it
   * left. That is a cycle in the node graph, so reachability has to terminate on
   * its own rather than on the shape of the data, the ring fitting has to be a
   * port a run may both leave and arrive at, and the load has to be counted once
   * however many times the walk passes the tap.
   *
   * The loop is deliberately its own network rather than another branch of the
   * bathhouse: a cycle mixed into a tree would be validated alongside other runs
   * that could each explain a failure, and this file would stop naming the thing
   * it is about.
   *
   * Scenarios:
   *
   * 1. The closed loop validates clean on both the graph and its (empty) wet zones,
   *    carrying no warnings.
   * 2. The walk terminates and reaches all three fittings whichever direction the
   *    system declares — a ring reads the same forwards, backwards and either
   *    way, which is what makes it a circulation rather than a dead leg.
   * 3. The ring fitting is a port a run leaves, which no other case in this suite
   *    exercises; turning it into a consumer refuses that run and nothing else.
   * 4. A bidirectional consumer is accepted at the far end too, and is counted at
   *    neither end of the load, so the ring's declared total drops by the tap's
   *    own draw.
   * 5. The load is the 0.0007 m³/s its two inlets declare, and a capacity below it
   *    is refused with the measured overshoot.
   * 6. The schematic reports the ring as three nodes, three edges and 6 m of pipe,
   *    with nothing unreached.
   * 7. Breaking the return leg leaves exactly the two stubs it orphans; the walk
   *    still reaches every fitting, which is precisely why a stub and an orphan
   *    are separate findings.
   * 8. The tree the rest of the suite is built on has no cycle at all, so the ring
   *    is a case this fixture could not have been standing in for.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Runs the actual service validators, directional reach, declared load and schematic on a three-node circulation ring, observing termination, port-direction refusal, capacity overshoot and the two dangling ports after return removal.
   * @evidence contracts/development/testing.md#independent-expectations Authored 1.5+1.5+3-metre routes total 6 metres; inlet demands 0.0005+0.0002 total 0.0007 cubic metres per second and exceed 0.0004 by 0.0003. Literal node/edge/path lists define graph expectations independently of returned reports.
   * @evidence contracts/development/common.md#meaningful-documentation Checks a three-node ring's directional reach, run length and admitted load. Exercises bidirectional and inlet-only fittings, capacity under different demands, and dangling ports after removal of the return.
   */
  test("A circulation network closes on itself, and every rule that walks the graph has to survive that", (): void => {
    const loop: IAutoMovieServiceNetwork = circulation();

    assert.deepEqual(namedFacts([
        [
          "graph",
          (): boolean =>
            validationHasNoWarnings(
              "circulation graph",
              AutoMovieEngineService.validateServiceNetwork({
                network: loop,
                environment,
              }),
            ),
        ],
        [
          "zones",
          (): boolean =>
            validationHasNoWarnings(
              "circulation zones",
              AutoMovieEngineService.validateWetZones({
                network: loop,
                environment,
              }),
            ),
        ],
      ]), { graph: true, zones: true }, "a loop that returns to the machine it left validates clean");

    assert.deepEqual(namedFacts([
        [
          "undirected",
          (): boolean =>
            reached({
              network: loop,
              system: "loop",
            }).join() === "heater,riser-tee,loop-tap",
        ],
        [
          "fromRoot",
          (): boolean =>
            reached({
              network: flowing("from-root"),
              system: "loop",
            }).join() === "heater,riser-tee,loop-tap",
        ],
        [
          "toRoot",
          (): boolean =>
            reached({
              network: flowing("to-root"),
              system: "loop",
            }).join() === "heater,riser-tee,loop-tap",
        ],
        [
          "everyDirectionValidates",
          (): boolean =>
            (["from-root", "to-root", "undirected"] as const).every(
              (flow: AutoMovieServiceFlow): boolean =>
                AutoMovieEngineService.validateServiceNetwork({
                  network: flowing(flow),
                  environment,
                }).success,
            ),
        ],
      ]), {
        undirected: true,
        fromRoot: true,
        toRoot: true,
        everyDirectionValidates: true,
      }, "the walk closes rather than running, whichever way the ring is read");

    const consumingRing: IAutoMovieConstraintValidation =
      AutoMovieEngineService.validateServiceNetwork({
        network: withPort(
          loop,
          "riser-ring",
          (entry: IAutoMovieServicePort): IAutoMovieServicePort => ({
            ...entry,
            direction: "in",
          }),
        ),
        environment,
      });
    const ringConsumer: IAutoMovieServiceNetwork = withPort(
      loop,
      "tap-draw",
      (entry: IAutoMovieServicePort): IAutoMovieServicePort => ({
        ...entry,
        direction: "bidirectional",
      }),
    );
    assert.deepEqual(namedFacts([
        [
          "leavingRefused",
          (): boolean =>
            hasViolation(consumingRing, "type", "$input.segments[1].from") &&
            violationCount(consumingRing) === 1,
        ],
        [
          "enteringAccepted",
          (): boolean =>
            AutoMovieEngineService.validateServiceNetwork({
              network: ringConsumer,
              environment,
            }).success,
        ],
        [
          "countedAtNeitherEnd",
          (): boolean =>
            nclose(
              AutoMovieEngineService.serviceSystemLoad({
                network: ringConsumer,
                system: ringConsumer.systems[0]!,
              }),
              0.0005,
              1e-15,
            ),
        ],
      ]), {
        leavingRefused: true,
        enteringAccepted: true,
        countedAtNeitherEnd: true,
      }, "a ring fitting is a port a run may leave and a port a run may enter");

    const starved: IAutoMovieConstraintValidation =
      AutoMovieEngineService.validateServiceNetwork({
        network: circulation({
          systems: circulation().systems.map(
            (entry: IAutoMovieServiceSystem): IAutoMovieServiceSystem => ({
              ...entry,
              capacity: 0.0004,
            }),
          ),
        }),
        environment,
      });
    assert.deepEqual(namedFacts([
        [
          "load",
          (): boolean =>
            nclose(
              AutoMovieEngineService.serviceSystemLoad({
                network: loop,
                system: loop.systems[0]!,
              }),
              0.0007,
              1e-15,
            ),
        ],
        [
          "refused",
          (): boolean =>
            hasViolation(starved, "range", "$input.systems[0].capacity"),
        ],
        [
          "overshoot",
          (): boolean =>
            starved.success === false &&
            starved.errors.some(
              (item: IAutoMovieConstraintViolation): boolean =>
                nclose(item.overshoot ?? -1, 0.0003, 1e-15),
            ),
        ],
        ["alone", (): boolean => violationCount(starved) === 1],
      ]), { load: true, refused: true, overshoot: true, alone: true }, "the ring is loaded once by each inlet, however often the walk passes it");

    const schematic = readSchematic({
      network: loop,
      system: "loop",
    });
    assert.deepEqual(namedFacts([
        [
          "nodes",
          (): boolean =>
            schematic.nodes
              .map((entry: (typeof schematic.nodes)[number]): string => entry.id)
              .join() === "heater,riser-tee,loop-tap",
        ],
        [
          "edges",
          (): boolean =>
            schematic.edges
              .map((edge: (typeof schematic.edges)[number]): string => edge.id)
              .join() === "flow-riser,flow-branch,return-leg",
        ],
        [
          "closes",
          (): boolean =>
            schematic.edges[2]!.from === "loop-tap" &&
            schematic.edges[2]!.to === "heater",
        ],
        ["totalLength", (): boolean => nclose(schematic.totalLength, 6, 1e-12)],
        [
          "totalDemand",
          (): boolean => nclose(schematic.totalDemand, 0.0007, 1e-15),
        ],
        ["unreachable", (): boolean => schematic.unreachable.length === 0],
      ]), {
        nodes: true,
        edges: true,
        closes: true,
        totalLength: true,
        totalDemand: true,
        unreachable: true,
      }, "the ring draws as a ring, with its own hand-computed totals");

    const opened: IAutoMovieServiceNetwork = circulation({
      segments: circulation().segments.filter(
        (entry: IAutoMovieServiceSegment): boolean => entry.id !== "return-leg",
      ),
    });
    const broken: IAutoMovieConstraintValidation =
      AutoMovieEngineService.validateServiceNetwork({
        network: opened,
        environment,
      });
    assert.deepEqual(namedFacts([
        [
          "heaterStub",
          (): boolean => hasViolation(broken, "type", "$input.nodes[0].ports[1]"),
        ],
        [
          "tapStub",
          (): boolean => hasViolation(broken, "type", "$input.nodes[2].ports[1]"),
        ],
        ["exactly", (): boolean => violationCount(broken) === 2],
        [
          "stillReached",
          (): boolean =>
            reached({
              network: opened,
              system: "loop",
            }).join() === "heater,riser-tee,loop-tap",
        ],
      ]), { heaterStub: true, tapStub: true, exactly: true, stillReached: true }, "breaking the return leaves stubs, not orphans, because the walk still arrives");

    function spanning(network: IAutoMovieServiceNetwork, id: string): boolean {
      return (
        network.segments.filter(
          (run: IAutoMovieServiceSegment): boolean => run.system === id,
        ).length ===
        reached({ network, system: id })
          .length -
          1
      );
    }
    assert.deepEqual(namedFacts([
        [
          "bathhouseIsATree",
          (): boolean =>
            serviceNetwork().systems.every(
              (entry: IAutoMovieServiceSystem): boolean =>
                spanning(serviceNetwork(), entry.id),
            ),
        ],
        ["ringIsNot", (): boolean => !spanning(loop, "loop")],
      ]), { bathhouseIsATree: true, ringIsNot: true }, "the tree this suite is otherwise built on could not have stood in for a ring");
  });
});

describe("AutoMovieEngineService network defects", (): void => {
  const environment: IAutoMovieBuiltEnvironment = serviceEnvironment();

  function refuse(
    network: IAutoMovieServiceNetwork = serviceNetwork(),
  ): IAutoMovieConstraintValidation {
    return AutoMovieEngineService.validateServiceNetwork({
      network,
      environment,
    });
  }

  /**
   * Selected header, identity, load and spatial defects report their owning field
   * rather than an unrelated network property.
   *
   * Cases alter the shared bathhouse design, sometimes changing several fields
   * together. Selected exact counts distinguish secondary accusations from the
   * intended findings; the topology test owns clean-network admission.
   *
   * Dangling and unreachable are deliberately different findings. A port nothing
   * joins is a stub the author forgot to run; a node the root cannot get to is a
   * branch that was run and then orphaned. Reporting either as the other would
   * point at the wrong end of the mistake.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Runs actual network validation and directional load measurement over selected header, identity, medium/unit, stub, capacity, root, spatial, operating-state and numeric defects; kind/path, selected exact counts and overshoots expose missing or unrelated findings.
   * @evidence contracts/development/testing.md#independent-expectations Authored graph references and schema tables supply diagnostic paths; inlet .0002, waste outlet .001 and capacities .01/.0005 yield independent load/overshoot expectations through nclose. Presence-only assertions permit additional findings where no count is asserted.
   *
   * Scenarios:
   *
   * 1. The record's own header is checked: the environment it claims to serve.
   * 2. Identity is enforced separately for systems, nodes, ports, runs and sleeves,
   *    with ports unique across the whole network rather than per node.
   * 3. A zero system capacity is refused at its system.
   * 4. A discipline refuses a medium it does not carry, and a medium refuses a unit
   *    it is not measured in — at the system, and again at every port repeating
   *    it.
   * 5. The two disciplines the bathhouse itself does not carry answer to the same
   *    table: a data circuit is legal as a bit rate and refused as a control
   *    signal, and a control circuit is the mirror of it.
   * 6. A port carrying the wrong medium or the wrong unit is caught on its own, with
   *    the system left alone.
   * 7. A port no run joins is refused as a stub, and nothing else is.
   * 8. Declared demand beyond declared capacity is refused with the measured
   *    overshoot.
   * 9. A system is loaded at the end facing away from its root, so a drainage stack
   *    is measured by what discharges into it rather than by the zero a
   *    supply-shaped reading would hand it.
   * 10. A port standing outside the logical space its own node stands in is refused,
   *     without accusing the node that did stand in it.
   * 11. Deleting one branch produces exactly the three findings it causes: two stubs
   *     and one orphan.
   * 12. A root is refused when it does not resolve, when it carries no port on its
   *     own system, when a supply is rooted where the medium only arrives, and
   *     when a drain is rooted where it only leaves.
   * 13. A node is refused when its space does not resolve, when its element does not,
   *     and when it stands outside the space it claims.
   * 14. Operating state and access volumes are range-checked: a blank state name, an
   *     opening past 1 and a collapsed envelope.
   * 15. Negative or zero numbers are refused wherever a demand or a section is
   *     required.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Exercises malformed service headers, IDs, units, roots, capacities, placement and operating states. Checks path-specific findings and supply or drainage load after changing eligible demand or dropping a branch.
   */
  test("selected header, identity, load and spatial defects report their owning field rather than an unrelated network property", (): void => {
    const clean: IAutoMovieServiceNetwork = serviceNetwork();

    const header: IAutoMovieConstraintValidation = refuse({
      ...clean,
      environment: "somewhere-else",
    });
    assert.deepEqual(namedFacts([
        ["environment", () => hasViolation(header, "type", "$input.environment")],
      ]), { environment: true }, "the record's own header is checked before anything it cites");

    const identity: IAutoMovieConstraintValidation = refuse({
      ...clean,
      systems: [...clean.systems, system({ id: "cold" })],
      nodes: [
        ...clean.nodes.map(
          (entry: IAutoMovieServiceNode): IAutoMovieServiceNode =>
            entry.id === "floor-gully"
              ? {
                  ...entry,
                  ports: [
                    ...entry.ports,
                    port({
                      id: "basin-cold",
                      system: "cold",
                      position: { x: 2.5, y: 0.1, z: 3 },
                    }),
                  ],
                }
              : entry,
        ),
        node({ id: "basin", position: { x: 1, y: 1, z: 1 } }),
      ],
      segments: [...clean.segments, segment({ id: "cold-run" })],
      penetrations: [...clean.penetrations, sleeve({ id: "cold-bath-hall" })],
    });
    assert.deepEqual(namedFacts([
        ["system", () => hasViolation(identity, "type", "$input.systems[7].id")],
        ["node", () => hasViolation(identity, "type", "$input.nodes[14].id")],

        [
          "port",
          () => hasViolation(identity, "type", "$input.nodes[11].ports[1].id"),
        ],
        [
          "segment",
          () => hasViolation(identity, "type", "$input.segments[10].id"),
        ],
        [
          "penetration",
          () => hasViolation(identity, "type", "$input.penetrations[13].id"),
        ],
      ]), {
        system: true,
        node: true,
        port: true,
        segment: true,
        penetration: true,
      }, "identity is enforced per record kind, and per network for ports");

    const vocabulary: IAutoMovieConstraintValidation = refuse(
      withSystem(
        clean,
        "cold",
        (entry: IAutoMovieServiceSystem): IAutoMovieServiceSystem => ({
          ...entry,
          capacity: 0,
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "capacity",
          () => hasViolation(vocabulary, "range", "$input.systems[0].capacity"),
        ],
      ]), {
        capacity: true,
      }, "a zero capacity is refused at its system");

    const mismatch: IAutoMovieConstraintValidation = refuse(
      withSystem(
        clean,
        "cold",
        (entry: IAutoMovieServiceSystem): IAutoMovieServiceSystem => ({
          ...entry,
          medium: "supply-air",
          unit: "watt",
        }),
      ),
    );
    const wrongUnit: IAutoMovieConstraintValidation = refuse(
      withSystem(
        clean,
        "lighting",
        (entry: IAutoMovieServiceSystem): IAutoMovieServiceSystem => ({
          ...entry,
          unit: "bit-per-second",
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "disciplineMedium",
          () => hasViolation(mismatch, "type", "$input.systems[0].medium"),
        ],
        [
          "portMedium",
          () => hasViolation(mismatch, "type", "$input.nodes[9].ports[0].medium"),
        ],
        [
          "mediumUnit",
          () => hasViolation(wrongUnit, "type", "$input.systems[4].unit"),
        ],
        [
          "portUnit",
          () => hasViolation(wrongUnit, "type", "$input.nodes[13].ports[0].unit"),
        ],
      ]), {
        disciplineMedium: true,
        portMedium: true,
        mediumUnit: true,
        portUnit: true,
      }, "a discipline refuses a medium, a medium refuses a unit, and ports repeat both");

    function circuit(
      discipline: AutoMovieServiceDiscipline,
      medium: AutoMovieServiceMedium,
      unit: AutoMovieServiceUnit,
    ): IAutoMovieConstraintValidation {
      return refuse(
        withPort(
          withPort(
            withSystem(
              clean,
              "lighting",
              (entry: IAutoMovieServiceSystem): IAutoMovieServiceSystem => ({
                ...entry,
                discipline,
                medium,
                unit,
              }),
            ),
            "panel-out",
            (entry: IAutoMovieServicePort): IAutoMovieServicePort => ({
              ...entry,
              medium,
              unit,
            }),
          ),
          "bath-light-in",
          (entry: IAutoMovieServicePort): IAutoMovieServicePort => ({
            ...entry,
            medium,
            unit,
          }),
        ),
      );
    }
    assert.deepEqual(namedFacts([
        [
          "dataCarriesABitRate",
          () => circuit("data", "data-signal", "bit-per-second").success === true,
        ],
        [
          "controlCarriesADimensionlessSignal",
          () =>
            circuit("control", "control-signal", "dimensionless").success ===
            true,
        ],
        [
          "dataRefusesAControlSignal",
          () => {
            const wrong: IAutoMovieConstraintValidation = circuit(
              "data",
              "control-signal",
              "dimensionless",
            );
            return (
              hasViolation(wrong, "type", "$input.systems[4].medium") &&
              violationCount(wrong) === 1
            );
          },
        ],
        [
          "controlRefusesABitRate",
          () => {
            const wrong: IAutoMovieConstraintValidation = circuit(
              "control",
              "control-signal",
              "bit-per-second",
            );
            return (
              hasViolation(wrong, "type", "$input.systems[4].unit") &&
              violationCount(wrong) === 1
            );
          },
        ],
      ]), {
        dataCarriesABitRate: true,
        controlCarriesADimensionlessSignal: true,
        dataRefusesAControlSignal: true,
        controlRefusesABitRate: true,
      }, "the two disciplines this building never carries answer to the same table");

    const portMedium: IAutoMovieConstraintValidation = refuse(
      withPort(
        clean,
        "basin-cold",
        (entry: IAutoMovieServicePort): IAutoMovieServicePort => ({
          ...entry,
          medium: "hot-water",
        }),
      ),
    );
    const portUnit: IAutoMovieConstraintValidation = refuse(
      withPort(
        clean,
        "basin-cold",
        (entry: IAutoMovieServicePort): IAutoMovieServicePort => ({
          ...entry,
          unit: "watt",
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "medium",
          () =>
            hasViolation(portMedium, "type", "$input.nodes[9].ports[0].medium") &&
            portMedium.success === false &&
            portMedium.errors.length === 1,
        ],
        [
          "unit",
          () =>
            hasViolation(portUnit, "type", "$input.nodes[9].ports[0].unit") &&
            portUnit.success === false &&
            portUnit.errors.length === 1,
        ],
      ]), { medium: true, unit: true }, "one port disagreeing with its system is caught without accusing the system");

    const stub: IAutoMovieConstraintValidation = refuse(
      withNode(
        clean,
        "bath-valve",
        (entry: IAutoMovieServiceNode): IAutoMovieServiceNode => ({
          ...entry,
          ports: [
            ...entry.ports,
            port({
              id: "bath-valve-drain",
              system: "cold",
              direction: "out",
              position: { x: 3.5, y: 2.5, z: 1 },
            }),
          ],
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        ["stub", () => hasViolation(stub, "type", "$input.nodes[8].ports[2]")],
        ["alone", () => stub.success === false && stub.errors.length === 1],
      ]), { stub: true, alone: true }, "a port no run joins is a stub, and the only finding");

    const overloadedNetwork: IAutoMovieServiceNetwork = withPort(
      clean,
      "basin-cold",
      (entry: IAutoMovieServicePort): IAutoMovieServicePort => ({
        ...entry,
        demand: 0.02,
      }),
    );
    const overloaded: IAutoMovieConstraintValidation = refuse(overloadedNetwork);
    assert.deepEqual(namedFacts([
        [
          "reported",
          () => hasViolation(overloaded, "range", "$input.systems[0].capacity"),
        ],
        [
          "overshoot",
          () =>
            overloaded.success === false &&
            overloaded.errors.some(
              (item: IAutoMovieConstraintViolation): boolean =>
                nclose(item.overshoot ?? -1, 0.01, 1e-12),
            ),
        ],
        [
          "alone",
          () =>
            overloaded.success === false && overloaded.errors.length === 1,
        ],
      ]), { reported: true, overshoot: true, alone: true }, "declared demand beyond declared capacity is refused with its overshoot");

    const appended: IAutoMovieConstraintViolation[] = [];
    const sink: IAutoMovieViolationAppendSink = {
      push(kind, path, expected, value, overshoot, severity = "error"): void {
        appended.push({
          kind,
          path,
          expected,
          value,
          severity,
          ...(overshoot === undefined ? {} : { overshoot }),
        });
      },
    };
    AutoMovieEngineService.appendServiceNetworkCapacity(
      overloadedNetwork,
      "$service",
      sink,
    );
    AutoMovieEngineService.appendServiceNetworkInterference(
      clean,
      "$service",
      sink,
    );
    AutoMovieEngineService.appendServiceSleeveOnFace(
      environment,
      clean.penetrations[0]!,
      "$service.penetrations[0]",
      sink,
    );
    const firstAppend: IAutoMovieConstraintViolation | undefined = appended[0];
    assert.ok(appended.length === 1 &&
        firstAppend?.kind === "range" &&
        firstAppend.path === "$service.systems[0].capacity" &&
        nclose(firstAppend.overshoot ?? -1, 0.01, 1e-12), "the public service append operations only need a caller's push method");

    {
        const discharging: IAutoMovieConstraintValidation = refuse(
          withSystem(
            clean,
            "waste",
            (entry: IAutoMovieServiceSystem): IAutoMovieServiceSystem => ({
              ...entry,
              capacity: 0.0005,
            }),
          ),
        );
        assert.deepEqual(namedFacts([
            [
              "supplyReadsItsInlets",
              () =>
                nclose(
                  AutoMovieEngineService.serviceSystemLoad({
                    network: clean,
                    system: clean.systems[0]!,
                  }),
                  0.0002,
                  1e-15,
                ),
            ],
            [
              "stackReadsItsOutlets",
              () =>
                nclose(
                  AutoMovieEngineService.serviceSystemLoad({
                    network: clean,
                    system: clean.systems[2]!,
                  }),
                  0.001,
                  1e-15,
                ),
            ],
            [
              "refused",
              () => hasViolation(discharging, "range", "$input.systems[2].capacity"),
            ],
            [
              "overshoot",
              () =>
                discharging.success === false &&
                discharging.errors.some(
                  (item: IAutoMovieConstraintViolation): boolean =>
                    nclose(item.overshoot ?? -1, 0.0005, 1e-15),
                ),
            ],
            ["alone", () => violationCount(discharging) === 1],
          ]), {
            supplyReadsItsInlets: true,
            stackReadsItsOutlets: true,
            refused: true,
            overshoot: true,
            alone: true,
          }, "a stack is loaded by what discharges into it, not by what it receives");
        const strayPort: IAutoMovieConstraintValidation = refuse(
          withSegment(
            withPort(
              clean,
              "bath-light-in",
              (entry: IAutoMovieServicePort): IAutoMovieServicePort => ({
                ...entry,
                position: { x: 8.2, y: 2.95, z: 3 },
              }),
            ),
            "lighting-run",
            (run: IAutoMovieServiceSegment): IAutoMovieServiceSegment => ({
              ...run,
              route: [
                { x: 8.5, y: 2.95, z: 3 },
                { x: 8.2, y: 2.95, z: 3 },
              ],
              penetrations: [],
            }),
          ),
        );
        assert.deepEqual(namedFacts([
            [
              "refused",
              () =>
                hasViolation(strayPort, "type", "$input.nodes[13].ports[0].position"),
            ],
            [
              "named",
              () =>
                strayPort.success === false &&
                strayPort.errors.some(
                  (item: IAutoMovieConstraintViolation): boolean =>
                    item.expected.includes(
                      'service port "bath-light-in" of node "bath-light" stands outside logical space "bath"',
                    ),
                ),
            ],
            [
              "nodeUnaccused",
              () =>
                strayPort.success === false &&
                strayPort.errors.every(
                  (item: IAutoMovieConstraintViolation): boolean =>
                    item.path !== "$input.nodes[13].position",
                ),
            ],
            [
              "onlyDefect",
              () =>
                strayPort.success === false &&
                strayPort.errors.filter(
                  (item: IAutoMovieConstraintViolation): boolean =>
                    item.severity === "error",
                ).length === 1,
            ],
          ]), { refused: true, named: true, nodeUnaccused: true, onlyDefect: true }, "a port may not stand in a room its own fitting is not in");
        const orphan: IAutoMovieConstraintValidation = refuse({
          ...clean,
          segments: clean.segments.filter(
            (entry: IAutoMovieServiceSegment): boolean => entry.id !== "cold-branch",
          ),
        });
        assert.deepEqual(namedFacts([
            [
              "emitterStub",
              () => hasViolation(orphan, "type", "$input.nodes[8].ports[1]"),
            ],
            [
              "consumerStub",
              () => hasViolation(orphan, "type", "$input.nodes[9].ports[0]"),
            ],
            ["orphan", () => hasViolation(orphan, "type", "$input.nodes[9]")],
            [
              "exactly",
              () => orphan.success === false && orphan.errors.length === 3,
            ],
          ]), { emitterStub: true, consumerStub: true, orphan: true, exactly: true }, "deleting one branch leaves two stubs and one orphan, and nothing else");
        const missingRoot: IAutoMovieConstraintValidation = refuse(
          withSystem(
            clean,
            "cold",
            (entry: IAutoMovieServiceSystem): IAutoMovieServiceSystem => ({
              ...entry,
              root: "nowhere",
            }),
          ),
        );
        const foreignRoot: IAutoMovieConstraintValidation = refuse(
          withSystem(
            clean,
            "cold",
            (entry: IAutoMovieServiceSystem): IAutoMovieServiceSystem => ({
              ...entry,
              root: "floor-gully",
            }),
          ),
        );
        const receivingRoot: IAutoMovieConstraintValidation = refuse(
          withSystem(
            clean,
            "cold",
            (entry: IAutoMovieServiceSystem): IAutoMovieServiceSystem => ({
              ...entry,
              root: "basin",
            }),
          ),
        );
        const emittingRoot: IAutoMovieConstraintValidation = refuse(
          withSystem(
            clean,
            "waste",
            (entry: IAutoMovieServiceSystem): IAutoMovieServiceSystem => ({
              ...entry,
              root: "floor-gully",
            }),
          ),
        );
        assert.deepEqual(namedFacts([
            [
              "missing",
              () => hasViolation(missingRoot, "type", "$input.systems[0].root"),
            ],
            [
              "foreign",
              () => hasViolation(foreignRoot, "type", "$input.systems[0].root"),
            ],
            [
              "receiving",
              () => hasViolation(receivingRoot, "type", "$input.systems[0].root"),
            ],
            [
              "emitting",
              () => hasViolation(emittingRoot, "type", "$input.systems[2].root"),
            ],
          ]), { missing: true, foreign: true, receiving: true, emitting: true }, "a root must exist, belong to its system, and face the way the flow does");
        const placement: IAutoMovieConstraintValidation = refuse(
          withNode(
            clean,
            "basin",
            (entry: IAutoMovieServiceNode): IAutoMovieServiceNode => ({
              ...entry,
              space: "attic",
              element: "ghost",
            }),
          ),
        );
        const outside: IAutoMovieConstraintValidation = refuse(
          withNode(
            clean,
            "basin",
            (entry: IAutoMovieServiceNode): IAutoMovieServiceNode => ({
              ...entry,
              position: { x: 9, y: 0.9, z: 1 },
            }),
          ),
        );
        assert.deepEqual(namedFacts([
            ["space", () => hasViolation(placement, "type", "$input.nodes[9].space")],
            [
              "element",
              () => hasViolation(placement, "type", "$input.nodes[9].element"),
            ],
            [
              "outside",
              () => hasViolation(outside, "type", "$input.nodes[9].position"),
            ],
            [
              "outsideAlone",
              () => outside.success === false && outside.errors.length === 1,
            ],
          ]), { space: true, element: true, outside: true, outsideAlone: true }, "a node must name a real space and element, and stand inside that space");
        const state: IAutoMovieConstraintValidation = refuse(
          withNode(
            withNode(
              clean,
              "bath-valve",
              (entry: IAutoMovieServiceNode): IAutoMovieServiceNode => ({
                ...entry,
                state: { name: "   ", opening: 1.5 },
              }),
            ),
            "ahu",
            (entry: IAutoMovieServiceNode): IAutoMovieServiceNode => ({
              ...entry,
              maintenance: {
                min: { x: 0, y: 0, z: 0 },
                max: { x: 0, y: 1, z: 1 },
              },
            }),
          ),
        );
        assert.deepEqual(namedFacts([
            ["name", () => hasViolation(state, "type", "$input.nodes[8].state.name")],
            [
              "opening",
              () => hasViolation(state, "range", "$input.nodes[8].state.opening"),
            ],
            [
              "collapsed",
              () => hasViolation(state, "range", "$input.nodes[5].maintenance.max.x"),
            ],
          ]), { name: true, opening: true, collapsed: true }, "operating state and access volumes are range-checked");
        const numbers: IAutoMovieConstraintValidation = refuse(
          withPort(
            clean,
            "basin-cold",
            (entry: IAutoMovieServicePort): IAutoMovieServicePort => ({
              ...entry,
              demand: -1,
              section: 0,
            }),
          ),
        );
        assert.deepEqual(namedFacts([
            [
              "demand",
              () => hasViolation(numbers, "range", "$input.nodes[9].ports[0].demand"),
            ],
            [
              "section",
              () =>
                hasViolation(numbers, "range", "$input.nodes[9].ports[0].section"),
            ],
          ]), {
            demand: true,
            section: true,
          }, "negative numbers are refused wherever a real one is required");
        const orphanPort: IAutoMovieConstraintValidation = refuse(
          withPort(
            clean,
            "basin-cold",
            (entry: IAutoMovieServicePort): IAutoMovieServicePort => ({
              ...entry,
              system: "steam",
            }),
          ),
        );
        const sleeveShape: IAutoMovieConstraintValidation = refuse({
          ...clean,
          penetrations: clean.penetrations.map(
            (
              entry: IAutoMovieServicePenetration,
              index: number,
            ): IAutoMovieServicePenetration =>
              index === 2 ? { ...entry, radius: 0 } : entry,
          ),
        });
        assert.deepEqual(namedFacts([
            [
              "portSystem",
              () =>
                hasViolation(orphanPort, "type", "$input.nodes[9].ports[0].system"),
            ],
            [
              "sleeveRadius",
              () =>
                hasViolation(sleeveShape, "range", "$input.penetrations[2].radius"),
            ],
          ]), {
            portSystem: true,
            sleeveRadius: true,
          }, "a port on no system and a shapeless sleeve");
    }
  });
});

describe("AutoMovieEngineService network geometry", (): void => {
  function box(
    min: [number, number, number],
    max: [number, number, number],
  ): IAutoMoviePropBox {
    return {
      min: { x: min[0], y: min[1], z: min[2] },
      max: { x: max[0], y: max[1], z: max[2] },
    };
  }

  /**
   * Interference is decided span by span, and that decision is the whole reason a
   * run carries a radius.
   *
   * One box around a whole polyline is not a pipe. A run that drops out of a
   * fixture, turns along a floor and crosses a building would claim the entire
   * cuboid those three legs span, so every other discipline in the room would
   * report as clashing with it and the finding that mattered would be buried.
   * This case pins the per-leg volume by hand arithmetic, then proves the two
   * things built on it: that runs meeting at a fitting are exempt while runs
   * merely sharing a lane are not, and that a maintenance envelope is a volume a
   * run may not cross even when nothing is physically joined.
   *
   * Scenarios:
   *
   * 1. A straight run's overall bound is its extremes grown by its own radius, and a
   *    run with no route has no bound to give rather than a silent empty one.
   * 2. A three-point run yields two per-leg boxes, each the extremes of that leg
   *    alone; a one-point route yields none.
   * 3. A maintenance envelope is the node-local box offset by the node's own
   *    position, and a node that declares none has none.
   * 4. Obstruction is interior overlap: a box inside an envelope intrudes, a box
   *    meeting it exactly on a face does not, a box spanning two envelopes names
   *    both in declaration order, and a distant box names nothing.
   * 5. The clean fixture has no clash, and a run moved into another discipline's
   *    lane produces exactly one — reported once, from the earlier-declared run.
   * 6. Runs that meet at a shared fitting never clash even where their volumes
   *    plainly overlap, which is what keeps a tee's three legs quiet.
   * 7. A run crossing an equipment access volume it is not joined to is refused, and
   *    the run feeding that equipment is not.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls actual overall/span/access bounds, obstruction and clash queries, then validates authored lane and maintenance intrusions with exact source paths and single-defect counts.
   * @evidence contracts/development/testing.md#independent-expectations Literal route extrema plus radii0.025/0.02 and translated equipment corners supply bounds at 1e-12 tolerance; independent interior/face-contact boxes and authored source ids define obstruction/clash expectations.
   * @evidence contracts/development/common.md#meaningful-documentation Checks bounds from service runs and translated equipment boxes, then exercises interior overlap, touching faces, shared fittings and access clearance. Compares complete, empty and singleton route inputs.
   */
  test("interference is decided span by span, and that decision is the whole reason a run carries a radius", (): void => {
    const environment: IAutoMovieBuiltEnvironment = serviceEnvironment();
    const network: IAutoMovieServiceNetwork = serviceNetwork();
    const coldRun: IAutoMovieServiceSegment = network.segments[0]!;
    const coldBranch: IAutoMovieServiceSegment = network.segments[1]!;

    const padded = AutoMovieEngineService.serviceSegmentBounds(coldRun);
    assert.ok(padded.success);
    const overall: IAutoMoviePropBox = padded.value;
    assert.deepEqual(namedFacts([
        [
          "min",
          (): boolean =>
            vclose(overall.min, { x: 3.475, y: 2.475, z: 0.975 }, 1e-12),
        ],
        [
          "max",
          (): boolean =>
            vclose(overall.max, { x: 8.025, y: 2.525, z: 1.025 }, 1e-12),
        ],
      ]), { min: true, max: true }, "a run's overall bound is its extremes grown by its radius");
    const empty = AutoMovieEngineService.serviceSegmentBounds(
      segment({ id: "ghost", route: [] }),
    );
    assert.ok(!empty.success);
    assert.equal(empty.value, null, "a run with no route has no bound to give");
    assert.deepEqual(
      empty.errors.map(({ path, reason }) => [path, reason]),
      [["$service.segment.route", 'service segment "ghost" has no route to take a bound from']],
    );

    const spans: IAutoMoviePropBox[] =
      AutoMovieEngineService.serviceSegmentSpanBounds(coldBranch);
    assert.deepEqual(namedFacts([
        ["legCount", (): boolean => spans.length === 2],
        [
          "firstMin",
          (): boolean =>
            vclose(spans[0]!.min, { x: 0.98, y: 2.48, z: 0.98 }, 1e-12),
        ],
        [
          "firstMax",
          (): boolean =>
            vclose(spans[0]!.max, { x: 3.52, y: 2.52, z: 1.02 }, 1e-12),
        ],
        [
          "secondMin",
          (): boolean =>
            vclose(spans[1]!.min, { x: 0.98, y: 0.88, z: 0.98 }, 1e-12),
        ],
        [
          "secondMax",
          (): boolean =>
            vclose(spans[1]!.max, { x: 1.02, y: 2.52, z: 1.02 }, 1e-12),
        ],
        [
          "singleVertexHasNoLeg",
          (): boolean =>
            AutoMovieEngineService.serviceSegmentSpanBounds(
              segment({ route: [{ x: 1, y: 2, z: 3 }] }),
            ).length === 0,
        ],
      ]), {
        legCount: true,
        firstMin: true,
        firstMax: true,
        secondMin: true,
        secondMax: true,
        singleVertexHasNoLeg: true,
      }, "each leg of a turning run carries its own volume");

    const ahu: IAutoMoviePropBox | null =
      AutoMovieEngineService.serviceMaintenanceBounds(network.nodes[5]!);
    assert.deepEqual(namedFacts([
        ["present", (): boolean => ahu !== null],
        [
          "min",
          (): boolean =>
            ahu !== null && vclose(ahu.min, { x: 7.5, y: 0.2, z: 4 }, 1e-12),
        ],
        [
          "max",
          (): boolean =>
            ahu !== null && vclose(ahu.max, { x: 8.5, y: 3, z: 5 }, 1e-12),
        ],
        [
          "absentWhereUnneeded",
          (): boolean =>
            AutoMovieEngineService.serviceMaintenanceBounds(network.nodes[9]!) ===
            null,
        ],
      ]), { present: true, min: true, max: true, absentWhereUnneeded: true }, "an access volume travels with the equipment that needs it");

    assert.deepEqual(namedFacts([
        [
          "inside",
          (): boolean =>
            AutoMovieEngineService.serviceEnvelopeObstructions({
              network,
              bounds: box([8, 1, 4.2], [8.2, 2, 4.4]),
            }).join() === "ahu",
        ],
        [
          "panel",
          (): boolean =>
            AutoMovieEngineService.serviceEnvelopeObstructions({
              network,
              bounds: box([8.2, 1, 2.5], [8.4, 2, 2.8]),
            }).join() === "panel",
        ],
        [
          "face",
          (): boolean =>
            AutoMovieEngineService.serviceEnvelopeObstructions({
              network,
              bounds: box([8.5, 1, 4.2], [9, 2, 4.4]),
            }).length === 0,
        ],
        [
          "both",
          (): boolean =>
            AutoMovieEngineService.serviceEnvelopeObstructions({
              network,
              bounds: box([8.2, 1, 2.5], [8.6, 2, 4.2]),
            }).join() === "panel,ahu",
        ],
        [
          "away",
          (): boolean =>
            AutoMovieEngineService.serviceEnvelopeObstructions({
              network,
              bounds: box([0, 0, 0], [0.5, 0.5, 0.5]),
            }).length === 0,
        ],
      ]), { inside: true, panel: true, face: true, both: true, away: true }, "obstruction is interior overlap, not contact");

    const lane: IAutoMovieVector3 = { x: 8, y: 2.5, z: 1 };
    const crossed: IAutoMovieServiceNetwork = withSleeve(
      withSleeve(
        withSegment(
          withPort(
            withPort(
              network,
              "hot-main-out",
              (port: IAutoMovieServicePort): IAutoMovieServicePort => ({
                ...port,
                position: lane,
              }),
            ),
            "basin-hot",
            (port: IAutoMovieServicePort): IAutoMovieServicePort => ({
              ...port,
              position: { x: 1, y: 0.9, z: 1 },
            }),
          ),
          "hot-run",
          (run: IAutoMovieServiceSegment): IAutoMovieServiceSegment => ({
            ...run,
            route: [
              { x: 8, y: 2.5, z: 1 },
              { x: 1, y: 2.5, z: 1 },
              { x: 1, y: 0.9, z: 1 },
            ],
          }),
        ),
        "hot-plant-hall",
        (sleeve: IAutoMovieServicePenetration): IAutoMovieServicePenetration => ({
          ...sleeve,
          position: { x: 7, y: 2.5, z: 1 },
        }),
      ),
      "hot-bath-hall",
      (sleeve: IAutoMovieServicePenetration): IAutoMovieServicePenetration => ({
        ...sleeve,
        position: { x: 4, y: 2.5, z: 1 },
      }),
    );
    const clashed: IAutoMovieConstraintValidation =
      AutoMovieEngineService.validateServiceNetwork({
        network: crossed,
        environment,
      });
    assert.deepEqual(namedFacts([
        [
          "clean",
          (): boolean =>
            AutoMovieEngineService.serviceSegmentClashes(network).length === 0,
        ],
        [
          "onePair",
          (): boolean =>
            AutoMovieEngineService.serviceSegmentClashes(crossed)
              .map(
                (
                  clash: ReturnType<
                    typeof AutoMovieEngineService.serviceSegmentClashes
                  >[number],
                ): string => `${clash.left}/${clash.right}`,
              )
              .join() === "cold-run/hot-run",
        ],
        [
          "reported",
          (): boolean =>
            hasViolation(clashed, "physics", "$input.segments[0].route"),
        ],
        ["onlyDefect", (): boolean => violationCount(clashed) === 1],
        [
          "degenerateRouteIgnored",
          (): boolean =>
            AutoMovieEngineService.serviceSegmentClashes({
              ...network,
              segments: [
                ...network.segments,
                segment({ id: "stub", route: [{ x: 1, y: 2.5, z: 1 }] }),
              ],
            }).length === 0,
        ],
      ]), {
        clean: true,
        onePair: true,
        reported: true,
        onlyDefect: true,
        degenerateRouteIgnored: true,
      }, "sharing a lane clashes, sharing a fitting does not");

    const blocked: IAutoMovieServiceNetwork = withNode(
      network,
      "ahu",
      (node: IAutoMovieServiceNode): IAutoMovieServiceNode => ({
        ...node,
        maintenance: {
          min: { x: -0.5, y: -2.5, z: -2 },
          max: { x: 0.5, y: 0.3, z: 0.5 },
        },
      }),
    );
    const obstruction: IAutoMovieConstraintValidation =
      AutoMovieEngineService.validateServiceNetwork({
        network: blocked,
        environment,
      });
    assert.deepEqual(namedFacts([
        [
          "reported",
          (): boolean =>
            hasViolation(obstruction, "physics", "$input.nodes[5].maintenance"),
        ],
        ["onlyDefect", (): boolean => violationCount(obstruction) === 1],
        [
          "ownFeedExempt",
          (): boolean =>
            obstruction.success === false &&
            obstruction.errors.every(
              (item: IAutoMovieConstraintViolation): boolean =>
                item.value !== "air-run",
            ),
        ],
      ]), { reported: true, onlyDefect: true, ownFeedExempt: true }, "a run crossing an access volume it does not feed is refused");
  });
});

describe("AutoMovieEngineService.lowerServiceNetwork", (): void => {
  /** Extremes of a lowered run's baked triangle mesh, in world metres. */
  function extents(
    mesh: number[],
  ): Record<"x" | "y" | "z", { min: number; max: number }> {
    function axis(offset: number): { min: number; max: number } {
      const values: number[] = mesh.filter(
        (_unused: number, index: number): boolean => index % 3 === offset,
      );
      return { min: Math.min(...values), max: Math.max(...values) };
    }
    return { x: axis(0), y: axis(1), z: axis(2) };
  }

  /**
   * A run is drawn from the same centre line the validator measured, and from
   * nothing else.
   *
   * The description a clash, a sleeve and a length were all decided on is a
   * polyline and a radius, so sweeping a regular section along that polyline is
   * the whole of drawing it. There is no fitting library and no per-discipline
   * appearance here on purpose: a production that wants a modelled valve body
   * authors that asset and places it on the node, exactly as it would author any
   * other prop. What this lowering owes is that the tube it emits sits on the
   * line the graph was checked against, in world coordinates, with an identity
   * placement that cannot drift from it.
   *
   * It refuses lowering when structural service or wet-zone validation fails,
   * raising the first violation by path. Successful lowering produces numerical
   * mesh records; it does not establish hydraulic operation or a rendered frame.
   *
   * Scenarios:
   *
   * 1. Every run becomes exactly one generated model and one staged piece, named for
   *    the network and the run, in declaration order.
   * 2. The swept tube stands on its own centre line: a straight run along `-x` at
   *    2.5 m carries a section in the `y`/`z` plane of its own radius, and its
   *    extremes are the hand-computed ones.
   * 3. A turning run rings every one of its route points, so the vertex count is
   *    each ring's points plus its repeated seam point, times the route points,
   *    plus one cap of the section's points at each end.
   * 4. The section's resolution is the caller's, and a section too coarse to close
   *    is refused rather than drawn.
   * 5. A graph defect and a wet-zone defect each refuse the drawing, quoting the
   *    path the violation stands at.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls actual service lowering, checks generated model/set records, tube extents and route-ring vertex counts, then verifies invalid section resolution and graph/wet-zone refusals at their owning paths.
   * @evidence contracts/development/testing.md#independent-expectations The authored cold run spans x=3.5..8 at y=2.5/z=1 with radius0.025; route points times nine or four ring points (the sides plus the seam repeat), plus two caps of eight or three, fix component counts independently of returned meshes.
   * @evidence contracts/development/common.md#meaningful-documentation Checks numerical tube meshes and world-space placement for straight and turning service runs. Exercises configurable section resolution and separate refusals for malformed sections, service graphs and wet zones.
   */
  test("A run is drawn from the same centre line the validator measured, and from nothing else", (): void => {
    const environment: IAutoMovieBuiltEnvironment = serviceEnvironment();
    const network: IAutoMovieServiceNetwork = serviceNetwork();
    const admitted: ReturnType<typeof AutoMovieEngineService.lowerServiceNetwork> =
      AutoMovieEngineService.lowerServiceNetwork({
        network,
        environment,
      });
    assert.ok(admitted.success);
    const lowered: typeof admitted.value = admitted.value;

    assert.deepEqual(namedFacts([
        ["models", (): boolean => (lowered.models ?? []).length === 10],
        ["pieces", (): boolean => (lowered.set ?? []).length === 10],
        [
          "names",
          (): boolean =>
            (lowered.models ?? [])[0]!.id === "bathhouse-services/cold-run" &&
            (lowered.models ?? [])[9]!.id === "bathhouse-services/air-run",
        ],
        [
          "generated",
          (): boolean =>
            (lowered.models ?? []).every(
              (model: IAutoMovieModel): boolean =>
                model.origin === "generated" &&
                model.skeleton === null &&
                model.asset === null &&
                model.parts.length === 1 &&
                model.parts[0]!.geometry.type === "mesh",
            ),
        ],
        [
          "identityPlacement",
          (): boolean =>
            (lowered.set ?? []).every(
              (piece: IAutoMovieStageSetPiece): boolean =>
                piece.model === piece.node &&
                vclose(piece.position, { x: 0, y: 0, z: 0 }, 0) &&
                piece.rotation === undefined &&
                piece.scale === undefined &&
                piece.facingDeg === undefined,
            ),
        ],
      ]), {
        models: true,
        pieces: true,
        names: true,
        generated: true,
        identityPlacement: true,
      }, "every run becomes one generated model and one staged piece");

    const coldRun: IAutoMovieMesh = (
      (lowered.models ?? [])[0]!.parts[0]!.geometry as IAutoMovieMeshGeometry
    ).mesh;
    const bounds: ReturnType<typeof extents> = extents(coldRun.positions);
    assert.deepEqual(namedFacts([
        [
          "vertices",
          (): boolean => coldRun.positions.length === (2 * (8 + 1) + 2 * 8) * 3,
        ],
        ["indexed", (): boolean => coldRun.indices !== null],
        [
          "xSpan",
          (): boolean =>
            nclose(bounds.x.min, 3.5, 1e-12) && nclose(bounds.x.max, 8, 1e-12),
        ],
        [
          "ySpan",
          (): boolean =>
            nclose(bounds.y.min, 2.475, 1e-12) &&
            nclose(bounds.y.max, 2.525, 1e-12),
        ],
        [
          "zSpan",
          (): boolean =>
            nclose(bounds.z.min, 0.975, 1e-12) &&
            nclose(bounds.z.max, 1.025, 1e-12),
        ],
      ]), { vertices: true, indexed: true, xSpan: true, ySpan: true, zSpan: true }, "the swept tube stands on the centre line the graph was checked against");

    const coldBranch: IAutoMovieMesh = (
      (lowered.models ?? [])[1]!.parts[0]!.geometry as IAutoMovieMeshGeometry
    ).mesh;
    const coarse: ReturnType<typeof AutoMovieEngineService.lowerServiceNetwork> =
      AutoMovieEngineService.lowerServiceNetwork({
        network,
        environment,
        sides: 3,
      });
    assert.ok(coarse.success);
    const coarseRun: IAutoMovieMesh = (
      (coarse.value.models ?? [])[0]!.parts[0]!.geometry as IAutoMovieMeshGeometry
    ).mesh;
    assert.deepEqual(namedFacts([
        [
          "turning",
          (): boolean =>
            coldBranch.positions.length === (3 * (8 + 1) + 2 * 8) * 3,
        ],
        [
          "coarse",
          (): boolean => coarseRun.positions.length === (2 * (3 + 1) + 2 * 3) * 3,
        ],
      ]), { turning: true, coarse: true }, "the section rings every route point, at the resolution the caller asked for");

    for (const sides of [2, 4.5]) {
      const refused: ReturnType<typeof AutoMovieEngineService.lowerServiceNetwork> =
        AutoMovieEngineService.lowerServiceNetwork({ network, environment, sides });
      assert.equal(refused.success, false);
      assert.equal(refused.value, null);
      assert.ok(refused.errors.some(({ kind, path, value }) =>
        kind === "range" && path === "$input.sides" && value === sides));
    }

    const graphDefect: ReturnType<typeof AutoMovieEngineService.lowerServiceNetwork> =
      AutoMovieEngineService.lowerServiceNetwork({
        network: withSegment(network, "cold-run", (run: IAutoMovieServiceSegment): IAutoMovieServiceSegment => ({
          ...run,
          penetrations: [],
        })),
        environment,
      });
    assert.equal(graphDefect.success, false);
    assert.equal(graphDefect.value, null);
    assert.ok(graphDefect.errors.some(({ path }) => path === "$input.segments[0].penetrations"));

    const zoneDefect: ReturnType<typeof AutoMovieEngineService.lowerServiceNetwork> =
      AutoMovieEngineService.lowerServiceNetwork({
        network: withZone(network, "bath-zone", (zone: IAutoMovieWetZone): IAutoMovieWetZone => ({
          ...zone,
          drains: [],
          slope: 0,
        })),
        environment,
      });
    assert.equal(zoneDefect.success, false);
    assert.equal(zoneDefect.value, null);
    assert.ok(zoneDefect.errors.some(({ path }) => path === "$input.zones[0].drains"));
  });
});

describe("AutoMovieEngineService penetration seals", (): void => {
  const environment: IAutoMovieBuiltEnvironment = serviceEnvironment();

  function refuse(
    network: IAutoMovieServiceNetwork = serviceNetwork(),
  ): IAutoMovieConstraintValidation {
    return AutoMovieEngineService.validateServiceNetwork({
      network,
      environment,
    });
  }

  /** The same building with every room reduced to a name and no volume. */
  function semantic(): IAutoMovieBuiltEnvironment {
    const built: IAutoMovieBuiltEnvironment = serviceEnvironment();
    return {
      ...built,
      spaces: built.spaces.map(
        (space: IAutoMovieBuiltSpace): IAutoMovieBuiltSpace => ({
          ...space,
          cells: [],
        }),
      ),
    };
  }

  /**
   * A run that leaves the room it started in has been through a wall, and the
   * record has to say so.
   *
   * Crossing detection reads logical spaces separately from optional boundary
   * faces. Changed room membership between consecutive centre-line vertices
   * requires a sleeve on a boundary of one of those rooms. That membership
   * comparison uses declared space volumes and remains silent where none exist; a
   * purely semantic partition is a name on a plan, not a wall anybody drilled.
   * Vertex sampling does not independently detect crossings between
   * equal-membership endpoints.
   *
   * The sleeve then answers for itself. It must be wide enough for what passes
   * through it, it must sit on the run that claims it, it must belong to a
   * boundary that exists, and where it cites a declared opening that opening must
   * be cut through the same boundary. A sleeve through waterproofing must be made
   * good, which is the one place this file and the wet zones meet.
   *
   * Scenarios:
   *
   * 1. A run stripped of its sleeves is refused for the crossing it makes, and the
   *    now-unused sleeves are reported as unused rather than silently forgiven.
   * 2. An extra sleeve nobody runs through is advice, not a failure: validation
   *    succeeds carrying exactly one warning.
   * 3. A sleeve narrower than the run through it is refused with the measured
   *    overshoot; one wide enough is not.
   * 4. A sleeve that does not sit on the run citing it is refused.
   * 5. A run citing an unknown sleeve, and one citing the same sleeve twice, are
   *    each refused on the citation rather than on the sleeve.
   * 6. A sleeve on a boundary that does not resolve is refused, and its crossing is
   *    still covered by the run's other sleeve rather than double-reported.
   * 7. The opening seam holds in both directions: an unknown opening and an opening
   *    cut through a different boundary are refused, while the fixture's chase is
   *    accepted.
   * 8. A sleeve through a waterproofed boundary must be sealed; the same sleeve
   *    through an untanked boundary need not be, which the clean fixture already
   *    carries unsealed.
   * 9. Where no space declares a volume, no crossing can be read and none is
   *    invented.
   * 10. Now that a boundary can carry a face, a sleeve is held on it: off the
   *     separation's own thickness, wider than the face it pierces, or outside
   *     the void it claims to pass through, each refused. A boundary with no face
   *     and an opening with no profile are skipped rather than guessed at.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Validates actual crossing, sleeve citation, radius/route fit, opening/boundary and waterproof-seal decisions; reads exact authored finding paths, selected counts, warnings and metre overshoots to catch dropped or duplicate diagnoses.
   * @evidence contracts/development/testing.md#independent-expectations Authored references and tanking membership define citation/seal obligations, while 0.025-0.01 metre radius and 0.5-0.1 metre face-offset differences pin overshoots independently. Typed fixtures do not independently prove continuous crossing geometry, exact circular corner fit or built waterproof performance.
   * @evidence contracts/development/common.md#meaningful-documentation Exercises missing, unused, narrow and displaced sleeves, boundary and opening citations, and sealing through waterproofing. Checks declared face placement and the admission path when volume, face or profile data is absent.
   */
  test("A run that leaves the room it started in has been through a wall, and the record has to say so", (): void => {
    const clean: IAutoMovieServiceNetwork = serviceNetwork();

    const bare: IAutoMovieConstraintValidation = refuse(
      withSegment(
        clean,
        "cold-run",
        (run: IAutoMovieServiceSegment): IAutoMovieServiceSegment => ({
          ...run,
          penetrations: [],
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "crossing",
          (): boolean =>
            hasViolation(bare, "type", "$input.segments[0].penetrations"),
        ],
        [
          "message",
          (): boolean =>
            bare.success === false &&
            bare.errors.some((item: IAutoMovieConstraintViolation): boolean =>
              item.expected.includes("crossing between logical spaces"),
            ),
        ],
        [
          "orphanedPlantSleeve",
          (): boolean => hasWarning(bare, "coverage", "$input.penetrations[0]"),
        ],
        [
          "orphanedBathSleeve",
          (): boolean => hasWarning(bare, "coverage", "$input.penetrations[1]"),
        ],
        ["exactly", (): boolean => violationCount(bare) === 1 && bare.warnings?.length === 2],
      ]), {
        crossing: true,
        message: true,
        orphanedPlantSleeve: true,
        orphanedBathSleeve: true,
        exactly: true,
      }, "a run that leaves its room without a sleeve is refused");

    const spare: IAutoMovieConstraintValidation =
      AutoMovieEngineService.validateServiceNetwork({
        network: {
          ...clean,
          penetrations: [
            ...clean.penetrations,
            sleeve({
              id: "spare",
              boundary: "hall-plant",
              position: { x: 7, y: 1, z: 2 },
            }),
          ],
        },
        environment,
      });
    assert.deepEqual(namedFacts([
        [
          "warned",
          (): boolean =>
            validationHasWarning(
              "spare sleeve",
              spare,
              "coverage",
              "$input.penetrations[13]",
            ),
        ],
        [
          "onlyWarning",
          (): boolean => validationHasWarningCount("spare sleeve", spare, 1),
        ],
      ]), { warned: true, onlyWarning: true }, "a sleeve nobody runs through is advice, not a failure");

    const tight: IAutoMovieConstraintValidation = refuse(
      withSleeve(
        clean,
        "cold-bath-hall",
        (entry: IAutoMovieServicePenetration): IAutoMovieServicePenetration => ({
          ...entry,
          radius: 0.01,
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "refused",
          (): boolean =>
            hasViolation(tight, "range", "$input.segments[0].radius"),
        ],
        [
          "overshoot",
          (): boolean =>
            tight.success === false &&
            tight.errors.some(
              (item: IAutoMovieConstraintViolation): boolean =>
                nclose(item.overshoot ?? -1, 0.015, 1e-12),
            ),
        ],
        ["alone", (): boolean => violationCount(tight) === 1],
      ]), { refused: true, overshoot: true, alone: true }, "a run does not pass through a sleeve narrower than itself");

    const adrift: IAutoMovieConstraintValidation = refuse(
      withSleeve(
        clean,
        "cold-bath-hall",
        (entry: IAutoMovieServicePenetration): IAutoMovieServicePenetration => ({
          ...entry,
          position: { x: 4, y: 1, z: 1 },
        }),
      ),
    );
    const unknown: IAutoMovieConstraintValidation = refuse(
      withSegment(
        clean,
        "cold-run",
        (run: IAutoMovieServiceSegment): IAutoMovieServiceSegment => ({
          ...run,
          penetrations: ["ghost", "cold-plant-hall", "cold-bath-hall"],
        }),
      ),
    );
    const twice: IAutoMovieConstraintValidation = refuse(
      withSegment(
        clean,
        "cold-run",
        (run: IAutoMovieServiceSegment): IAutoMovieServiceSegment => ({
          ...run,
          penetrations: ["cold-plant-hall", "cold-plant-hall", "cold-bath-hall"],
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "adrift",
          (): boolean =>
            hasViolation(adrift, "range", "$input.segments[0].penetrations[1]") &&
            violationCount(adrift) === 1,
        ],
        [
          "unknown",
          (): boolean =>
            hasViolation(unknown, "type", "$input.segments[0].penetrations[0]") &&
            violationCount(unknown) === 1,
        ],
        [
          "twice",
          (): boolean =>
            hasViolation(twice, "type", "$input.segments[0].penetrations[1]") &&
            violationCount(twice) === 1,
        ],
      ]), { adrift: true, unknown: true, twice: true }, "a citation is checked as a citation, not as the sleeve it names");

    const homeless: IAutoMovieConstraintValidation = refuse(
      withSleeve(
        clean,
        "cold-bath-hall",
        (entry: IAutoMovieServicePenetration): IAutoMovieServicePenetration => ({
          ...entry,
          boundary: "nowhere",
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "refused",
          (): boolean =>
            hasViolation(homeless, "type", "$input.penetrations[1].boundary"),
        ],
        ["alone", (): boolean => violationCount(homeless) === 1],
      ]), { refused: true, alone: true }, "a sleeve on a boundary that does not exist is refused exactly once");

    const ghostOpening: IAutoMovieConstraintValidation = refuse(
      withSleeve(
        clean,
        "waste-bath-hall",
        (entry: IAutoMovieServicePenetration): IAutoMovieServicePenetration => ({
          ...entry,
          opening: "no-such-opening",
        }),
      ),
    );
    const wrongOpening: IAutoMovieConstraintValidation = refuse(
      withSleeve(
        clean,
        "waste-bath-hall",
        (entry: IAutoMovieServicePenetration): IAutoMovieServicePenetration => ({
          ...entry,
          opening: "plant-hatch",
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "ghost",
          (): boolean =>
            hasViolation(
              ghostOpening,
              "type",
              "$input.penetrations[5].opening",
            ) && violationCount(ghostOpening) === 1,
        ],
        [
          "wrongBoundary",
          (): boolean =>
            hasViolation(
              wrongOpening,
              "type",
              "$input.penetrations[5].opening",
            ) && violationCount(wrongOpening) === 1,
        ],
      ]), { ghost: true, wrongBoundary: true }, "a sleeve may only cite an opening cut through its own boundary");

    const leaking: IAutoMovieConstraintValidation = refuse(
      withSleeve(
        clean,
        "cold-bath-hall",
        (entry: IAutoMovieServicePenetration): IAutoMovieServicePenetration => ({
          ...entry,
          sealed: false,
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "refused",
          (): boolean =>
            hasViolation(leaking, "type", "$input.penetrations[1].sealed"),
        ],
        ["alone", (): boolean => violationCount(leaking) === 1],
        [
          "untankedBoundaryUnaffected",
          (): boolean =>
            clean.penetrations[12]!.sealed === false && refuse().success,
        ],
      ]), { refused: true, alone: true, untankedBoundaryUnaffected: true }, "waterproofing is only waterproof where the sleeves through it were made good");

    const offPlane: IAutoMovieConstraintValidation = refuse(
      withSleeve(
        clean,
        "cold-bath-hall",
        (entry: IAutoMovieServicePenetration): IAutoMovieServicePenetration => ({
          ...entry,
          position: { x: 4.5, y: 2.5, z: 1 },
        }),
      ),
    );
    const oversize: IAutoMovieConstraintValidation = refuse(
      withSleeve(
        clean,
        "cold-bath-hall",
        (entry: IAutoMovieServicePenetration): IAutoMovieServicePenetration => ({
          ...entry,
          radius: 3,
        }),
      ),
    );
    const offVoid: IAutoMovieConstraintValidation = refuse(
      withSleeve(
        clean,
        "waste-bath-hall",
        (entry: IAutoMovieServicePenetration): IAutoMovieServicePenetration => ({
          ...entry,
          position: { x: 4, y: 1.5, z: 1 },
        }),
      ),
    );
    const faceless: IAutoMovieConstraintValidation = refuse(
      withSleeve(
        clean,
        "cold-bath-hall",
        (entry: IAutoMovieServicePenetration): IAutoMovieServicePenetration => ({
          ...entry,
          boundary: "bath-shell",
        }),
      ),
    );
    const plainHatch: IAutoMovieConstraintValidation = refuse(
      withSleeve(
        clean,
        "air-hall-plant",
        (entry: IAutoMovieServicePenetration): IAutoMovieServicePenetration => ({
          ...entry,
          opening: "plant-hatch",
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "offPlane",
          (): boolean =>
            hasViolation(offPlane, "range", "$input.penetrations[1].position") &&
            offPlane.success === false &&
            offPlane.errors.some(
              (item: IAutoMovieConstraintViolation): boolean =>
                nclose(item.overshoot ?? -1, 0.4, 1e-12),
            ) &&
            violationCount(offPlane) === 1,
        ],
        [
          "oversize",
          (): boolean =>
            hasViolation(oversize, "type", "$input.penetrations[1].position") &&
            violationCount(oversize) === 1,
        ],
        [
          "offVoid",
          (): boolean =>
            hasViolation(offVoid, "type", "$input.penetrations[5].opening"),
        ],
        [
          "offVoidLeftItsRunToo",
          (): boolean =>
            hasViolation(offVoid, "range", "$input.segments[5].penetrations[0]"),
        ],
        ["facelessBoundarySkipped", (): boolean => faceless.success === true],
        ["profilelessOpeningSkipped", (): boolean => plainHatch.success === true],
      ]), {
        offPlane: true,
        oversize: true,
        offVoid: true,
        offVoidLeftItsRunToo: true,
        facelessBoundarySkipped: true,
        profilelessOpeningSkipped: true,
      }, "a sleeve is held inside the face it pierces, and inside the void it cites");

    const nowhere: IAutoMovieConstraintValidation =
      AutoMovieEngineService.validateServiceNetwork({
        network: withSegment(
          clean,
          "cold-run",
          (run: IAutoMovieServiceSegment): IAutoMovieServiceSegment => ({
            ...run,
            penetrations: [],
          }),
        ),
        environment: semantic(),
      });
    assert.deepEqual(namedFacts([
        ["accepted", (): boolean => nowhere.success === true],
        [
          "warningCount",
          (): boolean =>
            // The `success` comparison is restated only to narrow the union
            // inside this closure.
            nowhere.success === true && (nowhere.warnings ?? []).length === 2,
        ],
      ]), { accepted: true, warningCount: true }, "where no room declares a volume, no crossing is invented");
  });
});

describe("AutoMovieEngineService run defects", (): void => {
  const environment: IAutoMovieBuiltEnvironment = serviceEnvironment();

  function refuse(
    network: IAutoMovieServiceNetwork = serviceNetwork(),
  ): IAutoMovieConstraintValidation {
    return AutoMovieEngineService.validateServiceNetwork({
      network,
      environment,
    });
  }

  /**
   * What a run is allowed to be: two real ports on its own system, joined the way
   * the medium actually travels, along a line that starts and ends where it
   * says.
   *
   * A run is the only record that repeats geometry a port already stated, so it
   * is the only record that can contradict one. The centre line is what a clash,
   * a sleeve and a length are all measured on, so a line whose ends float away
   * from the fittings it claims to join silently invalidates every one of those,
   * and it does so without looking wrong in a frame.
   *
   * Direction is checked in the node's own terms. `out` means the node puts the
   * medium into the network and `in` means it takes it out, so a run always
   * leaves an `out` and arrives at an `in`, whatever the medium is.
   * `bidirectional` is the one port that satisfies both, which is what a ring tap
   * needs and what the negative twin below proves is not an accident.
   *
   * Scenarios:
   *
   * 1. A run on a system that does not resolve is refused, and so are its two ports
   *    for belonging to a different one.
   * 2. Ports that do not resolve are refused on the run, and the fittings they were
   *    meant to join are then reported as stubs.
   * 3. A run may not join a port to itself.
   * 4. A run may not join a port belonging to another system.
   * 5. A run must leave an emitting port and arrive at a consuming one; a
   *    bidirectional port satisfies either end and is not refused.
   * 6. A run's section must match every port that states one, with the measured
   *    difference carried; a port that states none imposes none.
   * 7. A route needs at least two points; a single point is refused for its length
   *    and again for not reaching the far fitting.
   * 8. Repeated route points are refused where they stand.
   * 9. A run's own radius and section must be positive.
   * 10. An endpoint that drifts off its fitting is refused with the gap in metres.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Validates networks with authored run/port mutations and reads actual finding kinds, paths, selected counts and measured overshoot; catches missing endpoint/system/direction checks, dropped route defects and a gap reported at the wrong authored address.
   * @evidence contracts/development/testing.md#independent-expectations Closed service relationships require distinct resolved same-system endpoints and compatible directions/sections; literal 0.001 square-metre section difference and 0.25 metre endpoint gap come from the supplied records. These assertions do not independently solve continuous run clearance or discipline performance.
   * @evidence contracts/development/common.md#meaningful-documentation Checks that service runs join distinct, compatible ports and reach both fittings. Exercises reversed and bidirectional ports, optional sections, malformed routes and a measured gap at a displaced endpoint.
   */
  test("what a run is allowed to be: two real ports on its own system, joined the way the medium actually travels, along a line that starts and ends where it says", (): void => {
    const clean: IAutoMovieServiceNetwork = serviceNetwork();

    const foreignSystem: IAutoMovieConstraintValidation = refuse(
      withSegment(
        clean,
        "cold-run",
        (run: IAutoMovieServiceSegment): IAutoMovieServiceSegment => ({
          ...run,
          system: "steam",
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "system",
          (): boolean =>
            hasViolation(foreignSystem, "type", "$input.segments[0].system"),
        ],
        [
          "from",
          (): boolean =>
            hasViolation(foreignSystem, "type", "$input.segments[0].from"),
        ],
        [
          "to",
          (): boolean =>
            hasViolation(foreignSystem, "type", "$input.segments[0].to"),
        ],
        [
          "valveOrphaned",
          (): boolean => hasViolation(foreignSystem, "type", "$input.nodes[8]"),
        ],
        [
          "basinOrphaned",
          (): boolean => hasViolation(foreignSystem, "type", "$input.nodes[9]"),
        ],
        ["exactly", (): boolean => violationCount(foreignSystem) === 5],
      ]), {
        system: true,
        from: true,
        to: true,
        valveOrphaned: true,
        basinOrphaned: true,
        exactly: true,
      }, "a run on an unknown system takes its ports down with it");

    const ghostPorts: IAutoMovieConstraintValidation = refuse(
      withSegment(
        clean,
        "cold-run",
        (run: IAutoMovieServiceSegment): IAutoMovieServiceSegment => ({
          ...run,
          from: "ghost",
          to: "phantom",
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "from",
          (): boolean =>
            hasViolation(ghostPorts, "type", "$input.segments[0].from"),
        ],
        [
          "to",
          (): boolean =>
            hasViolation(ghostPorts, "type", "$input.segments[0].to"),
        ],
        [
          "emitterStub",
          (): boolean =>
            hasViolation(ghostPorts, "type", "$input.nodes[0].ports[0]"),
        ],
        [
          "consumerStub",
          (): boolean =>
            hasViolation(ghostPorts, "type", "$input.nodes[8].ports[0]"),
        ],
      ]), { from: true, to: true, emitterStub: true, consumerStub: true }, "ports that do not resolve are refused, and their fittings become stubs");

    const loop: IAutoMovieConstraintValidation = refuse(
      withSegment(
        clean,
        "cold-run",
        (run: IAutoMovieServiceSegment): IAutoMovieServiceSegment => ({
          ...run,
          to: "cold-main-out",
        }),
      ),
    );
    const foreignPort: IAutoMovieConstraintValidation = refuse(
      withSegment(
        clean,
        "cold-branch",
        (run: IAutoMovieServiceSegment): IAutoMovieServiceSegment => ({
          ...run,
          to: "basin-hot",
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "loop",
          (): boolean => hasViolation(loop, "type", "$input.segments[0].to"),
        ],
        [
          "foreign",
          (): boolean =>
            hasViolation(foreignPort, "type", "$input.segments[1].to"),
        ],
      ]), { loop: true, foreign: true }, "a run joins two different ports of its own system");

    const reversedEmitter: IAutoMovieConstraintValidation = refuse(
      withPort(
        clean,
        "cold-main-out",
        (entry: IAutoMovieServicePort): IAutoMovieServicePort => ({
          ...entry,
          direction: "in",
        }),
      ),
    );
    const reversedConsumer: IAutoMovieConstraintValidation = refuse(
      withPort(
        clean,
        "bath-valve-in",
        (entry: IAutoMovieServicePort): IAutoMovieServicePort => ({
          ...entry,
          direction: "out",
        }),
      ),
    );
    const ringTap: IAutoMovieConstraintValidation = refuse(
      withPort(
        clean,
        "bath-valve-in",
        (entry: IAutoMovieServicePort): IAutoMovieServicePort => ({
          ...entry,
          direction: "bidirectional",
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "emitter",
          (): boolean =>
            hasViolation(reversedEmitter, "type", "$input.segments[0].from"),
        ],
        [
          "rootToo",
          (): boolean =>
            hasViolation(reversedEmitter, "type", "$input.systems[0].root"),
        ],
        [
          "consumer",
          (): boolean =>
            hasViolation(reversedConsumer, "type", "$input.segments[0].to") &&
            violationCount(reversedConsumer) === 1,
        ],
        ["bidirectional", (): boolean => ringTap.success === true],
      ]), { emitter: true, rootToo: true, consumer: true, bidirectional: true }, "a run leaves an emitter and arrives at a consumer, and a ring tap is both");

    const section: IAutoMovieConstraintValidation = refuse(
      withSegment(
        clean,
        "cold-run",
        (run: IAutoMovieServiceSegment): IAutoMovieServiceSegment => ({
          ...run,
          section: 0.003,
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "refused",
          (): boolean =>
            hasViolation(section, "range", "$input.segments[0].section"),
        ],
        ["bothEnds", (): boolean => violationCount(section) === 2],
        [
          "difference",
          (): boolean =>
            section.success === false &&
            section.errors.every(
              (item: IAutoMovieConstraintViolation): boolean =>
                nclose(item.overshoot ?? -1, 0.001, 1e-12),
            ),
        ],
        [
          "sectionlessPortImposesNothing",
          (): boolean =>
            clean.nodes[9]!.ports[3]!.section === null && refuse().success,
        ],
      ]), {
        refused: true,
        bothEnds: true,
        difference: true,
        sectionlessPortImposesNothing: true,
      }, "a run's section answers to every port that states one");

    const empty: IAutoMovieConstraintValidation = refuse(
      withSegment(
        clean,
        "cold-run",
        (run: IAutoMovieServiceSegment): IAutoMovieServiceSegment => ({
          ...run,
          route: [],
        }),
      ),
    );
    const single: IAutoMovieConstraintValidation = refuse(
      withSegment(
        clean,
        "cold-run",
        (run: IAutoMovieServiceSegment): IAutoMovieServiceSegment => ({
          ...run,
          route: [{ x: 8, y: 2.5, z: 1 }],
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "empty",
          (): boolean =>
            hasViolation(empty, "range", "$input.segments[0].route") &&
            violationCount(empty) === 1,
        ],
        [
          "singleLength",
          (): boolean =>
            hasViolation(single, "range", "$input.segments[0].route"),
        ],
        [
          "singleGap",
          (): boolean =>
            hasViolation(single, "range", "$input.segments[0].route[0]"),
        ],
        ["singleExactly", (): boolean => violationCount(single) === 2],
      ]), {
        empty: true,
        singleLength: true,
        singleGap: true,
        singleExactly: true,
      }, "a route needs two points before it can be a line at all");

    const repeated: IAutoMovieConstraintValidation = refuse(
      withSegment(
        clean,
        "cold-run",
        (run: IAutoMovieServiceSegment): IAutoMovieServiceSegment => ({
          ...run,
          route: [
            { x: 8, y: 2.5, z: 1 },
            { x: 8, y: 2.5, z: 1 },
            { x: 3.5, y: 2.5, z: 1 },
          ],
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "repeated",
          (): boolean =>
            hasViolation(repeated, "range", "$input.segments[0].route[1]") &&
            violationCount(repeated) === 1,
        ],
      ]), { repeated: true }, "repeated route points are refused where they stand");

    const shapeless: IAutoMovieConstraintValidation = refuse(
      withSegment(
        clean,
        "cold-run",
        (run: IAutoMovieServiceSegment): IAutoMovieServiceSegment => ({
          ...run,
          radius: 0,
          section: 0,
        }),
      ),
    );
    const drifted: IAutoMovieConstraintValidation = refuse(
      withSegment(
        clean,
        "cold-run",
        (run: IAutoMovieServiceSegment): IAutoMovieServiceSegment => ({
          ...run,
          route: [
            { x: 8, y: 2.5, z: 1 },
            { x: 3.5, y: 2.5, z: 1.25 },
          ],
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "radius",
          (): boolean =>
            hasViolation(shapeless, "range", "$input.segments[0].radius"),
        ],
        [
          "section",
          (): boolean =>
            hasViolation(shapeless, "range", "$input.segments[0].section"),
        ],
        [
          "gap",
          (): boolean =>
            hasViolation(drifted, "range", "$input.segments[0].route[1]"),
        ],
        [
          "gapMeasured",
          (): boolean =>
            drifted.success === false &&
            drifted.errors.some(
              (item: IAutoMovieConstraintViolation): boolean =>
                nclose(item.overshoot ?? -1, 0.25, 1e-12),
            ),
        ],
      ]), { radius: true, section: true, gap: true, gapMeasured: true }, "a run states a real radius and section, and ends where it says it does");
  });
});

describe("AutoMovieEngineService.validateWetZones drainage", (): void => {
  const environment: IAutoMovieBuiltEnvironment = serviceEnvironment();

  function refuse(
    network: IAutoMovieServiceNetwork = serviceNetwork(),
  ): IAutoMovieConstraintValidation {
    return AutoMovieEngineService.validateWetZones({ network, environment });
  }

  /** A lattice over the bath floor: four columns of `x`, five rows of `z`. */
  function bathFloor(
    overrides: Partial<IAutoMovieFluidDomain> = {},
  ): IAutoMovieFluidDomain {
    const bed: number[] = new Array(20).fill(0);
    bed[14] = 0.125;
    return {
      version: 1,
      id: "bath-floor",
      units: "meter",
      grid: {
        columns: 4,
        rows: 5,
        cellX: 1,
        cellZ: 1,
        origin: { x: 0, y: 0, z: 0 },
      },
      solver: {
        fixedStepDuration: 0.0625,
        gravity: 8,
        drag: 0,
        dryDepth: 0,
        referenceDepth: 0.5,
        maxSteps: 1000,
      },
      boundaries: { xMin: "wall", xMax: "wall", zMin: "wall", zMax: "wall" },
      bed,
      depth: new Array(20).fill(0),
      solid: new Array(20).fill(false),
      sources: [
        { id: "rain", column: 0, row: 0, flowRate: 0.001, start: 0, end: null },
      ],
      drains: [],
      sprays: [],
      ...overrides,
    };
  }

  /**
   * A wet room is a claim about where the water goes, and the claim is checked
   * against the two records that already know: the architecture and the network.
   *
   * A membrane is not a material here, it is a set of boundary ids, and a drain
   * is not a fitting model, it is a node that really carries an outgoing waste
   * port. That is what lets the zone be checked at all — it owns no geometry, so
   * it cannot quietly disagree with the room it covers or the pipe it falls to.
   * What it adds is the four obligations neither record states alone: cover the
   * declared enclosing boundaries, declare each handover to a drier region, state
   * positive slope, and cite something that declares waste discharge.
   *
   * The lowering is the other half. Rather than inventing a weaker account of
   * moving water inside the building record, the zone's supply ports become an
   * independent shallow-water domain's declared sources and its gullies become
   * that domain's declared drains, at the lattice cells they stand over. A floor
   * gully's sill is the bed of its own cell, which is what a floor gully is.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls wet-zone admission and drainage lowering. Located identity, reference, coverage and drain findings exercise admission, including one finding per negative scalar in dry and wet grades. Emitted sources and drains expose hydraulic projection.
   * @evidence contracts/development/testing.md#independent-expectations Authored room boundaries and grade order define diagnostic paths/counts; floor(x), floor(z) give valve (3,1), basin (1,1), gully (2,3), authored rates .0002/.0006 and bed .125 provide numerical expectations through nclose. Success allows warnings, grade comparison checks ids only, and lattice preservation checks only the original weak grid-identity-or-four-columns condition.
   *
   * Scenarios:
   *
   * 1. The fixture's wet room and damp plant room validate successfully together.
   * 2. Identity and scalar checks refuse duplicate zones and negative values.
   *    Each negative scalar has one finding in a dry or tanked zone. One space
   *    carries at most one zone.
   * 3. A zone on a space that does not resolve stops there rather than reporting
   *    every obligation it could not evaluate.
   * 4. Unknown, duplicate and foreign membrane citations are refused, as is a
   *    threshold outside the zone's own space.
   * 5. A tanked zone must cover every boundary of its space; the uncovered one is
   *    named.
   * 6. Every handover to a drier region must be declared; two regions of the same
   *    grade need no threshold, which a zone lowered to `dry` proves.
   * 7. The grades are ordered rather than merely tanked-or-not: an `immersed` basin
   *    takes the same obligations a `wet` room does, and still hands over to a
   *    `wet` neighbour — the pair a binary reading would call equal — while the
   *    drier side of that same boundary owes no threshold toward the wetter side.
   * 8. A tanked zone must declare positive slope and at least one drain.
   * 9. A drain must resolve, stand in the zone's space, and carry an outgoing waste
   *    port; a duplicate is refused.
   * 10. The lowering composes into a valid fluid domain: authored inflows first, then
   *     one source per supply port in the room and one drain per gully, at the
   *     cells they stand over, with the gully's own bed as its sill. The grade is
   *     a waterproofing statement and not a hydraulic one, so an `immersed` basin
   *     lowers to the same ordered source/drain ids as the `wet` room.
   * 11. It refuses rather than repairs: an unknown zone, an unknown drain node, a
   *     node off the lattice on either side, and a derived
   *     id that would shadow an authored source or drain.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Membrane, threshold and drain obligations depend on grade. Negative and nonfinite scalars exercise distinct format findings. Fluid source and gully placement check cell mapping, order, copied flow and bad references.
   */
  test("A wet room is a claim about where the water goes, and the claim is checked against the two records that already know: the architecture and the network", (): void => {
    const clean: IAutoMovieServiceNetwork = serviceNetwork();

    assert.deepEqual(refuse().success, true, "the fixture's zones validate clean");

    const identity: IAutoMovieConstraintValidation = refuse({
      ...clean,
      zones: [
        ...clean.zones,
        {
          ...clean.zones[0]!,
          space: "hall",
          upturn: -1,
        },
        {
          ...clean.zones[0]!,
          id: "cellar-zone",
          space: "hall",
          grade: "damp",
          membrane: [],
          thresholds: [],
          drains: [],
          slope: -1,
        },
      ],
    });
    assert.deepEqual(namedFacts([
        ["duplicate", () => hasViolation(identity, "type", "$input.zones[2].id")],
        [
          "negativeUpturn",
          () => hasViolation(identity, "range", "$input.zones[2].upturn"),
        ],
        [
          "negativeSlope",
          () => hasViolation(identity, "range", "$input.zones[3].slope"),
        ],
        [
          "oneZonePerSpace",
          () =>
            identity.success === false &&
            identity.errors.some(
              (item: IAutoMovieConstraintViolation): boolean =>
                item.path === "$input.zones[3].space" &&
                item.expected.includes('already carries wet zone "bath-zone"'),
            ),
        ],
      ]), {
        duplicate: true,
        negativeUpturn: true,
        negativeSlope: true,
        oneZonePerSpace: true,
      }, "identity and the two ratios are each checked");
    for (const grade of ["dry", "wet"] as const)
      for (const scalar of [-1]) {
        const invalid: IAutoMovieConstraintValidation = refuse(
          withZone(
            clean,
            "bath-zone",
            (zone: IAutoMovieWetZone): IAutoMovieWetZone => ({
              ...zone,
              grade,
              upturn: scalar,
              slope: scalar,
            }),
          ),
        );
        const at: string[] =
          invalid.success === true
            ? []
            : invalid.errors
                .filter(
                  (item: IAutoMovieConstraintViolation): boolean =>
                    item.kind === "range" &&
                    (item.path === "$input.zones[0].upturn" ||
                      item.path === "$input.zones[0].slope"),
                )
                .map((item: IAutoMovieConstraintViolation): string => item.path);
        assert.deepEqual(at, ["$input.zones[0].upturn", "$input.zones[0].slope"], `${grade} zone locates each malformed scalar once at ${scalar}`);
      }

    const nowhere: IAutoMovieConstraintValidation = refuse(
      withZone(
        clean,
        "bath-zone",
        (zone: IAutoMovieWetZone): IAutoMovieWetZone => ({
          ...zone,
          space: "attic",
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        ["space", () => hasViolation(nowhere, "type", "$input.zones[0].space")],
        ["alone", () => violationCount(nowhere) === 1],
      ]), { space: true, alone: true }, "a zone on a space that does not resolve stops there");

    const citations: IAutoMovieConstraintValidation = refuse(
      withZone(
        clean,
        "bath-zone",
        (zone: IAutoMovieWetZone): IAutoMovieWetZone => ({
          ...zone,
          membrane: [
            "ghost",
            "bath-hall",
            "bath-hall",
            "bath-shell",
            "hall-plant",
          ],
          thresholds: ["bath-hall", "plant-shell"],
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "unknown",
          () => hasViolation(citations, "type", "$input.zones[0].membrane[0]"),
        ],
        [
          "repeated",
          () => hasViolation(citations, "type", "$input.zones[0].membrane[2]"),
        ],
        [
          "foreign",
          () => hasViolation(citations, "type", "$input.zones[0].membrane[4]"),
        ],
        [
          "thresholdForeign",
          () => hasViolation(citations, "type", "$input.zones[0].thresholds[1]"),
        ],
      ]), {
        unknown: true,
        repeated: true,
        foreign: true,
        thresholdForeign: true,
      }, "membrane and threshold citations must resolve, not repeat, and bound the space");

    const uncovered: IAutoMovieConstraintValidation = refuse(
      withZone(
        clean,
        "bath-zone",
        (zone: IAutoMovieWetZone): IAutoMovieWetZone => ({
          ...zone,
          membrane: ["bath-hall"],
        }),
      ),
    );
    const unbridged: IAutoMovieConstraintValidation = refuse(
      withZone(
        clean,
        "bath-zone",
        (zone: IAutoMovieWetZone): IAutoMovieWetZone => ({
          ...zone,
          thresholds: [],
        }),
      ),
    );
    const evenGrade: IAutoMovieConstraintValidation = refuse(
      withZone(
        clean,
        "plant-zone",
        (zone: IAutoMovieWetZone): IAutoMovieWetZone => ({
          ...zone,
          grade: "dry",
          thresholds: [],
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "uncovered",
          () =>
            hasViolation(uncovered, "coverage", "$input.zones[0].membrane") &&
            uncovered.success === false &&
            uncovered.errors.some(
              (item: IAutoMovieConstraintViolation): boolean =>
                item.expected.includes('"bath-shell" is uncovered'),
            ),
        ],
        ["uncoveredAlone", () => violationCount(uncovered) === 1],
        [
          "unbridged",
          () =>
            hasViolation(unbridged, "coverage", "$input.zones[0].thresholds") &&
            violationCount(unbridged) === 1,
        ],
        ["evenGrade", () => evenGrade.success === true],
      ]), {
        uncovered: true,
        uncoveredAlone: true,
        unbridged: true,
        evenGrade: true,
      }, "a tanked room is covered everywhere and declares every handover");

    const basin: IAutoMovieServiceNetwork = withZone(
      clean,
      "bath-zone",
      (zone: IAutoMovieWetZone): IAutoMovieWetZone => ({
        ...zone,
        grade: "immersed",
      }),
    );
    const tiered: IAutoMovieConstraintValidation = refuse({
      ...clean,
      zones: [
        { ...basin.zones[0]!, thresholds: [] },
        wetZone({
          id: "hall-zone",
          space: "hall",
          grade: "wet",
          membrane: ["bath-hall", "hall-plant"],
          upturn: 0.1,
          slope: 0.01,
          thresholds: ["hall-plant"],
        }),
        clean.zones[1]!,
      ],
    });
    assert.deepEqual(namedFacts([
        ["immersedTakesTheSameObligations", () => refuse(basin).success === true],
        [
          "immersedHandsOverToWet",
          () =>
            tiered.success === false &&
            tiered.errors.some(
              (item: IAutoMovieConstraintViolation): boolean =>
                item.path === "$input.zones[0].thresholds" &&
                item.expected.includes(
                  'boundary "bath-hall" hands a "immersed" zone over to drier space "hall"',
                ),
            ),
        ],
        [
          "theWetterSideOwesNothingThere",
          () =>
            tiered.success === false &&
            tiered.errors.every(
              (item: IAutoMovieConstraintViolation): boolean =>
                item.path !== "$input.zones[1].thresholds",
            ),
        ],
        [
          "andTheHallStillOwesItsOwnDrain",
          () => hasViolation(tiered, "coverage", "$input.zones[1].drains"),
        ],
        ["exactly", () => violationCount(tiered) === 2],
      ]), {
        immersedTakesTheSameObligations: true,
        immersedHandsOverToWet: true,
        theWetterSideOwesNothingThere: true,
        andTheHallStillOwesItsOwnDrain: true,
        exactly: true,
      }, "the grades are an order, not a pair of buckets");

    const flat: IAutoMovieConstraintValidation = refuse(
      withZone(
        clean,
        "bath-zone",
        (zone: IAutoMovieWetZone): IAutoMovieWetZone => ({
          ...zone,
          slope: 0,
          drains: [],
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "drains",
          () => hasViolation(flat, "coverage", "$input.zones[0].drains"),
        ],
        ["slope", () => hasViolation(flat, "range", "$input.zones[0].slope")],
        ["exactly", () => violationCount(flat) === 2],
      ]), { drains: true, slope: true, exactly: true }, "a tanked room must fall, and must fall to something");

    const drains: IAutoMovieConstraintValidation = refuse(
      withZone(
        clean,
        "bath-zone",
        (zone: IAutoMovieWetZone): IAutoMovieWetZone => ({
          ...zone,
          drains: [
            "ghost",
            "hall-diffuser",
            "bath-valve",
            "floor-gully",
            "floor-gully",
          ],
        }),
      ),
    );
    assert.deepEqual(namedFacts([
        [
          "unknown",
          () => hasViolation(drains, "type", "$input.zones[0].drains[0]"),
        ],
        [
          "elsewhere",
          () =>
            drains.success === false &&
            drains.errors.some(
              (item: IAutoMovieConstraintViolation): boolean =>
                item.path === "$input.zones[0].drains[1]" &&
                item.expected.includes('stands in space "hall"'),
            ),
        ],
        [
          "noWastePort",
          () =>
            drains.success === false &&
            drains.errors.some(
              (item: IAutoMovieConstraintViolation): boolean =>
                item.path === "$input.zones[0].drains[2]" &&
                item.expected.includes("carries no outgoing waste-water port"),
            ),
        ],
        [
          "repeated",
          () => hasViolation(drains, "type", "$input.zones[0].drains[4]"),
        ],
      ]), { unknown: true, elsewhere: true, noWastePort: true, repeated: true }, "a drain must exist, stand in the room, and really discharge");
    {
        const strandedDrain: IAutoMovieConstraintValidation = refuse(
          withPort(
            clean,
            "gully-waste",
            (entry: IAutoMovieServicePort): IAutoMovieServicePort => ({
              ...entry,
              system: "no-such-system",
            }),
          ),
        );
        assert.deepEqual(namedFacts([
            ["refused", () => strandedDrain.success === false],
            [
              "atDrain",
              () =>
                // The `success` comparison is restated only to narrow the union
                // inside this closure.
                strandedDrain.success === false &&
                strandedDrain.errors.some(
                  (item: IAutoMovieConstraintViolation): boolean =>
                    item.path === "$input.zones[0].drains[0]" &&
                    item.expected.includes("carries no outgoing waste-water port"),
                ),
            ],
          ]), { refused: true, atDrain: true }, "a gully whose waste port names no system discharges into nothing");
        const result: IAutoMovieLowerWetZoneDrainage.IResult = AutoMovieEngineService.lowerWetZoneDrainage(
          {
            network: clean,
            zone: "bath-zone",
            domain: bathFloor(),
          },
        );
        assert.equal(result.success, true);
        const lowered: IAutoMovieFluidDomain = result.value;
        assert.deepEqual(namedFacts([
            [
              "sourceIds",
              () =>
                lowered.sources
                  .map(
                    (entry: IAutoMovieFluidDomain["sources"][number]): string =>
                      entry.id,
                  )
                  .join() ===
                "rain,bath-zone/bath-valve-in,bath-zone/basin-cold,bath-zone/basin-hot",
            ],
            [
              "valveCell",
              () => lowered.sources[1]!.column === 3 && lowered.sources[1]!.row === 1,
            ],
            [
              "basinCell",
              () => lowered.sources[2]!.column === 1 && lowered.sources[2]!.row === 1,
            ],
            ["supplyRate", () => nclose(lowered.sources[2]!.flowRate, 0.0002, 1e-15)],
            [
              "drainIds",
              () =>
                lowered.drains
                  .map(
                    (entry: IAutoMovieFluidDomain["drains"][number]): string =>
                      entry.id,
                  )
                  .join() === "bath-zone/gully-waste",
            ],
            [
              "drainCell",
              () => lowered.drains[0]!.column === 2 && lowered.drains[0]!.row === 3,
            ],
            ["drainRate", () => nclose(lowered.drains[0]!.flowRate, 0.0006, 1e-15)],
            ["sill", () => nclose(lowered.drains[0]!.sillLevel, 0.125, 1e-15)],
            ["opensAtOnce", () => nclose(lowered.drains[0]!.start, 0, 0)],
            ["neverCloses", () => lowered.drains[0]!.end === null],
            ["stillValid", () => AutoMovieEngineFluid.validateFluidDomain({ domain: lowered }).success],
            [
              "latticeUntouched",
              () => lowered.grid === bathFloor().grid || lowered.grid.columns === 4,
            ],
            [
              "gradeIsNotHydraulic",
              () => {
                const deeperResult: IAutoMovieLowerWetZoneDrainage.IResult = AutoMovieEngineService.lowerWetZoneDrainage({
                  network: basin,
                  zone: "bath-zone",
                  domain: bathFloor(),
                });
                assert.equal(deeperResult.success, true);
                const deeper: IAutoMovieFluidDomain = deeperResult.value;
                return (
                  deeper.sources
                    .map(
                      (entry: IAutoMovieFluidDomain["sources"][number]): string =>
                        entry.id,
                    )
                    .join() ===
                    lowered.sources
                      .map(
                        (entry: IAutoMovieFluidDomain["sources"][number]): string =>
                          entry.id,
                      )
                      .join() &&
                  deeper.drains
                    .map(
                      (entry: IAutoMovieFluidDomain["drains"][number]): string =>
                        entry.id,
                    )
                    .join() ===
                    lowered.drains
                      .map(
                        (entry: IAutoMovieFluidDomain["drains"][number]): string =>
                          entry.id,
                      )
                      .join()
                );
              },
            ],
          ]), {
            sourceIds: true,
            valveCell: true,
            basinCell: true,
            supplyRate: true,
            drainIds: true,
            drainCell: true,
            drainRate: true,
            sill: true,
            opensAtOnce: true,
            neverCloses: true,
            stillValid: true,
            latticeUntouched: true,
            gradeIsNotHydraulic: true,
          }, "the room's plumbing becomes an independent domain's own sources and drains");
        const strandedSupply: IAutoMovieLowerWetZoneDrainage.IResult = AutoMovieEngineService.lowerWetZoneDrainage(
          {
            network: withPort(
              clean,
              "basin-cold",
              (entry: IAutoMovieServicePort): IAutoMovieServicePort => ({
                ...entry,
                system: "no-such-system",
              }),
            ),
            zone: "bath-zone",
            domain: bathFloor(),
          },
        );
        assert.equal(strandedSupply.success, true);
        assert.deepEqual(strandedSupply.value.sources
            .map(
              (entry: IAutoMovieFluidDomain["sources"][number]): string => entry.id,
            )
            .join(), "rain,bath-zone/bath-valve-in,bath-zone/basin-hot", "a supply port naming no system delivers nothing the domain can count");
        assert.deepEqual(namedFacts([
            [
              "unknownZone",
              () =>
                hasDrainageRefusal(
                    AutoMovieEngineService.lowerWetZoneDrainage({
                      network: clean,
                      zone: "no-such-zone",
                      domain: bathFloor(),
                    }),
                  "$input.zone",
                  /has no wet zone "no-such-zone"/,
                ),
            ],
            [
              "unknownDrain",
              () =>
                hasDrainageRefusal(
                    AutoMovieEngineService.lowerWetZoneDrainage({
                      network: withZone(
                        clean,
                        "bath-zone",
                        (zone: IAutoMovieWetZone): IAutoMovieWetZone => ({
                          ...zone,
                          drains: ["ghost"],
                        }),
                      ),
                      zone: "bath-zone",
                      domain: bathFloor(),
                    }),
                  "$input.network.zones[",
                  /cites drain node "ghost"/,
                ),
            ],
            [
              "pastLattice",
              () =>
                hasDrainageRefusal(
                    AutoMovieEngineService.lowerWetZoneDrainage({
                      network: clean,
                      zone: "bath-zone",
                      domain: bathFloor({
                        grid: {
                          columns: 1,
                          rows: 1,
                          cellX: 1,
                          cellZ: 1,
                          origin: { x: 0, y: 0, z: 0 },
                        },
                      }),
                    }),
                  "$input.network.nodes[",
                  /node "bath-valve" stands off the lattice/,
                ),
            ],
            [
              "beforeLattice",
              () =>
                hasDrainageRefusal(
                    AutoMovieEngineService.lowerWetZoneDrainage({
                      network: clean,
                      zone: "bath-zone",
                      domain: bathFloor({
                        grid: {
                          columns: 4,
                          rows: 5,
                          cellX: 1,
                          cellZ: 1,
                          origin: { x: 5, y: 0, z: 5 },
                        },
                      }),
                    }),
                  "$input.network.nodes[",
                  /stands off the lattice/,
                ),
            ],
            [
              "sourceCollision",
              () =>
                hasDrainageRefusal(
                    AutoMovieEngineService.lowerWetZoneDrainage({
                      network: clean,
                      zone: "bath-zone",
                      domain: bathFloor({
                        sources: [
                          {
                            id: "bath-zone/basin-cold",
                            column: 0,
                            row: 0,
                            flowRate: 0,
                            start: 0,
                            end: null,
                          },
                        ],
                      }),
                    }),
                  "$input.domain.sources[0].id",
                  /already declares a source named "bath-zone\/basin-cold"/,
                ),
            ],
            [
              "drainCollision",
              () =>
                hasDrainageRefusal(
                    AutoMovieEngineService.lowerWetZoneDrainage({
                      network: clean,
                      zone: "bath-zone",
                      domain: bathFloor({
                        drains: [
                          {
                            id: "bath-zone/gully-waste",
                            column: 0,
                            row: 0,
                            flowRate: 0,
                            sillLevel: 0,
                            start: 0,
                            end: null,
                          },
                        ],
                      }),
                    }),
                  "$input.domain.drains[0].id",
                  /already declares a drain named "bath-zone\/gully-waste"/,
                ),
            ],
          ]), {
            unknownZone: true,
            unknownDrain: true,
            pastLattice: true,
            beforeLattice: true,
            sourceCollision: true,
            drainCollision: true,
          }, "the lowering refuses what it cannot honestly place");
    }
  });
});

function hasDrainageRefusal(
  result: IAutoMovieLowerWetZoneDrainage.IResult,
  path: string,
  reason: RegExp,
): boolean {
  return result.success === false && result.value === null && result.errors.some(
    (error): boolean => error.path.startsWith(path) && reason.test(error.reason),
  );
}

describe("AutoMovieEngineService.lowerWetZoneDrainage supply units", (): void => {
  /**
   * Wet-zone supplies require volumetric demand before lowering into fluid
   * sources.
   *
   * Scenarios:
   *
   * 1. Nonvolumetric system units, port units or both reject for each supported
   *    incompatible unit.
   * 2. Volumetric cold-water and other media retain their declared positive or zero
   *    demand.
   * 3. Ports outside the selected room, outgoing ports and nonplumbing systems
   *    remain unselected.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Checks wet-zone source lowering for positive and zero volumetric demand. Exercises independently incompatible system and port units and skips outgoing ports, other rooms and nonplumbing systems.
   * @evidence contracts/development/testing.md#independent-expectations A fluid source measures cubic metres per second; the other four supported service units cannot be copied into that quantity. A node at half a metre on a one-metre single-cell grid belongs to cell zero, and lowering must preserve the authored demand without conversion. Zero tolerance checks copied values rather than a fluid simulation.
   */
  test("Wet-zone supplies require volumetric demand before lowering into fluid sources", (): void => {
    const domain: IAutoMovieFluidDomain = {
      version: 1,
      id: "unit-floor",
      units: "meter",
      grid: {
        columns: 1,
        rows: 1,
        cellX: 1,
        cellZ: 1,
        origin: { x: 0, y: 0, z: 0 },
      },
      solver: {
        fixedStepDuration: 0.0625,
        gravity: 8,
        drag: 0,
        dryDepth: 0,
        referenceDepth: 0.5,
        maxSteps: 100,
      },
      boundaries: { xMin: "wall", xMax: "wall", zMin: "wall", zMax: "wall" },
      bed: [0],
      depth: [0],
      solid: [false],
      sources: [
        {
          id: "authored",
          column: 0,
          row: 0,
          flowRate: 0.001,
          start: 0,
          end: null,
        },
      ],
      drains: [],
      sprays: [],
    };

    /**
     * Isolate the supply projection while preserving the shared service record
     * defaults.
     */
    function lower(
      supply: IAutoMovieServiceSystem,
      inlet: IAutoMovieServicePort,
      placement: Partial<IAutoMovieServiceNode> = {},
    ): IAutoMovieLowerWetZoneDrainage.IResult {
      return AutoMovieEngineService.lowerWetZoneDrainage({
        network: serviceNetwork({
          systems: [supply],
          nodes: [
            node({
              position: { x: 0.5, y: 0, z: 0.5 },
              ports: [inlet],
              ...placement,
            }),
          ],
          segments: [],
          penetrations: [],
          zones: [wetZone()],
        }),
        zone: "zone",
        domain,
      });
    }
    const incompatible: AutoMovieServiceUnit[] = [
      "watt",
      "ampere",
      "bit-per-second",
      "dimensionless",
    ];
    const failures: string[] = [];

    for (const unit of incompatible)
      for (const changed of ["system", "port", "both"] as const) {
        const result: IAutoMovieLowerWetZoneDrainage.IResult = lower(
          system({
            medium: "other",
            unit: changed === "port" ? "cubic-meter-per-second" : unit,
          }),
          port({
            medium: "other",
            unit: changed === "system" ? "cubic-meter-per-second" : unit,
            demand: 0.002,
          }),
        );
        const reason: RegExp = /inlet "port" requires cubic-meter-per-second demand/;
        if (
          (changed !== "port" && !hasDrainageRefusal(result, "$input.network.systems[0].unit", reason)) ||
          (changed !== "system" && !hasDrainageRefusal(result, "$input.network.nodes[0].ports[0].unit", reason))
        )
          failures.push(`${changed} unit ${unit} was admitted`);
      }

    for (const medium of ["cold-water", "other"] as const)
      for (const demand of [0, 0.002]) {
        try {
          const result: IAutoMovieLowerWetZoneDrainage.IResult = lower(
            system({ medium }),
            port({ medium, demand }),
          );
          assert.equal(result.success, true);
          const lowered: IAutoMovieFluidDomain = result.value;
          const source: IAutoMovieFluidDomain["sources"][number] | undefined =
            lowered.sources[1];
          if (
            lowered.sources.length !== 2 ||
            lowered.sources[0] !== domain.sources[0] ||
            source === undefined ||
            source.id !== "zone/port" ||
            source.column !== 0 ||
            source.row !== 0 ||
            !nclose(source.flowRate, demand, 0) ||
            !nclose(source.start, 0, 0) ||
            source.end !== null ||
            domain.sources.length !== 1
          )
            failures.push(`${medium} volumetric demand ${demand}`);
        } catch (error) {
          failures.push(`valid volumetric supply: ${String(error)}`);
        }
      }

    for (const excluded of ["room", "direction", "discipline"] as const) {
      try {
        const result: IAutoMovieLowerWetZoneDrainage.IResult = lower(
          system({
            discipline: excluded === "discipline" ? "electrical" : "plumbing",
            medium: "other",
            unit: "watt",
          }),
          port({
            medium: "other",
            unit: "watt",
            direction: excluded === "direction" ? "out" : "in",
          }),
          excluded === "room" ? { space: "another-room" } : {},
        );
        assert.equal(result.success, true);
        const lowered: IAutoMovieFluidDomain = result.value;
        if (
          lowered.sources.length !== 1 ||
          lowered.sources[0] !== domain.sources[0]
        )
          failures.push(`unselected ${excluded} produced a source`);
      } catch (error) {
        failures.push(`unselected ${excluded} refused: ${String(error)}`);
      }
    }

    assert.ok(failures.length === 0, `wet-zone supply units: ${failures.join("; ")}`);
  });
});

describe("AutoMovieEngineService network topology", (): void => {
  /**
   * Water, drainage, vent, power, air and fire suppression are one graph, and the
   * question that graph exists to answer is "does the root reach everything".
   *
   * A rendered bathhouse cannot distinguish a basin joined to a stack from a
   * basin joined to nothing, so the evidence has to come from the topology
   * instead. This case pins that a network authored across seven systems and five
   * disciplines validates as one object, that each system's reach is walked in
   * its own direction — forward from a supply main, backward into a drainage
   * stack, both ways on a ring — and that the derived schematic reports the same
   * graph with hand-checkable totals.
   *
   * The valve is the point where a design question and an operating question
   * separate. Shutting one must not fail validation, because a closed valve is
   * not a defect, and it must still isolate exactly what stands beyond it when
   * the caller asks the operating question.
   *
   * Scenarios:
   *
   * 1. The building itself validates as a building, and the multi-discipline network
   *    over it validates clean on both the graph and its wet zones, with no
   *    warnings riding along. A network held against a building that would not
   *    stand up proves nothing.
   * 2. Every system's reach is exactly the nodes carrying its ports, in declaration
   *    order, for all three flow directions.
   * 3. An undirected system reaches through a run in the direction opposite to the
   *    one it was authored in, which a `from-root` system does not.
   * 4. A shut valve remains admitted, is walked straight through by default,
   *    and isolates the basin when the operating question is asked.
   * 5. The same isolation is asked of a de-energised distribution panel, because an
   *    inline device is one record whatever it carries: a rule that only worked
   *    on water would be a plumbing special case wearing a general name.
   * 6. A system whose root does not resolve reaches nothing rather than reaching a
   *    name, and reach and schematic both refuse an unknown system id.
   * 7. The cold schematic reproduces the graph with hand-computed totals: three
   *    nodes, two edges, 8.6 m of run, 0.0002 m³/s of demand, nothing unreached.
   * 8. The waste schematic is read in its own direction: a stack reports the 0.001
   *    m³/s discharged into it, not the zero an inlet-shaped reading gives it.
   * 9. Structural and declared boundary-face checks are supported, while missing
   *    faces and each discipline's unsolved performance remain unsupported;
   *    removing every space volume withdraws placement and crossing support.
   *    The clash explanation specifies the entire shared-endpoint exemption.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Validates the building, service graph and wet zones, walks design and operating reach and reads schematic and support output. The support row exposes the complete scope of the shared-endpoint clash rule.
   * @evidence contracts/development/testing.md#independent-expectations Authored port/node/edge identities, directed graph reach and hand-summed 4.5+4.1 metre supply and 11 metre waste runs define expectations; demand totals use authored quantities and support labels describe represented checks, without establishing hydraulic/electrical performance or rendered installation.
   * @evidence contracts/development/common.md#meaningful-documentation Checks directed supply, drainage and undirected reach, including missing roots. Exercises closed valves and de-energized panels under design and operating queries, and verifies selected schematic totals and support labels.
   */
  test("Water, drainage, vent, power, air and fire suppression are one graph, and the question that graph exists to answer is \"does the root reach everything\"", (): void => {
    const environment: ReturnType<typeof serviceEnvironment> =
      serviceEnvironment();
    const network: ReturnType<typeof serviceNetwork> = serviceNetwork();

    assert.ok(validationHasNoWarnings(
        "service environment",
        AutoMovieEngineArchitecture.validateBuiltEnvironment({ environment }),
      ), "the building the network is checked against is itself a valid building");
    assert.ok(validationHasNoWarnings(
        "service network",
        AutoMovieEngineService.validateServiceNetwork({ network, environment }),
      ), "a seven-system network validates clean");
    assert.ok(validationHasNoWarnings(
        "wet zones",
        AutoMovieEngineService.validateWetZones({ network, environment }),
      ), "its wet zones validate clean");

    assert.deepEqual(Object.fromEntries(
        network.systems.map(
          (system: (typeof network.systems)[number]): [string, string[]] => [
            system.id,
            reached({
              network,
              system: system.id,
            }),
          ],
        ),
      ), {
        cold: ["cold-main", "bath-valve", "basin"],
        hot: ["hot-main", "basin"],
        waste: ["stack", "basin", "waste-tee", "floor-gully"],
        vent: ["vent-head", "basin"],
        lighting: ["panel", "bath-light"],
        air: ["ahu", "hall-diffuser"],
        fire: ["fire-main", "sprinkler-head"],
      }, "each system reaches exactly the nodes carrying its ports");

    const ring: typeof network = withSystem(
      network,
      "hot",
      (
        system: (typeof network.systems)[number],
      ): (typeof network.systems)[number] => ({
        ...system,
        flow: "undirected",
        root: "basin",
      }),
    );
    const backwards: typeof network = withSystem(
      network,
      "hot",
      (
        system: (typeof network.systems)[number],
      ): (typeof network.systems)[number] => ({
        ...system,
        root: "basin",
      }),
    );
    assert.deepEqual(namedFacts([
        [
          "ring",
          (): boolean =>
            reached({ network: ring, system: "hot" }).join() ===
            "hot-main,basin",
        ],
        [
          "directed",
          (): boolean =>
            reached({ network: backwards, system: "hot" }).join() ===
            "basin",
        ],
      ]), { ring: true, directed: true }, "an undirected system walks a run either way, a directed one does not");

    const shut: typeof network = withNode(
      network,
      "bath-valve",
      (node: (typeof network.nodes)[number]): (typeof network.nodes)[number] => ({
        ...node,
        state: { name: "closed", opening: 0 },
      }),
    );
    assert.deepEqual(namedFacts([
        [
          "stillValid",
          (): boolean =>
            AutoMovieEngineService.validateServiceNetwork({ network: shut, environment }).success,
        ],
        [
          "designReach",
          (): boolean =>
            reached({ network: shut, system: "cold" }).join() ===
            "cold-main,bath-valve,basin",
        ],
        [
          "operatingReach",
          (): boolean =>
            reached({
              network: shut,
              system: "cold",
              closedValvesBlock: true,
            }).join() === "cold-main,bath-valve",
        ],
        [
          "openValvePasses",
          (): boolean =>
            reached({
              network,
              system: "cold",
              closedValvesBlock: true,
            }).join() === "cold-main,bath-valve,basin",
        ],
      ]), {
        stillValid: true,
        designReach: true,
        operatingReach: true,
        openValvePasses: true,
      }, "a shut valve is a design fact by default and an isolation on request");

    const deEnergised: typeof network = withNode(
      network,
      "panel",
      (node: (typeof network.nodes)[number]): (typeof network.nodes)[number] => ({
        ...node,
        state: { name: "off", opening: 0 },
      }),
    );
    assert.deepEqual(namedFacts([
        [
          "stillValid",
          (): boolean =>
            AutoMovieEngineService.validateServiceNetwork({ network: deEnergised, environment }).success,
        ],
        [
          "designReach",
          (): boolean =>
            reached({
              network: deEnergised,
              system: "lighting",
            }).join() === "panel,bath-light",
        ],
        [
          "operatingReach",
          (): boolean =>
            reached({
              network: deEnergised,
              system: "lighting",
              closedValvesBlock: true,
            }).join() === "panel",
        ],
        [
          "liveCircuitPasses",
          (): boolean =>
            reached({
              network,
              system: "lighting",
              closedValvesBlock: true,
            }).join() === "panel,bath-light",
        ],
      ]), {
        stillValid: true,
        designReach: true,
        operatingReach: true,
        liveCircuitPasses: true,
      }, "a device isolates the same way whatever medium it holds back");

    const rootless: typeof network = withSystem(
      network,
      "cold",
      (
        system: (typeof network.systems)[number],
      ): (typeof network.systems)[number] => ({
        ...system,
        root: "no-such-node",
      }),
    );
    assert.deepEqual(
      AutoMovieEngineService.serviceSystemReach({ network: rootless, system: "cold" }),
      { success: true, value: [] },
      "an unresolved root reaches nothing",
    );
    const reachRefused = AutoMovieEngineService.serviceSystemReach({ network, system: "steam" });
    const schematicRefused = AutoMovieEngineService.serviceNetworkSchematic({ network, system: "steam" });
    assert.ok(!reachRefused.success && !schematicRefused.success);
    assert.equal(reachRefused.value, null);
    assert.equal(schematicRefused.value, null);
    assert.deepEqual(
      reachRefused.errors.map(({ kind, path, value, reason }) => [kind, path, value, reason]),
      [["type", "$service.system", "steam", `service network "${network.id}" has no system "steam"`]],
    );
    assert.deepEqual(schematicRefused.errors, reachRefused.errors);

    const schematic = readSchematic({ network, system: "cold" });
    assert.deepEqual(namedFacts([
        ["discipline", (): boolean => schematic.discipline === "plumbing"],
        ["unit", (): boolean => schematic.unit === "cubic-meter-per-second"],
        ["root", (): boolean => schematic.root === "cold-main"],
        [
          "nodes",
          (): boolean =>
            schematic.nodes
              .map((entry: (typeof schematic.nodes)[number]): string => entry.id)
              .join() === "cold-main,bath-valve,basin",
        ],
        [
          "plan",
          (): boolean =>
            nclose(schematic.nodes[0]!.x, 8, 0) &&
            nclose(schematic.nodes[0]!.y, 1, 0) &&
            schematic.nodes[0]!.kind === "source",
        ],
        [
          "edges",
          (): boolean =>
            schematic.edges
              .map((edge: (typeof schematic.edges)[number]): string => edge.id)
              .join() === "cold-run,cold-branch",
        ],
        [
          "endpoints",
          (): boolean =>
            schematic.edges[1]!.from === "bath-valve" &&
            schematic.edges[1]!.to === "basin",
        ],
        ["projected", (): boolean => schematic.edges[1]!.points.length === 3],
        [
          "runLength",
          (): boolean => nclose(schematic.edges[0]!.length, 4.5, 1e-12),
        ],
        [
          "branchLength",
          (): boolean => nclose(schematic.edges[1]!.length, 4.1, 1e-12),
        ],
        ["totalLength", (): boolean => nclose(schematic.totalLength, 8.6, 1e-12)],
        [
          "totalDemand",
          (): boolean => nclose(schematic.totalDemand, 0.0002, 1e-15),
        ],
        ["unreachable", (): boolean => schematic.unreachable.length === 0],
      ]), {
        discipline: true,
        unit: true,
        root: true,
        nodes: true,
        plan: true,
        edges: true,
        endpoints: true,
        projected: true,
        runLength: true,
        branchLength: true,
        totalLength: true,
        totalDemand: true,
        unreachable: true,
      }, "the cold schematic is the same graph in plan, with its own totals");

    const stack = readSchematic({
        network,
        system: "waste",
      });
    assert.deepEqual(namedFacts([
        [
          "nodes",
          (): boolean =>
            stack.nodes
              .map((entry: (typeof stack.nodes)[number]): string => entry.id)
              .join() === "stack,basin,waste-tee,floor-gully",
        ],
        [
          "edges",
          (): boolean =>
            stack.edges
              .map((edge: (typeof stack.edges)[number]): string => edge.id)
              .join() === "waste-basin,waste-gully,waste-main",
        ],
        ["totalLength", (): boolean => nclose(stack.totalLength, 11, 1e-12)],
        ["totalDemand", (): boolean => nclose(stack.totalDemand, 0.001, 1e-15)],
        ["unreachable", (): boolean => stack.unreachable.length === 0],
      ]), {
        nodes: true,
        edges: true,
        totalLength: true,
        totalDemand: true,
        unreachable: true,
      }, "a stack's schematic reports what discharges into it");

    const broken = readSchematic({
        network: {
          ...network,
          segments: network.segments.map(
            (
              entry: (typeof network.segments)[number],
            ): (typeof network.segments)[number] =>
              entry.id === "cold-run"
                ? { ...entry, from: "ghost", to: "phantom" }
                : entry,
          ),
        },
        system: "cold",
      });
    assert.deepEqual(namedFacts([
        ["from", (): boolean => broken.edges[0]!.from === "ghost"],
        ["to", (): boolean => broken.edges[0]!.to === "phantom"],
        [
          "orphaned",
          (): boolean => broken.unreachable.join() === "bath-valve,basin",
        ],
      ]), { from: true, to: true, orphaned: true }, "a schematic over a broken graph names the port it could not resolve");

    const support: ReturnType<typeof AutoMovieEngineService.serviceAnalysisSupport> =
      AutoMovieEngineService.serviceAnalysisSupport({ network, environment });
    assert.deepEqual(support.find((entry: (typeof support)[number]): boolean => entry.check === "segment-clash")?.reason, "runs are compared by radius-padded span boxes. Pairs sharing an endpoint node are exempt along their full routes", "the clash explanation names the full shared-endpoint exemption");
    assert.deepEqual(namedFacts([
        ["count", (): boolean => support.length === 13],
        [
          "structural",
          (): boolean =>
            support
              .filter(
                (entry: (typeof support)[number]): boolean =>
                  entry.status === "supported",
              )
              .map((entry: (typeof support)[number]): string => entry.check)
              .join() ===
            "port-connectivity,medium-direction-unit,segment-clash,maintenance-envelope,node-placement,boundary-penetration,penetration-on-boundary-face,waterproof-coverage",
        ],
        [
          "volumelessDropsBothPlacementAnswers",
          (): boolean =>
            AutoMovieEngineService.serviceAnalysisSupport({
              network,
              environment: {
                ...environment,
                spaces: environment.spaces.map(
                  (
                    space: (typeof environment.spaces)[number],
                  ): (typeof environment.spaces)[number] => ({
                    ...space,
                    cells: [],
                  }),
                ),
              },
            })
              .filter(
                (entry: (typeof support)[number]): boolean =>
                  entry.status === "unsupported",
              )
              .map((entry: (typeof support)[number]): string => entry.check)
              .join()
              .startsWith("node-placement,boundary-penetration"),
        ],
        [
          "boundaryFace",
          (): boolean =>
            support.some(
              (entry: (typeof support)[number]): boolean =>
                entry.check === "penetration-on-boundary-face" &&
                entry.status === "supported",
            ),
        ],
        [
          "facelessBoundaryDropsIt",
          (): boolean =>
            AutoMovieEngineService.serviceAnalysisSupport({
              network: {
                ...network,
                penetrations: network.penetrations.map(
                  (
                    sleeve: (typeof network.penetrations)[number],
                  ): (typeof network.penetrations)[number] =>
                    sleeve.id === "cold-bath-hall"
                      ? { ...sleeve, boundary: "bath-shell" }
                      : sleeve,
                ),
              },
              environment,
            }).some(
              (entry: (typeof support)[number]): boolean =>
                entry.check === "penetration-on-boundary-face" &&
                entry.status === "unsupported" &&
                entry.reason.includes('boundary "bath-shell" declares no face'),
            ),
        ],
        [
          "unresolvedBoundaryDropsItToo",
          (): boolean =>
            AutoMovieEngineService.serviceAnalysisSupport({
              network: {
                ...network,
                penetrations: network.penetrations.map(
                  (
                    sleeve: (typeof network.penetrations)[number],
                  ): (typeof network.penetrations)[number] =>
                    sleeve.id === "cold-bath-hall"
                      ? { ...sleeve, boundary: "nowhere" }
                      : sleeve,
                ),
              },
              environment,
            }).some(
              (entry: (typeof support)[number]): boolean =>
                entry.check === "penetration-on-boundary-face" &&
                entry.status === "unsupported" &&
                entry.reason.includes('boundary "nowhere" declares no face'),
            ),
        ],
        [
          "perDiscipline",
          (): boolean =>
            support
              .filter((entry: (typeof support)[number]): boolean =>
                entry.check.endsWith("-performance"),
              )
              .map((entry: (typeof support)[number]): string => entry.check)
              .join() ===
            "plumbing-performance,drainage-performance,electrical-performance,hvac-performance,fire-performance",
        ],
        [
          "noSolver",
          (): boolean =>
            support
              .filter((entry: (typeof support)[number]): boolean =>
                entry.check.endsWith("-performance"),
              )
              .every(
                (entry: (typeof support)[number]): boolean =>
                  entry.status === "unsupported",
              ),
        ],
      ]), {
        count: true,
        structural: true,
        volumelessDropsBothPlacementAnswers: true,
        boundaryFace: true,
        facelessBoundaryDropsIt: true,
        unresolvedBoundaryDropsItToo: true,
        perDiscipline: true,
        noSolver: true,
      }, "what cannot be answered is named rather than implied");
  });
});
