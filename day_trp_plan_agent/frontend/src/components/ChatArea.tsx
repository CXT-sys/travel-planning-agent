import { useEffect, useRef } from 'react';
import { MessageBubble } from './MessageBubble';
import { ChatInput } from './ChatInput';
import { ErrorBanner } from './ErrorBanner';
import type { Message } from '../types';
import type { ToolCallInfo } from '../hooks/useSSE';

interface Props {
  messages: Message[];
  streamingTokens: string;
  streamingToolCalls: ToolCallInfo[];
  isStreaming: boolean;
  streamError: string | null;
  onSend: (content: string) => void;
  onDismissError: () => void;
}

export function ChatArea({
  messages,
  streamingTokens,
  streamingToolCalls,
  isStreaming,
  streamError,
  onSend,
  onDismissError,
}: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingTokens, streamingToolCalls]);

  const isEmpty = messages.length === 0 && !isStreaming;

  return (
    <div className="flex-1 flex flex-col h-full bg-gray-50">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-3xl mx-auto">
          {isEmpty && (
            <div className="text-center py-20">
              <h2 className="text-2xl font-bold text-gray-800 mb-2">旅行规划助手</h2>
              <p className="text-gray-500 mb-8">
                告诉我你的旅行需求，我来帮你规划完美行程
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-lg mx-auto">
                {[
                  '帮我规划北京三日游',
                  '推荐杭州周末游玩路线',
                  '我想去成都吃美食，两天怎么玩',
                  '带父母去云南七天游怎么安排',
                ].map(example => (
                  <button
                    key={example}
                    onClick={() => onSend(example)}
                    className="text-left px-4 py-3 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-white hover:border-blue-300 transition bg-white/50"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          )}

          {streamError && (
            <div className="mb-4">
              <ErrorBanner message={streamError} onDismiss={onDismissError} />
            </div>
          )}

          {messages.map(msg => (
            <MessageBubble
              key={msg.id}
              role={msg.role}
              content={msg.content}
            />
          ))}

          {isStreaming && (
            <MessageBubble
              role="assistant"
              content={streamingTokens}
              toolCalls={streamingToolCalls}
              isStreaming
            />
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Input */}
      <ChatInput onSend={onSend} disabled={isStreaming} />
    </div>
  );
}
