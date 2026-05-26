import { ThreadItem } from './ThreadItem';
import type { Conversation } from '../types';

interface Props {
  user: { username?: string | null; is_guest?: boolean } | null;
  conversations: Conversation[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onNew: () => void;
  onLogout: () => void;
}

export function Sidebar({
  user,
  conversations,
  activeId,
  onSelect,
  onDelete,
  onNew,
  onLogout,
}: Props) {
  const displayName = user?.username || '游客用户';

  return (
    <aside className="w-64 h-full bg-gray-50 border-r border-gray-200 flex flex-col">
      {/* User info */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center text-sm font-medium">
              {displayName[0]?.toUpperCase() || 'U'}
            </div>
            <div className="text-sm">
              <p className="font-medium text-gray-800 truncate max-w-[120px]">{displayName}</p>
              <p className="text-xs text-gray-400">{user?.is_guest ? '游客' : '用户'}</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="text-gray-400 hover:text-gray-600 transition text-xs"
            title="退出登录"
          >
            退出
          </button>
        </div>
      </div>

      {/* New chat button */}
      <div className="p-3">
        <button
          onClick={onNew}
          className="w-full py-2 border border-gray-300 rounded-lg text-sm text-gray-600 hover:bg-gray-100 transition flex items-center justify-center gap-2"
        >
          <span>+</span> 新建对话
        </button>
      </div>

      {/* Thread list */}
      <div className="flex-1 overflow-y-auto px-2 space-y-0.5">
        {conversations.map(conv => (
          <ThreadItem
            key={conv.id}
            conversation={conv}
            isActive={conv.id === activeId}
            onClick={() => onSelect(conv.id)}
            onDelete={() => onDelete(conv.id)}
          />
        ))}
        {conversations.length === 0 && (
          <p className="text-center text-gray-400 text-sm py-8">
            暂无对话<br />点击上方按钮开始
          </p>
        )}
      </div>
    </aside>
  );
}
