export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly params: Record<string, string | number>;

  constructor(
    status: number,
    code: string,
    message: string,
    params: Record<string, string | number>
  ) {
    super(message || code);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.params = params;
  }

  get unauthenticated(): boolean {
    return this.status === 401;
  }
}

type Translate = (key: string, values?: Record<string, string | number>) => string;

export function errorText(failure: unknown, t: Translate): string {
  if (!(failure instanceof ApiError)) {
    return t('Something went wrong');
  }

  const translated = t(failure.code, failure.params);
  if (translated !== failure.code) {
    return translated;
  }

  const message = failure.message.trim();
  return message && message !== failure.code ? message : t('Something went wrong');
}
