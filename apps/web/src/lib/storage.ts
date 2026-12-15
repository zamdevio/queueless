/** Device-local storage. The ticket token never leaves this phone except to talk to the API. */
export interface StoredTicket {
  token: string;
  number: string;
  serviceId: string;
  day: string;
  joinedAt: number;
}

export interface OperatorSession {
  token: string;
  expiresAt: number;
  counterId: number | null;
}

const tKey = (b: string) => `ql.ticket.${b}`;
const oKey = (b: string) => `ql.operator.${b}`;

function readJson<T>(store: Storage, key: string): T | null {
  try {
    const raw = store.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export const ticketStore = {
  get: (b: string) => readJson<StoredTicket>(localStorage, tKey(b)),
  set: (b: string, t: StoredTicket) => localStorage.setItem(tKey(b), JSON.stringify(t)),
  clear: (b: string) => localStorage.removeItem(tKey(b)),
};

/** sessionStorage: closing the browser tab ends the operator session. */
export const operatorStore = {
  get: (b: string) => {
    const s = readJson<OperatorSession>(sessionStorage, oKey(b));
    return s && s.expiresAt > Date.now() ? s : null;
  },
  set: (b: string, s: OperatorSession) => sessionStorage.setItem(oKey(b), JSON.stringify(s)),
  clear: (b: string) => sessionStorage.removeItem(oKey(b)),
};

export function todayIn(offsetMinutes = 480): string {
  return new Date(Date.now() + offsetMinutes * 60_000).toISOString().slice(0, 10);
}
