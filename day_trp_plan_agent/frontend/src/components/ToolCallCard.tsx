import { useState } from 'react';

interface Props {
  name: string;
  input: string;
  output?: string;
  status: 'running' | 'done';
}

export function ToolCallCard({ name, input, output, status }: Props) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="my-2 border border-gray-200 rounded-lg overflow-hidden text-sm">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-2 px-3 py-2 bg-gray-50 hover:bg-gray-100 transition text-left"
      >
        <span className="text-gray-500">{expanded ? '▼' : '▶'}</span>
        <span className="font-medium text-gray-700">调用工具: {name}</span>
        {status === 'running' ? (
          <span className="ml-auto flex items-center gap-1 text-blue-600">
            <span className="h-2 w-2 bg-blue-500 rounded-full animate-pulse" />
            执行中
          </span>
        ) : (
          <span className="ml-auto text-green-600 text-xs">完成</span>
        )}
      </button>
      {expanded && (
        <div className="p-3 space-y-2 bg-white text-xs">
          <div>
            <p className="font-medium text-gray-500 mb-1">输入参数:</p>
            <pre className="bg-gray-50 p-2 rounded whitespace-pre-wrap break-all text-gray-700">
              {input}
            </pre>
          </div>
          {output && (
            <div>
              <p className="font-medium text-gray-500 mb-1">返回结果:</p>
              <pre className="bg-gray-50 p-2 rounded whitespace-pre-wrap break-all text-gray-700 max-h-40 overflow-y-auto">
                {output}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
