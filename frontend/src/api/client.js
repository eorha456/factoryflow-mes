const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const AUTH_TOKEN_KEY = 'factoryflow_auth_token';

export function getAuthToken() {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function clearAuthToken() {
  setAuthToken('');
}

function buildQuery(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, String(value));
    }
  });
  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

function formatErrorMessage(payload, fallbackMessage) {
  if (!payload) {
    return fallbackMessage;
  }
  const baseMessage = payload.message || fallbackMessage;
  if (payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) {
    const details = Object.values(payload.data).filter(Boolean).join(' / ');
    if (details) {
      return `${baseMessage} (${details})`;
    }
  }
  return baseMessage;
}

export async function apiRequest(
  path,
  { method = 'GET', params, body, skipAuthRedirect = false } = {}
) {
  const url = `${API_BASE_URL}${path}${buildQuery(params)}`;
  const headers = {
    Accept: 'application/json',
  };

  const token = getAuthToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const options = {
    method,
    headers,
  };

  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new Error(
      '백엔드 API 서버에 연결할 수 없습니다. 무료 서버가 깨어나는 중이거나 네트워크 연결 상태를 확인해 주세요.'
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (response.status === 401 && !skipAuthRedirect) {
    clearAuthToken();
    window.dispatchEvent(new CustomEvent('factoryflow:unauthorized'));
  }

  if (!response.ok || (payload && payload.success === false)) {
    throw new Error(formatErrorMessage(payload, `요청에 실패했습니다. (HTTP ${response.status})`));
  }

  return payload;
}
