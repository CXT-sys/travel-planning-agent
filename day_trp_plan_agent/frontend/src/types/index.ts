export interface User {
  id: string;
  username: string | null;
  email: string | null;
  is_guest: boolean;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface GuestResponse extends TokenResponse {
  guest_token: string;
}

export interface Conversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  message_count: number;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'tool';
  content: string;
  tool_name?: string | null;
  tool_input?: Record<string, unknown> | null;
  created_at: string;
}

export interface ConversationDetail {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  messages: Message[];
}

export interface SSEEvent {
  type: 'token' | 'tool_start' | 'tool_end' | 'error' | 'done';
  content?: string;
  name?: string;
  input?: string;
  output?: string;
  message?: string;
  message_id?: string;
}
