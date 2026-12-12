const DEFAULT_TIMEOUT = 8000;

export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

const UA =
  "Folio/0.1 (rare book index; open-access digitization aggregator) node-fetch";

type RequestOptions = {
  signal?: AbortSignal;
  timeoutMs?: number;
  headers?: Record<string, string>;
  accept?: string;
};

function combinedSignal(signal: AbortSignal | undefined, timeoutMs: number): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  if (!signal) return timeout;
  return AbortSignal.any([signal, timeout]);
}

async function request(url: string, options: RequestOptions): Promise<Response> {
  const { signal, timeoutMs = DEFAULT_TIMEOUT, headers, accept } = options;
  let response: Response;
  try {
    response = await fetch(url, {
      signal: combinedSignal(signal, timeoutMs),
      cache: "no-store",
      headers: {
        "user-agent": UA,
        accept: accept ?? "application/json, text/plain, */*",
        ...headers,
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new Error(`${new URL(url).host} did not respond in time`);
    }
    throw error;
  }

  if (!response.ok) {
    const host = new URL(url).host;
    if (response.status === 403) throw new HttpError(403, `${host} blocked this request (403)`);
    if (response.status === 429) throw new HttpError(429, `${host} rate-limited this request (429)`);
    throw new HttpError(response.status, `${host} responded ${response.status}`);
  }
  return response;
}

export async function fetchJson<T>(url: string, options: RequestOptions = {}): Promise<T> {
  const response = await request(url, options);
  return (await response.json()) as T;
}

export async function fetchText(url: string, options: RequestOptions = {}): Promise<string> {
  const response = await request(url, options);
  return response.text();
}
