import axios from 'axios';

const TOKEN_KEY = 'plateful_token';

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage can be unavailable (private mode); the session just won't persist.
  }
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthCall = error.config?.url?.startsWith('/auth/login') || error.config?.url?.startsWith('/auth/register');
    if (error.response?.status === 401 && !isAuthCall) {
      setToken(null);
      window.dispatchEvent(new Event('plateful:logout'));
    }
    return Promise.reject(error);
  }
);

export function getErrorMessage(error) {
  if (error.response?.data?.error?.message) return error.response.data.error.message;
  if (error.code === 'ECONNABORTED') return 'The server took too long to respond. Please try again.';
  if (!error.response) return 'Cannot reach the server. Check your connection and try again.';
  return 'Something went wrong. Please try again.';
}

// Turns the API's [{ field, message }] list into { field: message } for forms.
export function getFieldErrors(error) {
  const details = error.response?.data?.error?.details || [];
  return Object.fromEntries(details.map((d) => [d.field, d.message]));
}

export const authApi = {
  login: (data) => api.post('/auth/login', data).then((r) => r.data),
  register: (data) => api.post('/auth/register', data).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data.user),
};

export const donationApi = {
  available: (params) => api.get('/donations/available', { params }).then((r) => r.data.donations),
  mine: () => api.get('/donations/mine').then((r) => r.data.donations),
  create: (data) => api.post('/donations', data).then((r) => r.data.donation),
  claim: (id) => api.patch(`/donations/${id}/claim`).then((r) => r.data.donation),
  release: (id) => api.patch(`/donations/${id}/release`).then((r) => r.data.donation),
  pickedUp: (id) => api.patch(`/donations/${id}/picked-up`).then((r) => r.data.donation),
  cancel: (id) => api.patch(`/donations/${id}/cancel`).then((r) => r.data.donation),
};
