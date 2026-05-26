import { MarkdownView } from './MarkdownView';
import { ToolCallCard } from './ToolCallCard';
import type { ToolCallInfo } from '../hooks/useSSE';

interface Props {
  role: 'user' | 'assistant' | 'tool';
  content: string;
  toolCalls?: ToolCallInfo[];
  isStreaming?: boolean;
}

export function MessageBubble({ role, content, toolCalls, isStreaming }: Props) {
  if (role === 'tool') return null;

  const isUser = role === 'user';

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      <div
        className={`max-w-[75%] rounded-2xl px-4 py-3 ${
          isUser
            ? 'bg-blue-600 text-white rounded-br-md'
            : 'bg-white border border-gray-200 text-gray-800 rounded-bl-md shadow-sm'
        }`}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap text-sm leading-relaxed">{content}</p>
        ) : (
          <div>
            {content && (
              <MarkdownView
                content={content}
                className={isStreaming ? 'cursor-blink' : ''}
              />
            )}
            {toolCalls && toolCalls.length > 0 && (
              <div className="mt-2">
                {toolCalls.map((tc, i) => (
                  <ToolCallCard key={i} {...tc} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
