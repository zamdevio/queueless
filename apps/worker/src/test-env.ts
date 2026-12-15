import { QueueDO } from "./do/QueueDO";
import { RateLimitDO } from "./do/RateLimitDO";
import type { Env } from "./env";
import { pbkdf2, toBase64Url } from "./lib/crypto";

/** In-memory stand-in for Durable Object storage that records every write. */
export class FakeStorage {
  data = new Map<string, unknown>();
  alarm: number | null = null;
  writes: string[] = [];
  async get<T>(k: string): Promise<T | undefined> {
    return structuredClone(this.data.get(k)) as T | undefined;
  }
  async put(k: string, v: unknown): Promise<void> {
    this.writes.push(k);
    this.data.set(k, structuredClone(v));
  }
  async delete(k: string): Promise<boolean> {
    return this.data.delete(k);
  }
  async deleteAll(): Promise<void> {
    this.data.clear();
  }
  async list(opts?: { limit?: number }): Promise<Map<string, unknown>> {
    return new Map([...this.data].slice(0, opts?.limit ?? Infinity));
  }
  async getAlarm(): Promise<number | null> {
    return this.alarm;
  }
  async setAlarm(t: number): Promise<void> {
    this.alarm = t;
  }
}

export function fakeCtx(storage: FakeStorage): DurableObjectState {
  return {
    storage,
    blockConcurrencyWhile: <T>(fn: () => Promise<T>) => fn(),
    waitUntil: (p: Promise<unknown>) => {
      p.catch(() => {});
    },
  } as unknown as DurableObjectState;
}

function namespace<T>(make: (s: FakeStorage) => T, storages: Map<string, FakeStorage>) {
  const instances = new Map<string, T>();
  return {
    idFromName: (name: string) => name,
    get: (id: string) => {
      let inst = instances.get(id);
      if (!inst) {
        const s = storages.get(id) ?? new FakeStorage();
        storages.set(id, s);
        inst = make(s);
        instances.set(id, inst);
      }
      return inst;
    },
  };
}

export const TEST_PIN = "246810";
export const ORIGIN = "http://localhost:5173";

export async function pinHash(pin: string, iterations = 1000): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(pin, salt, iterations);
  return `pbkdf2-sha256:${iterations}:${toBase64Url(salt)}:${toBase64Url(hash)}`;
}

export async function makeEnv(overrides: Partial<Env> = {}) {
  const storages = new Map<string, FakeStorage>();
  const env = {
    QUEUE_DO: namespace((s) => new QueueDO(fakeCtx(s), {} as never), storages),
    RATE_LIMIT_DO: namespace((s) => new RateLimitDO(fakeCtx(s), {} as never), storages),
    ENVIRONMENT: "test",
    ALLOWED_ORIGINS: `${ORIGIN},https://thequeueless.pages.dev`,
    OPERATOR_PIN_HASHES: JSON.stringify({ "dsc-demo": await pinHash(TEST_PIN) }),
    SESSION_SECRET: "test-session-secret",
    RATE_LIMIT_SECRET: "test-rate-secret",
    ...overrides,
  } as unknown as Env;
  return { env, storages };
}
