import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppContext } from './app';
import { UserContext } from './user';

/**
 * The shared record store (ADR 0015): each app saves JSON records in named collections.
 * The hub enforces who may read and change them; apps never see the database itself.
 */

/** `members`: every signed-in person can read it. `private`: only its owner and the app's admins. */
export type Visibility = 'members' | 'private';

/** JSON-safe data: what a record can hold. */
export type RecordData = Record<string, unknown>;

export interface AppRecord<T extends RecordData = RecordData> {
  id: string;
  data: T;
  /** Who created it; null once their account is deleted ("former member"). */
  ownerId: string | null;
  /** The owner's display name, or null for a former member. */
  ownerName: string | null;
  /** True when the signed-in person created it. */
  isMine: boolean;
  visibility: Visibility;
  /** ISO timestamps. */
  createdAt: string;
  updatedAt: string;
}

export interface ListOptions {
  /** Only records created by the signed-in person. */
  mine?: boolean;
  /** Only records whose data contains these values, e.g. `{ colour: 'blue' }`. */
  where?: RecordData;
  /** Newest first by default. */
  order?: 'newest' | 'oldest';
  /** At most this many (default 100, max 500). */
  limit?: number;
}

/** Someone with charge approval (ADR 0018). Only people who may see charge numbers get these. */
export interface ChargeablePerson {
  /** Save this in a record to say who it is about. */
  id: string;
  displayName: string;
  /** An emoji they chose instead of initials, or null. Photos are left out to save traffic. */
  avatarEmoji: string | null;
  /** Text: keep leading zeros. Never save it in a record. */
  chargeNumber: string;
}

/** What the hub (or the local stand-in) implements. Sub-apps use `useCollection` instead. */
export interface DataBackend {
  list(app: string, collection: string, options: ListOptions): Promise<AppRecord[]>;
  get(app: string, collection: string, id: string): Promise<AppRecord | null>;
  add(
    app: string,
    collection: string,
    data: RecordData,
    visibility: Visibility,
  ): Promise<AppRecord>;
  update(app: string, collection: string, id: string, data: RecordData): Promise<AppRecord>;
  remove(app: string, collection: string, id: string): Promise<void>;
  /** For `useChargeNumbers`. Optional, so stand-ins written for tests keep working. */
  chargeNumbers?(userIds: string[]): Promise<Record<string, string>>;
  /** For `useChargeablePeople`. Optional for the same reason. */
  chargeablePeople?(): Promise<ChargeablePerson[]>;
  /** For `usePhoneNumbers`. Optional for the same reason. */
  phoneNumbers?(userIds: string[]): Promise<Record<string, string>>;
}

export interface Collection<T extends RecordData = RecordData> {
  list(options?: ListOptions): Promise<AppRecord<T>[]>;
  get(id: string): Promise<AppRecord<T> | null>;
  /** Adds a record owned by the signed-in person. Visible to all members unless `private`. */
  add(data: T, options?: { visibility?: Visibility }): Promise<AppRecord<T>>;
  /** Replaces a record's data. Only its owner or an app admin may. */
  update(id: string, data: T): Promise<AppRecord<T>>;
  /** Removes a record. Only its owner or an app admin may. */
  remove(id: string): Promise<void>;
}

const NAME = /^[a-z][a-z0-9_-]{0,40}$/;
const MAX_BYTES = 16_000;
/** In collections named like this, only the app's admins can write (ADR 0019). */
const ADMIN_ONLY = /^admin-/;

function checkData(data: RecordData): void {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Record data must be a plain object, e.g. { title: "…" }.');
  }
  if (new TextEncoder().encode(JSON.stringify(data)).length > MAX_BYTES) {
    throw new Error('Record data is too big (the limit is about 16 KB per record).');
  }
}

// ---------------------------------------------------------------------------
// Local stand-in: used when the hub has no backend (tests, the public showcase).
// Data stays in this browser only, under `zikim.app.<slug>.records`.
// ---------------------------------------------------------------------------

