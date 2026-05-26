import type {
  Conversation,
  ConversationDetail,
  GuestResponse,
  TokenResponse,
  User,
} from '../types';

const BASE = '/api';

function authHeaders(): Record<string, string> {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { detail?: string }).detail || `请求失败 (${res.status})`);
  }
  return res.json();
}

// Auth
export async function register(
  username: string,
  password: string,
  email?: string
): Promise<TokenResponse> {
  const res = await fetch(`${BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, email }),
  });
  return handleResponse<TokenResponse>(res);
}

export async function login(username: string, password: string): Promise<TokenResponse> {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return handleResponse<TokenResponse>(res);
}

export async function guestLogin(): Promise<GuestResponse> {
  const res = await fetch(`${BASE}/auth/guest`, { method: 'POST' });
  return handleResponse<GuestResponse>(res);
}

export async function getMe(): Promise<User> {
  const res = await fetch(`${BASE}/auth/me`, { headers: authHeaders() });
  return handleResponse<User>(res);
}

// Conversations
export async function listConversations(): Promise<Conversation[]> {
  const res = await fetch(`${BASE}/conversations`, { headers: authHeaders() });
  return handleResponse<Conversation[]>(res);
}

export async function createConversation(title?: string): Promise<ConversationDetail> {
  const res = await fetch(`${BASE}/conversations`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: title || '新对话' }),
  });
  return handleResponse<ConversationDetail>(res);
}

export async function getConversation(id: string): Promise<ConversationDetail> {
  const res = await fetch(`${BASE}/conversations/${id}`, { headers: authHeaders() });
  return handleResponse<ConversationDetail>(res);
}

export async function updateConversationTitle(
  id: string,
  title: string
): Promise<ConversationDetail> {
  const res = await fetch(`${BASE}/conversations/${id}`, {
    method: 'PATCH',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  });
  return handleResponse<ConversationDetail>(res);
}

export async function deleteConversation(id: string): Promise<void> {
  const res = await fetch(`${BASE}/conversations/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) {
    throw new Error('删除失败');
  }
}

// SSE Chat
export async function* fetchChatStream(
  conversationId: string,
  content: string,
  signal?: AbortSignal,
): AsyncGenerator<string, void, unknown> {
  const token = localStorage.getItem('token');
  const res = await fetch(`${BASE}/conversations/${conversationId}/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ content }),
    signal,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { detail?: string }).detail || '请求失败');
  }

  const reader = res.body?.getReader();
  if (!reader) throw new Error('无法读取响应流');

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (line.startsWith('data: ')) {
        yield line.slice(6);
      }
    }
  }

  if (buffer.startsWith('data: ')) {
    yield buffer.slice(6);
  }
}
