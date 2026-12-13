import type {
  ApiErrorDetail,
  ApiErrorResponse,
  ApiSuccessResponse,
  AuthSessionDTO,
} from '@court-ai/shared-types';

const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:4000/api/v1';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: ApiErrorDetail[];
  public readonly correlationId?: string;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: ApiErrorDetail[],
    correlationId?: string,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.correlationId = correlationId;
  }
}

let inMemoryAccessToken: string | null = null;
let refreshInFlight: Promise<AuthSessionDTO | null> | null = null;
let onSessionLostCallback: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

export function registerSessionLostHandler(cb: () => void): void {
  onSessionLostCallback = cb;
}

async function performRefresh(): Promise<AuthSessionDTO | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) {
        inMemoryAccessToken = null;
        return null;
      }
      const json = (await res.json()) as ApiSuccessResponse<AuthSessionDTO>;
      inMemoryAccessToken = json.data.accessToken;
      return json.data;
    } catch {
      inMemoryAccessToken = null;
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export async function tryRestoreSession(): Promise<AuthSessionDTO | null> {
  return performRefresh();
}

export async function fetchWithAuth(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean; skipJsonContentType?: boolean } = {},
): Promise<Response> {
  const { skipAuthRefresh = false, skipJsonContentType = false, headers, ...rest } = options;

  const makeFetch = () =>
    fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      credentials: 'include',
      headers: {
        ...(!skipJsonContentType ? { 'Content-Type': 'application/json' } : {}),
        ...(inMemoryAccessToken ? { Authorization: `Bearer ${inMemoryAccessToken}` } : {}),
        ...(headers ?? {}),
      },
    });

  let response = await makeFetch();

  if (response.status === 401 && !skipAuthRefresh && path !== '/auth/login') {
    const refreshed = await performRefresh();
    if (refreshed) {
      response = await makeFetch();
    } else if (onSessionLostCallback) {
      onSessionLostCallback();
    }
  }

  return response;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {},
): Promise<ApiSuccessResponse<T>> {
  const response = await fetchWithAuth(path, options);

  if (!response.ok) {
    let errBody: ApiErrorResponse | null = null;
    try {
      errBody = (await response.json()) as ApiErrorResponse;
    } catch {
      // Non-JSON error fallback
    }
    throw new ApiClientError(
      response.status,
      errBody?.error.code ?? 'HTTP_ERROR',
      errBody?.error.message ?? `Request failed (${response.status})`,
      errBody?.error.details,
      errBody?.error.correlationId,
    );
  }

  return (await response.json()) as ApiSuccessResponse<T>;
}
