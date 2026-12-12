import { signOut } from 'next-auth/react';

const BASE_URL = '/api/backend';
const INTERNAL_SERVER_ERROR = 'Erro interno do servidor. Por favor, tente novamente mais tarde.';

export interface PageRequest {
  page?: number;
  size?: number;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface ApiFieldError {
  field: string;
  message: string;
}

export interface ApiErrorResponse {
  timestamp?: string;
  status: number;
  error: string;
  message: string;
  path?: string;
  errorId?: string;
  errors: ApiFieldError[];
}

export type ApiResult<T> =
  | { success: true; data: T }
  | {
      success: false;
      status: number;
      message: string;
      errors: ApiFieldError[];
      body?: ApiErrorResponse;
    };

export interface RequestOptions {
  authenticated?: boolean;
  baseUrl?: string;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
}
function requestSignal(options: RequestOptions = {}, defaultTimeout = 15000) {
  const timeout = AbortSignal.timeout(options.timeoutMs ?? defaultTimeout);
  return options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
}
type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

export function buildUrl(path: string, baseUrl = BASE_URL): string {
  if (/^https?:\/\//.test(path)) return path;
  return `${baseUrl.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

function buildHeaders(signal: AbortSignal): HeadersInit {
  signal.throwIfAborted();
  return { 'Content-Type': 'application/json' };
}

function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  if (!value || typeof value !== 'object') return false;
  const body = value as Partial<ApiErrorResponse>;
  return (
    typeof body.status === 'number' &&
    typeof body.error === 'string' &&
    typeof body.message === 'string'
  );
}

async function parseError(response: Response, authenticated: boolean): Promise<ApiResult<never>> {
  let parsedBody: unknown;

  try {
    parsedBody = await response.json();
  } catch {
    parsedBody = undefined;
  }

  const body = isApiErrorResponse(parsedBody)
    ? { ...parsedBody, errors: Array.isArray(parsedBody.errors) ? parsedBody.errors : [] }
    : undefined;

  if (authenticated && response.status === 401 && typeof window !== 'undefined') {
    await signOut({ callbackUrl: '/login' });
  }

  const errors = body?.errors ?? [];
  const validationMessage = errors.map((error) => error.message).join('\n');
  const message =
    validationMessage || body?.message || response.statusText || `Erro HTTP ${response.status}`;

  return {
    success: false,
    status: response.status,
    message: response.status >= 500 && body?.errorId
      ? `${message} Código do erro: ${body.errorId}` : message,
    errors,
    body,
  };
}

function networkError(error?: unknown): ApiResult<never> {
  const name = error instanceof Error ? error.name : '';
  const message =
    name === 'TimeoutError'
      ? 'A solicitação demorou demais. Tente novamente.'
      : name === 'AbortError'
        ? 'Solicitação cancelada.'
        : INTERNAL_SERVER_ERROR;
  return {
    success: false,
    status: 0,
    message,
    errors: [],
  };
}

async function request<T>(
  path: string,
  method: HttpMethod,
  data?: unknown,
  authenticated = true,
  options: RequestOptions = {},
): Promise<ApiResult<T>> {
  try {
    const signal = requestSignal(options, authenticated ? 15000 : 10000);
    const response = await fetch(buildUrl(path, options.baseUrl), {
      method,
      headers: { ...(buildHeaders(signal)), ...options.headers },
      body: data === undefined ? undefined : JSON.stringify(data),
      signal,
    });

    if (!response.ok) return await parseError(response, authenticated);
    if (response.status === 204) return { success: true, data: undefined as T };

    const text = await response.text();
    return {
      success: true,
      data: text ? (JSON.parse(text) as T) : (undefined as T),
    };
  } catch (error) {
    return networkError(error);
  }
}

export function apiGet<T>(
  path: string,
  authenticated = true,
  options: RequestOptions = {},
): Promise<ApiResult<T>> {
  return request<T>(path, 'GET', undefined, authenticated, options);
}

export function apiPost<T>(
  path: string,
  data: unknown,
  authenticated = true,
  options: RequestOptions = {},
): Promise<ApiResult<T>> {
  return request<T>(path, 'POST', data, authenticated, options);
}

export function apiPostLogin<T>(path: string, data: unknown, options: RequestOptions = {}): Promise<ApiResult<T>> {
  return request<T>(path, 'POST', data, false, options);
}

export function apiPut<T>(
  path: string,
  data: unknown,
  options: RequestOptions = {},
): Promise<ApiResult<T>> {
  return request<T>(path, 'PUT', data, options.authenticated ?? true, options);
}

export function apiDelete<T>(path: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
  return request<T>(path, 'DELETE', undefined, options.authenticated ?? true, options);
}

export async function apiUpload<T>(
  path: string,
  data: FormData,
  options: RequestOptions = {},
): Promise<ApiResult<T>> {
  try {
    const signal = requestSignal(options, 60000);
    const authenticated = options.authenticated ?? true;
    const headers = new Headers({ ...(buildHeaders(signal)), ...options.headers });
    headers.delete('Content-Type');
    const response = await fetch(buildUrl(path, options.baseUrl), { method: 'POST', headers, body: data, signal });
    if (!response.ok) return await parseError(response, authenticated);
    if (response.status === 204) return { success: true, data: undefined as T };
    return { success: true, data: (await response.json()) as T };
  } catch (error) {
    return networkError(error);
  }
}

export async function apiBlob(
  path: string,
  options: RequestOptions = {},
): Promise<ApiResult<Blob>> {
  try {
    const signal = requestSignal(options);
    const authenticated = options.authenticated ?? true;
    const response = await fetch(buildUrl(path, options.baseUrl), {
      headers: { ...(buildHeaders(signal)), ...options.headers },
      signal,
    });
    if (!response.ok) return await parseError(response, authenticated);
    return { success: true, data: await response.blob() };
  } catch (error) {
    return networkError(error);
  }
}
