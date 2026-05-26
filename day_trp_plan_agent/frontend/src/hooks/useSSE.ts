import { useCallback, useRef, useState } from 'react';
import { fetchChatStream } from '../services/api';
import type { SSEEvent } from '../types';

export interface ToolCallInfo {
  name: string;
  input: string;
  output?: string;
  status: 'running' | 'done';
}

export interface StreamState {
  tokens: string;
  toolCalls: ToolCallInfo[];
  isStreaming: boolean;
  error: string | null;
  messageId: string | null;
}

interface StreamEntry extends StreamState {
  abort: () => void;
}

const EMPTY_STREAM: StreamState = {
  tokens: '',
  toolCalls: [],
  isStreaming: false,
  error: null,
  messageId: null,
};

export function useSSE() {
  const [streams, setStreams] = useState<Record<string, StreamEntry>>({});
  const abortRef = useRef<Record<string, AbortController>>({});

  /** Get stream state for a conversation, or empty state if none. */
  const getStream = useCallback(
    (conversationId: string | null): StreamState => {
      if (!conversationId) return EMPTY_STREAM;
      const s = streams[conversationId];
      if (!s) return EMPTY_STREAM;
      return {
        tokens: s.tokens,
        toolCalls: s.toolCalls,
        isStreaming: s.isStreaming,
        error: s.error,
        messageId: s.messageId,
      };
    },
    [streams],
  );

  /** Check whether any conversation has an active stream. */
  const hasActiveStream = useCallback(
    (conversationId: string | null): boolean => {
      if (!conversationId) return false;
      return streams[conversationId]?.isStreaming ?? false;
    },
    [streams],
  );

  /** Start a stream for a conversation. Replaces any existing stream for the same ID. */
  const start = useCallback(
    async (conversationId: string, content: string) => {
      // Abort previous stream for this conversation (if re-sending)
      abortRef.current[conversationId]?.abort();

      const abortController = new AbortController();
      abortRef.current[conversationId] = abortController;

      const fresh: StreamEntry = {
        tokens: '',
        toolCalls: [],
        isStreaming: true,
        error: null,
        messageId: null,
        abort: () => abortController.abort(),
      };

      setStreams(prev => ({ ...prev, [conversationId]: fresh }));

      // Process SSE in background — continues even when user switches conversations
      try {
        for await (const raw of fetchChatStream(conversationId, content, abortController.signal)) {
          if (abortController.signal.aborted) break;

          try {
            const event: SSEEvent = JSON.parse(raw);
            setStreams(prev => {
              const cur = prev[conversationId];
              if (!cur) return prev;

              switch (event.type) {
                case 'token':
                  return {
                    ...prev,
                    [conversationId]: {
                      ...cur,
                      tokens: cur.tokens + (event.content || ''),
                    },
                  };

                case 'tool_start':
                  return {
                    ...prev,
                    [conversationId]: {
                      ...cur,
                      toolCalls: [
                        ...cur.toolCalls,
                        {
                          name: event.name || 'unknown',
                          input: event.input || '',
                          output: '',
                          status: 'running' as const,
                        },
                      ],
                    },
                  };

                case 'tool_end':
                  return {
                    ...prev,
                    [conversationId]: {
                      ...cur,
                      toolCalls: cur.toolCalls.map(tc =>
                        tc.name === event.name && tc.status === 'running'
                          ? { ...tc, output: event.output || '', status: 'done' as const }
                          : tc,
                      ),
                    },
                  };

                case 'error':
                  return {
                    ...prev,
                    [conversationId]: {
                      ...cur,
                      error: event.message || '未知错误',
                      isStreaming: false,
                    },
                  };

                case 'done':
                  return {
                    ...prev,
                    [conversationId]: {
                      ...cur,
                      isStreaming: false,
                      messageId: event.message_id || null,
                    },
                  };

                default:
                  return prev;
              }
            });
          } catch {
            // Skip malformed SSE lines
          }
        }
      } catch (err) {
        if (!abortController.signal.aborted) {
          setStreams(prev => {
            const cur = prev[conversationId];
            if (!cur) return prev;
            return {
              ...prev,
              [conversationId]: {
                ...cur,
                error: err instanceof Error ? err.message : '连接失败',
                isStreaming: false,
              },
            };
          });
        }
      }

      // Ensure isStreaming is false when generator exits
      setStreams(prev => {
        const cur = prev[conversationId];
        if (!cur) return prev;
        if (!cur.isStreaming) return prev; // already handled by done/error
        return {
          ...prev,
          [conversationId]: { ...cur, isStreaming: false },
        };
      });

      delete abortRef.current[conversationId];
    },
    [],
  );

  /** Remove stream state for a conversation (e.g. on delete). */
  const reset = useCallback(
    (conversationId: string) => {
      abortRef.current[conversationId]?.abort();
      delete abortRef.current[conversationId];
      setStreams(prev => {
        const { [conversationId]: _, ...rest } = prev;
        return rest;
      });
    },
    [],
  );

  return { streams, getStream, hasActiveStream, start, reset };
}
