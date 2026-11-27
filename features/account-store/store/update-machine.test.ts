import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";

import { ApiError } from "../../../lib/zulip/api-error.ts";
import type { InitialSnapshot, ZulipEvent } from "../../../lib/zulip/types.ts";
import { PerAccountStore } from "./per-account-store.ts";
import {
  resetUnexpectedErrorBackoffForTests,
  UpdateMachine,
  type EventQueueApi,
} from "./update-machine.ts";

const snapshot = (
  overrides: Partial<InitialSnapshot> = {},
): InitialSnapshot => ({
  queue_id: "queue-1",
  last_event_id: -1,
  zulip_version: "11.0",
  zulip_feature_level: 400,
  realm_name: "Kodius",
  realm_icon_url: "/icon.png",
  user_id: 7,
  full_name: "Dino",
  email: "dino@kodius.com",
  event_queue_longpoll_timeout_seconds: 90,
  ...overrides,
});

const networkError = () =>
  new ApiError({
    kind: "network",
    routeName: "x",
    message: "Network request failed",
    connectionFailed: true,
  });

const zulipError = (code: string, httpStatus = 400) =>
  new ApiError({
    kind: "zulip",
    routeName: "x",
    message: code,
    code,
    httpStatus,
  });

type Step<T> = T | Error | (() => Promise<T>);

/**
 * A server that answers from two scripts, one per endpoint. When a script
 * runs out the request hangs, as a long poll with no events would.
 */
const fakeServer = (script: {
  register: Step<InitialSnapshot>[];
  events: Step<ZulipEvent[]>[];
}) => {
  const calls = {
    register: 0,
    events: [] as Parameters<EventQueueApi["getEvents"]>[0][],
  };
  const play = <T>(steps: Step<T>[]): Promise<T> => {
    const step = steps.shift();
    if (step === undefined) return new Promise(() => {});
    if (step instanceof Error) return Promise.reject(step);
    if (typeof step === "function") return (step as () => Promise<T>)();
    return Promise.resolve(step);
  };
  const api: EventQueueApi = {
    registerQueue: () => {
      calls.register++;
      return play(script.register);
    },
    getEvents: (args) => {
      calls.events.push(args);
      return play(script.events);
    },
  };
  return { api, calls };
};

const reported: { error: unknown; context: Record<string, unknown> }[] = [];

const machineFor = (api: EventQueueApi) =>
  new UpdateMachine({
    api,
    createStore: (snapshot) =>
      new PerAccountStore({
        accountId: 1,
        realmUrl: "https://kodius.chat.kloki.app",
        snapshot,
      }),
    reportError: (error, context) => reported.push({ error, context }),
    // Every backoff wait is the 1 ms minimum.
    random: () => 0,
  });

/** Lets the machine run until `done` holds. */
const until = async (done: () => boolean) => {
  for (let i = 0; i < 2000 && !done(); i++) {
    await new Promise((resolve) => setTimeout(resolve, 1));
  }
  assert.ok(done(), "condition not reached");
};

const readyStore = (machine: UpdateMachine): PerAccountStore => {
  assert.equal(machine.state.status, "ready");
  return (machine.state as { store: PerAccountStore }).store;
};

beforeEach(() => {
  reported.length = 0;
  resetUnexpectedErrorBackoffForTests();
});

