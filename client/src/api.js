const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed: ${res.status}`);
  return data;
}

export const api = {
  getCompetitors: () => request('/competitors'),
  getCompetitor: (id) => request(`/competitors/${id}`),
  createCompetitor: (body) => request('/competitors', { method: 'POST', body: JSON.stringify(body) }),
  updateCompetitor: (id, body) => request(`/competitors/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  getChanges: (id) => request(`/competitors/${id}/changes`),
  saveNote: (changeId, note) => request(`/changes/${changeId}/note`, { method: 'PATCH', body: JSON.stringify({ note }) }),
  checkCompetitor: (id) => request(`/competitors/${id}/check`, { method: 'POST' }),
  checkAll: () => request('/check-all', { method: 'POST' }),
  getStatus: () => request('/status'),
};
