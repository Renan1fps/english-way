const UNKNOWN_CODE = 'UNKNOWN';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly detail?: string,
  ) {
    super(detail ?? code);
    this.name = 'ApiError';
  }
}

type Problem = { code?: unknown; detail?: unknown };

// The body is RFC 7807 problem+json from the API, but a proxy in between can answer with
// anything, so no field is trusted to be there.
export function toApiError(status: number, body: unknown): ApiError {
  const { code, detail } = (typeof body === 'object' && body !== null ? body : {}) as Problem;
  return new ApiError(
    status,
    typeof code === 'string' ? code : UNKNOWN_CODE,
    typeof detail === 'string' ? detail : undefined,
  );
}

type ApiResult<Data> = { data?: Data; error?: unknown; response: Response };

// Turns an openapi-fetch result into the data, or throws ApiError.
export async function unwrap<Data>(request: Promise<ApiResult<Data>>): Promise<Data> {
  const { data, error, response } = await request;
  if (!response.ok) {
    throw toApiError(response.status, error);
  }
  return data as Data;
}