/**
 * A data backend that keeps records in this browser (or in memory when storage isn't available).
 * The hub uses it when sign-in is off; tests can use it with `DataContext`.
 */
export function createLocalDataBackend(
  currentUserId = 'local-user',
  currentUserName: string | null = null,
): DataBackend {
  const memory = new Map<string, AppRecord[]>();
  const key = (app: string) => `zikim.app.${app}.records`;
  const load = (app: string): AppRecord[] => {
    try {
      const raw = globalThis.localStorage?.getItem(key(app));
      if (raw) return JSON.parse(raw) as AppRecord[];
    } catch {
      // Fall back to memory.
    }
    return memory.get(app) ?? [];
  };
  const save = (app: string, records: AppRecord[]) => {
    memory.set(app, records);
    try {
      globalThis.localStorage?.setItem(key(app), JSON.stringify(records));
    } catch {
      // Memory only.
    }
  };
  const view = (r: AppRecord): AppRecord => ({ ...r, isMine: r.ownerId === currentUserId });
  const inCollection = (r: AppRecord & { collection?: string }, collection: string) =>
    r.collection === collection;
  // The same "contains" rule as the database (jsonb @>): objects match key by key, arrays match
  // when every wanted element is found, other values must be equal.
  const contains = (have: unknown, want: unknown): boolean => {
    if (Array.isArray(want)) {
      return Array.isArray(have) && want.every((w) => have.some((h) => contains(h, w)));
    }
    if (want !== null && typeof want === 'object') {
      if (have === null || typeof have !== 'object' || Array.isArray(have)) return false;
      return Object.entries(want).every(([k, v]) => contains((have as RecordData)[k], v));
    }
    return have === want;
  };
  // Made-up numbers, the same every time for the same person.
  const madeUpNumber = (id: string) =>
    String([...id].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 9000, 0) + 1000);
  const matches = (data: RecordData, where: RecordData) => contains(data, where);

  return {
    async list(app, collection, options) {
      let rows = load(app).filter((r) => inCollection(r, collection));
      if (options.mine) rows = rows.filter((r) => r.ownerId === currentUserId);
      if (options.where) rows = rows.filter((r) => matches(r.data, options.where!));
      rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      if (options.order !== 'oldest') rows.reverse();
      return rows.slice(0, Math.min(options.limit ?? 100, 500)).map(view);
    },
    async get(app, collection, id) {
      const row = load(app).find((r) => r.id === id && inCollection(r, collection));
      return row ? view(row) : null;
    },
    async add(app, collection, data, visibility) {
      const now = new Date().toISOString();
      const row = {
        id: globalThis.crypto.randomUUID(),
        collection,
        data,
        ownerId: currentUserId,
        ownerName: currentUserName,
        isMine: true,
        visibility,
        createdAt: now,
        updatedAt: now,
      };
      save(app, [...load(app), row]);
      return view(row);
    },
    async update(app, collection, id, data) {
      const rows = load(app);
      const row = rows.find((r) => r.id === id && inCollection(r, collection));
      if (!row) throw new Error('Record not found.');
      const next = { ...row, data, updatedAt: new Date().toISOString() };
      save(
        app,
        rows.map((r) => (r.id === id ? next : r)),
      );
      return view(next);
    },
    async remove(app, collection, id) {
      const rows = load(app);
      const kept = rows.filter((r) => !(r.id === id && inCollection(r, collection)));
      if (kept.length === rows.length) throw new Error('Record not found.');
      save(app, kept);
    },
    async chargeNumbers(userIds) {
      return Object.fromEntries(userIds.map((id) => [id, madeUpNumber(id)]));
    },
    // Obviously fake numbers.
    async phoneNumbers(userIds) {
      return Object.fromEntries(userIds.map((id) => [id, `050000${madeUpNumber(id)}`]));
    },
    // Made-up people.
    async chargeablePeople() {
      return ['🐢', null, '🌻', null, '🐟'].map((avatarEmoji, i) => {
        const id = `example-person-${i + 1}`;
        return {
          id,
          displayName: `Example ${i + 1}`,
          avatarEmoji,
          chargeNumber: madeUpNumber(id),
        };
      });
    },
  };
}

