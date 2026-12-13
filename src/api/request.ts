export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

type RequestOptions = Omit<RequestInit, 'body'> & { body?: unknown; handleUnauthorized?: boolean }
export interface Decoder<T> {
  safeParse(value: unknown): { success: true; data: T } | { success: false }
}

type UnauthorizedHandler = (error: ApiError) => void

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : '操作失败，请重试。'
}

export function createApiClient({
  baseUrl = '/api/v1',
  onUnauthorized,
  fetcher = globalThis.fetch.bind(globalThis),
}: {
  baseUrl?: string
  onUnauthorized?: UnauthorizedHandler
  fetcher?: typeof fetch
} = {}) {
  return async function request<T>(
    path: string,
    decoder: Decoder<T>,
    options: RequestOptions = {},
  ): Promise<T> {
    const { handleUnauthorized = true, ...optionsForFetch } = options
    const init = requestInit(optionsForFetch)
    const response = await fetchResponse(fetcher, `${baseUrl}${path}`, init)
    const payload: unknown = await response.json().catch(() => null)
    init.signal?.throwIfAborted()
    if (!response.ok) {
      const error = responseError(response, payload)
      if (error.status === 401 && handleUnauthorized) onUnauthorized?.(error)
      throw error
    }
    return decodeResponse(payload, decoder)
  }
}

function requestInit({ body, ...init }: Omit<RequestOptions, 'handleUnauthorized'>): RequestInit {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  const isForm = body instanceof FormData
  if (body !== undefined && !isForm) headers.set('Content-Type', 'application/json')
  return {
    ...init,
    headers,
    credentials: 'same-origin',
    body: isForm ? body : JSON.stringify(body),
  }
}

function decodeResponse<T>(payload: unknown, decoder: Decoder<T>): T {
  const parsed =
    isRecord(payload) && typeof payload.message === 'string' && 'data' in payload
      ? decoder.safeParse(payload.data)
      : undefined
  if (!parsed?.success) {
    throw new ApiError(502, 'INVALID_RESPONSE', '服务返回了无法读取的数据，请重试。')
  }
  return parsed.data
}

async function fetchResponse(fetcher: typeof fetch, url: string, init: RequestInit) {
  try {
    return await fetcher(url, init)
  } catch {
    init.signal?.throwIfAborted()
    throw new ApiError(0, 'NETWORK_ERROR', '网络连接失败，请重试。')
  }
}

function responseError(response: Response, payload: unknown): ApiError {
  if (
    isRecord(payload) &&
    typeof payload.code === 'string' &&
    typeof payload.message === 'string'
  ) {
    return new ApiError(response.status, payload.code, payload.message)
  }
  return new ApiError(response.status, 'HTTP_ERROR', '请求失败，请重试。')
}

let onUnauthorized: UnauthorizedHandler | undefined

export function setUnauthorizedHandler(handler: UnauthorizedHandler | undefined) {
  onUnauthorized = handler
}

export const request = createApiClient({ onUnauthorized: (error) => onUnauthorized?.(error) })
