const API_BASE = /^(127\.0\.0\.1|localhost)$/.test(window.location.hostname)
  ? 'http://127.0.0.1:8787'
  : 'https://reportmode-request-board.report-request-board.workers.dev';

type LoungeTool = {
  id: string;
  name: string;
  enabled: boolean;
  cost: number;
  provider: string;
  model: string;
  apiKeyConfigured: boolean;
};

type LoungeUser = {
  email: string;
  name: string;
  picture: string;
  role: 'member' | 'admin';
  isAdmin: boolean;
  balance: number;
};

export type LoungeSnapshot = {
  loading: boolean;
  loginReady: boolean;
  authenticated: boolean;
  user: LoungeUser | null;
  tool: LoungeTool | null;
  error: string;
};

type GoogleIdentity = {
  initialize(options: { client_id: string; callback: (response: { credential?: string }) => void; auto_select?: boolean }): void;
  renderButton(element: HTMLElement, options: Record<string, string | number>): void;
  disableAutoSelect?(): void;
};

type LoungeWindow = Window & typeof globalThis & {
  google?: { accounts?: { id?: GoogleIdentity } };
};

const ERRORS: Record<string, string> = {
  login_required: 'Google 로그인이 필요합니다.',
  google_login_not_configured: 'Google 로그인 설정이 아직 완료되지 않았습니다.',
  invalid_google_token: '로그인 시간이 만료되었습니다. 다시 로그인해 주세요.',
  insufficient_builds: '빌드가 부족합니다. 게시판에 글을 작성하면 1빌드가 적립됩니다.',
  tool_disabled: '관리자가 웹툰 제작기를 아직 활성화하지 않았습니다.',
  tool_not_configured: '관리자 API 설정이 아직 완료되지 않았습니다.',
  provider_request_failed: '연결된 AI 서비스 요청에 실패했습니다. 사용량과 관리자 설정을 확인해 주세요.',
  empty_provider_response: 'AI가 빈 결과를 반환했습니다.',
};

let credential = '';
let configClientId = '';
let currentState: LoungeSnapshot = {
  loading: true,
  loginReady: false,
  authenticated: false,
  user: null,
  tool: null,
  error: '',
};
const listeners = new Set<() => void>();

function publish(patch: Partial<LoungeSnapshot>) {
  currentState = { ...currentState, ...patch };
  listeners.forEach((listener) => listener());
}

function toolFrom(items: unknown) {
  return Array.isArray(items) ? (items.find((item) => item && typeof item === 'object' && (item as LoungeTool).id === 'webtoon') as LoungeTool | undefined) || null : null;
}

function readableError(code: unknown, fallback = '요청을 처리하지 못했습니다.') {
  return ERRORS[String(code || '')] || fallback;
}

async function apiRequest(path: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (credential) headers.set('Authorization', `Bearer ${credential}`);
  let response: Response;
  try {
    response = await fetch(API_BASE + path, { cache: 'no-store', ...options, headers });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw Object.assign(new Error('생성 서버와 연결이 끊어졌습니다. 페이지를 새로고침한 뒤 다시 시도해 주세요.'), { code: 'network_error' });
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) logoutLounge(false);
    const error = new Error(readableError(body?.error, body?.message));
    Object.assign(error, { code: body?.error || 'request_failed', status: response.status });
    throw error;
  }
  return body;
}

async function acceptCredential(nextCredential: string) {
  credential = String(nextCredential || '');
  if (!credential) throw new Error(ERRORS.login_required);
  try {
    const body = await apiRequest('/lounge/me');
    publish({
      authenticated: true,
      user: body.user || null,
      tool: toolFrom(body.tools),
      error: '',
    });
  } catch (error) {
    credential = '';
    publish({ authenticated: false, user: null, error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
}

function requestParentSession() {
  if (window.parent === window) return;
  window.parent.postMessage({ type: 'builders-lounge:request-auth' }, window.location.origin);
}

function bindParentBridge() {
  window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin || event.source !== window.parent) return;
    if (event.data?.type !== 'builders-lounge:auth') return;
    const nextCredential = String(event.data.credential || '');
    if (!nextCredential) return;
    void acceptCredential(nextCredential).catch(() => undefined);
  });
  requestParentSession();
}

async function initialize() {
  bindParentBridge();
  try {
    const body = await apiRequest('/lounge/config');
    configClientId = String(body.googleClientId || '');
    publish({
      loading: false,
      loginReady: Boolean(body.loginReady),
      tool: toolFrom(body.tools),
      error: '',
    });
    requestParentSession();
  } catch (error) {
    publish({ loading: false, error: error instanceof Error ? error.message : String(error) });
  }
}

function waitForGoogle(attempt = 0): Promise<GoogleIdentity> {
  const identity = (window as LoungeWindow).google?.accounts?.id;
  if (identity) return Promise.resolve(identity);
  if (attempt >= 80) return Promise.reject(new Error('Google 로그인 모듈을 불러오지 못했습니다.'));
  return new Promise((resolve) => window.setTimeout(resolve, 100)).then(() => waitForGoogle(attempt + 1));
}

export async function renderLoungeGoogleButton(container: HTMLElement) {
  if (!configClientId) throw new Error(ERRORS.google_login_not_configured);
  const googleIdentity = await waitForGoogle();
  googleIdentity.initialize({
    client_id: configClientId,
    callback: (response) => {
      void acceptCredential(String(response?.credential || '')).catch((error) => {
        publish({ error: error instanceof Error ? error.message : String(error) });
      });
    },
    auto_select: false,
  });
  container.replaceChildren();
  googleIdentity.renderButton(container, {
    theme: 'outline',
    size: 'large',
    shape: 'pill',
    text: 'signin_with',
    logo_alignment: 'left',
    locale: 'ko',
    width: Math.min(320, Math.max(220, container.clientWidth || 280)),
  });
}

export function logoutLounge(notify = true) {
  credential = '';
  try { (window as LoungeWindow).google?.accounts?.id?.disableAutoSelect?.(); } catch { /* 선택 기억 해제가 실패해도 로컬 로그아웃은 유지합니다. */ }
  publish({ authenticated: false, user: null, error: notify ? '로그아웃되었습니다.' : '' });
}

export async function generateWithLounge(prompt: string, signal?: AbortSignal) {
  if (!credential || !currentState.user) throw new Error(ERRORS.login_required);
  const requestId = crypto.randomUUID();
  const body = await apiRequest('/lounge/tools/webtoon/generate', {
    method: 'POST',
    signal,
    headers: { 'X-Request-Id': requestId },
    body: JSON.stringify({ requestId, input: { prompt } }),
  });
  const balance = Number(body.balance || 0);
  publish({ user: currentState.user ? { ...currentState.user, balance } : null, error: '' });
  if (window.parent !== window) {
    window.parent.postMessage({ type: 'builders-lounge:balance', balance }, window.location.origin);
  }
  const text = String(body.result?.text || '');
  if (!text) throw new Error(ERRORS.empty_provider_response);
  return text;
}

export function getLoungeSnapshot() {
  return currentState;
}

export function subscribeLounge(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

void initialize();
