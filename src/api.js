export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Сайт может лежать на GitHub Pages, а бот на Render: адрес API задаёт VITE_API_URL при сборке
export const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

async function request(method, url, body) {
  const res = await fetch(`${API_BASE}/api${url}`, {
    method,
    headers: { 'X-Panel': '1', ...(body !== undefined && { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'include',
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? 'Ошибка запроса');
  return data;
}

export const api = {
  get: (url) => request('GET', url),
  put: (url, body) => request('PUT', url, body),
  post: (url, body = {}) => request('POST', url, body),
  del: (url) => request('DELETE', url),
};