/** For the hub and for tests: which backend `useCollection` talks to. */
export const DataContext = createContext<DataBackend | null>(null);

const fallbacks = new Map<string, DataBackend>();

/**
 * One collection of your app's records, e.g. `useCollection<Fruit>('fruit')`. Each record belongs to
 * the person who added it; everyone signed in can read it unless you add it as `private`.
 *
 * Start the name with `admin-`, e.g. `useCollection<Price>('admin-prices')`, for records that only
 * your app's admins can add, change or remove. Use it for anything people must be able to trust.
 */
export function useCollection<T extends RecordData = RecordData>(name: string): Collection<T> {
  const app = useContext(AppContext);
  const provided = useContext(DataContext);
  const user = useContext(UserContext);
  if (!app) throw new Error('useCollection() must be called inside a ZikimHub sub-app.');
  if (!NAME.test(name)) {
    throw new Error(
      `Collection name "${name}" must be lower-case letters, digits, "-" or "_", starting with a letter.`,
    );
  }
  const slug = app.manifest.slug;
  const userKey = user?.id ?? 'local-user';
  const userName = user?.displayName ?? null;
  let backend = provided;
  if (!backend) {
    backend = fallbacks.get(userKey) ?? createLocalDataBackend(userKey, userName);
    fallbacks.set(userKey, backend);
  }
  const b = backend;
  const isAppAdmin = user !== null && (user.isHubAdmin || user.appAdminOf.includes(slug));
  const refused = ADMIN_ONLY.test(name) && !isAppAdmin;

  return useMemo<Collection<T>>(() => {
    // The database refuses too. Doing it here makes tests and the local stand-in behave the same.
    const refuse = () =>
      Promise.reject(
        new Error(`Only this app's admins can add, change or remove records in "${name}".`),
      );
    return {
      list: (options = {}) => b.list(slug, name, options) as Promise<AppRecord<T>[]>,
      get: (id) => b.get(slug, name, id) as Promise<AppRecord<T> | null>,
      add: (data, options) => {
        checkData(data);
        if (refused) return refuse();
        return b.add(slug, name, data, options?.visibility ?? 'members') as Promise<AppRecord<T>>;
      },
      update: (id, data) => {
        checkData(data);
        if (refused) return refuse();
        return b.update(slug, name, id, data) as Promise<AppRecord<T>>;
      },
      remove: (id) => (refused ? refuse() : b.remove(slug, name, id)),
    };
  }, [b, slug, name, refused]);
}

export type RecordsState<T extends RecordData> =
  | { status: 'loading'; records: AppRecord<T>[]; reload: () => void }
  | { status: 'ready'; records: AppRecord<T>[]; reload: () => void }
  | { status: 'error'; records: AppRecord<T>[]; reload: () => void };

/**
 * Loads a collection's records and keeps the state for you: `loading`, `ready` or `error`, plus
 * `reload()` (call it after adding or removing, and from your error message's "Try again").
 * `options` is compared by value, so an inline object is fine.
 */
export function useRecords<T extends RecordData = RecordData>(
  name: string,
  options: ListOptions = {},
): RecordsState<T> {
  const collection = useCollection<T>(name);
  const optionsKey = JSON.stringify(options);
  const [state, setState] = useState<{
    key: string;
    status: 'ready' | 'error';
    records: AppRecord<T>[];
  } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const loadKey = `${optionsKey}#${attempt}`;

  useEffect(() => {
    let alive = true;
    collection.list(JSON.parse(optionsKey) as ListOptions).then(
      (records) => alive && setState({ key: loadKey, status: 'ready', records }),
      () =>
        alive && setState((s) => ({ key: loadKey, status: 'error', records: s?.records ?? [] })),
    );
    return () => {
      alive = false;
    };
  }, [collection, optionsKey, loadKey]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const records = state?.records ?? [];
  if (!state || state.key !== loadKey) return { status: 'loading', records, reload };
  return { status: state.status, records, reload };
}
