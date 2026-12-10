import type {
  AuditEntry,
  Dashboard,
  DocumentRecord,
  FeeOverview,
  SecurityStatus,
  SessionResponse,
  StaffUser,
  Student,
  StudentBundle,
  SupportTicket,
} from './types';

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

let csrfToken = '';
let onUnauthorized: (() => void) | null = null;

export const setCsrfToken = (token: string): void => {
  csrfToken = token;
};

export const setUnauthorizedHandler = (handler: () => void): void => {
  onUnauthorized = handler;
};

const query = (params: Record<string, string | number | undefined>): string => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') search.set(key, String(value));
  });
  const encoded = search.toString();
  return encoded ? `?${encoded}` : '';
};

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.body) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && csrfToken) headers['X-CSRF-Token'] = csrfToken;

  const response = await fetch(`/api${path}`, {
    ...options,
    method,
    headers,
    credentials: 'same-origin',
  });

  if (response.status === 401 && onUnauthorized) onUnauthorized();

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { detail?: unknown };
      if (typeof body.detail === 'string') message = body.detail;
      else if (Array.isArray(body.detail)) {
        const first = body.detail[0] as { msg?: string; loc?: string[] } | undefined;
        message = first?.msg ? `${first.loc?.slice(1).join('.') ?? ''} ${first.msg}`.trim() : message;
      }
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(response.status, message);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

const post = <T>(path: string, body?: unknown): Promise<T> =>
  request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });

const patch = <T>(path: string, body: unknown): Promise<T> =>
  request<T>(path, { method: 'PATCH', body: JSON.stringify(body) });

export const api = {
  login: (email: string, password: string) => post<SessionResponse>('/auth/login', { email, password }),
  logout: () => post<{ ok: boolean }>('/auth/logout'),
  me: () => request<SessionResponse>('/auth/me'),

  dashboard: () => request<Dashboard>('/dashboard'),

  students: (filters: Record<string, string | undefined>) =>
    request<{ items: Student[]; total: number }>(`/students${query(filters)}`),
  student: (id: string) => request<StudentBundle>(`/students/${id}`),
  createStudent: (payload: unknown) => post<{ id: string; applicationId: string }>('/students', payload),
  updateStage: (id: string, stage: string) => patch<{ ok: boolean }>(`/students/${id}/stage`, { stage }),
  addInteraction: (id: string, type: string, notes: string) =>
    post<{ ok: boolean }>(`/students/${id}/interactions`, { type, notes }),

  fees: () => request<FeeOverview>('/fees'),
  updateFee: (id: string, status: string) => patch<{ ok: boolean }>(`/fees/${id}`, { status }),

  documents: (status?: string) =>
    request<{ items: DocumentRecord[]; canVerify: boolean }>(`/documents${query({ status })}`),
  updateDocument: (id: string, status: string, reason = '') =>
    patch<{ ok: boolean }>(`/documents/${id}`, { status, reason }),

  tickets: () => request<{ items: SupportTicket[]; canWrite: boolean }>('/tickets'),
  createTicket: (payload: unknown) => post<{ id: string }>('/tickets', payload),
  updateTicket: (id: string, status: string, resolution = '') =>
    patch<{ ok: boolean }>(`/tickets/${id}`, { status, resolution }),

  audit: (decision?: string) =>
    request<{ items: AuditEntry[]; counts: Record<string, number>; total: number }>(
      `/audit${query({ decision, limit: 200 })}`,
    ),
  security: () => request<SecurityStatus>('/security/status'),
  users: () => request<{ items: StaffUser[] }>('/users'),
  updateUser: (id: string, payload: { role?: string; is_active?: boolean }) =>
    patch<{ ok: boolean }>(`/users/${id}`, payload),
};