describe("initial load", () => {
  test("build the store from the snapshot", async () => {
    const { api } = fakeServer({ register: [snapshot()], events: [] });
    const machine = machineFor(api);
    assert.equal(machine.state.status, "loading");
    machine.start();
    await until(() => machine.state.status === "ready");
    const store = readyStore(machine);
    assert.equal(store.realmName, "Kodius");
    assert.equal(store.queueId, "queue-1");
    machine.dispose();
  });

  test("retry the register after a network error", async () => {
    const { api, calls } = fakeServer({
      register: [networkError(), networkError(), snapshot()],
      events: [],
    });
    const machine = machineFor(api);
    machine.start();
    await until(() => machine.state.status === "ready");
    assert.equal(calls.register, 3);
    assert.equal(reported.length, 0);
    machine.dispose();
  });

  test("report a server error, and still retry", async () => {
    const { api } = fakeServer({
      register: [
        new ApiError({
          kind: "server",
          routeName: "x",
          message: "502",
          httpStatus: 502,
        }),
        snapshot(),
      ],
      events: [],
    });
    const machine = machineFor(api);
    machine.start();
    await until(() => machine.state.status === "ready");
    assert.equal(reported.length, 1);
    assert.equal(reported[0].context.stage, "register");
    machine.dispose();
  });

  test("stop as unauthorized when the key is refused", async () => {
    const { api, calls } = fakeServer({
      register: [zulipError("UNAUTHORIZED", 401)],
      events: [],
    });
    const machine = machineFor(api);
    machine.start();
    await until(() => machine.state.status === "unauthorized");
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(calls.register, 1);
  });
});

describe("polling", () => {
  test("apply events in order and poll from the last one", async () => {
    const { api, calls } = fakeServer({
      register: [snapshot()],
      events: [
        [
          { id: 0, type: "heartbeat" },
          {
            id: 1,
            type: "realm",
            op: "update",
            property: "name",
            value: "Kloki",
          },
        ],
        [{ id: 2, type: "heartbeat" }],
      ],
    });
    const machine = machineFor(api);
    machine.start();
    await until(() => calls.events.length === 3);
    const store = readyStore(machine);
    assert.equal(store.realmName, "Kloki");
    assert.equal(store.lastEventId, 2);
    assert.deepEqual(
      calls.events.map((call) => call.lastEventId),
      [-1, 1, 2],
    );
    assert.equal(calls.events[0].queueId, "queue-1");
    assert.equal(calls.events[0].timeoutMs, 90_000);
    machine.dispose();
  });

  test("notify the store's listeners on an event", async () => {
    const { api, calls } = fakeServer({
      register: [snapshot()],
      events: [[{ id: 0, type: "heartbeat" }]],
    });
    const machine = machineFor(api);
    machine.start();
    await until(() => machine.state.status === "ready");
    const store = readyStore(machine);
    await until(() => calls.events.length === 2);
    assert.equal(store.version, 1);
    assert.deepEqual(
      store.eventLog.map((entry) => entry.type),
      ["heartbeat"],
    );
    machine.dispose();
  });

  test("retry on a network error, recovering until it works", async () => {
    let release!: (events: ZulipEvent[]) => void;
    const { api, calls } = fakeServer({
      register: [snapshot()],
      events: [
        networkError(),
        () => new Promise((resolve) => (release = resolve)),
      ],
    });
    const machine = machineFor(api);
    machine.start();
    await until(() => calls.events.length === 2);
    assert.equal(
      machine.state.status === "ready" && machine.state.recovering,
      true,
    );
    // The retry asks for an immediate answer.
    assert.equal(calls.events[0].dontBlock, undefined);
    assert.equal(calls.events[1].dontBlock, true);

    release([]);
    await until(() => calls.events.length === 3);
    assert.equal(
      machine.state.status === "ready" && machine.state.recovering,
      false,
    );
    assert.equal(calls.events[2].dontBlock, undefined);
    assert.equal(calls.register, 1);
    assert.equal(reported.length, 0);
    machine.dispose();
  });

  test("replace the store when the queue is lost", async () => {
    const { api, calls } = fakeServer({
      register: [
        snapshot(),
        snapshot({ queue_id: "queue-2", realm_name: "Renamed" }),
      ],
      events: [
        [{ id: 0, type: "heartbeat" }],
        zulipError("BAD_EVENT_QUEUE_ID"),
      ],
    });
    const machine = machineFor(api);
    machine.start();
    await until(() => calls.register === 2 && calls.events.length === 3);
    const store = readyStore(machine);
    assert.equal(store.queueId, "queue-2");
    assert.equal(store.realmName, "Renamed");
    assert.equal(calls.events[2].queueId, "queue-2");
    assert.equal(calls.events[2].lastEventId, -1);
    assert.equal(
      machine.state.status === "ready" && machine.state.recovering,
      false,
    );
    // A lost queue is normal, not a fault.
    assert.equal(reported.length, 0);
    machine.dispose();
  });

  test("keep the old store on show while the new one loads", async () => {
    let release!: (snapshot: InitialSnapshot) => void;
    const { api, calls } = fakeServer({
      register: [
        snapshot(),
        () => new Promise((resolve) => (release = resolve)),
      ],
      events: [zulipError("BAD_EVENT_QUEUE_ID")],
    });
    const machine = machineFor(api);
    machine.start();
    await until(() => calls.register === 2);
    assert.equal(readyStore(machine).queueId, "queue-1");
    assert.equal(
      machine.state.status === "ready" && machine.state.recovering,
      true,
    );
    release(snapshot({ queue_id: "queue-2" }));
    await until(() => readyStore(machine).queueId === "queue-2");
    machine.dispose();
  });

  test("replace the store and report when an event can't be applied", async () => {
    const { api, calls } = fakeServer({
      register: [snapshot(), snapshot({ queue_id: "queue-2" })],
      events: [
        [{ id: 0, type: "realm", op: "update", property: "name", value: "x" }],
      ],
    });
    const machine = new UpdateMachine({
      api,
      createStore: (snapshot) => {
        const store = new PerAccountStore({
          accountId: 1,
          realmUrl: "r",
          snapshot,
        });
        if (snapshot.queue_id === "queue-1") {
          store.handleEvent = () => {
            throw new Error("boom");
          };
        }
        return store;
      },
      reportError: (error, context) => reported.push({ error, context }),
      random: () => 0,
    });
    machine.start();
    await until(() => calls.register === 2 && machine.state.status === "ready");
    await until(() => readyStore(machine).queueId === "queue-2");
    assert.equal(reported.length, 1);
    assert.deepEqual(reported[0].context, {
      stage: "handle-event",
      eventType: "realm",
      eventOp: "update",
    });
    machine.dispose();
  });

  test("end as unauthorized when the key is revoked mid-session", async () => {
    const { api } = fakeServer({
      register: [snapshot(), zulipError("UNAUTHORIZED", 401)],
      events: [zulipError("UNAUTHORIZED", 401)],
    });
    const machine = machineFor(api);
    machine.start();
    await until(() => machine.state.status === "unauthorized");
    assert.equal(reported.length, 0);
  });
});

describe("dispose", () => {
  test("no more requests after dispose", async () => {
    let release!: (events: ZulipEvent[]) => void;
    const { api, calls } = fakeServer({
      register: [snapshot()],
      events: [() => new Promise((resolve) => (release = resolve))],
    });
    const machine = machineFor(api);
    machine.start();
    await until(() => calls.events.length === 1);
    const store = readyStore(machine);
    machine.dispose();
    release([{ id: 0, type: "heartbeat" }]);
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(calls.events.length, 1);
    assert.equal(store.lastEventId, -1);
  });
});

describe("wake", () => {
  test("cut a backoff wait short", async () => {
    const { api, calls } = fakeServer({
      register: [networkError(), snapshot()],
      events: [],
    });
    const machine = new UpdateMachine({
      api,
      createStore: (snapshot) =>
        new PerAccountStore({ accountId: 1, realmUrl: "r", snapshot }),
      // The first wait would be 100 ms.
      random: () => 1,
    });
    machine.start();
    await until(() => calls.register === 1);
    await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal(calls.register, 1);
    machine.wake();
    // No timer gets to run here, so only the wake can have ended the wait.
    for (let i = 0; i < 10; i++)
      await new Promise((resolve) => setImmediate(resolve));
    assert.equal(machine.state.status, "ready");
    machine.dispose();
  });
});
