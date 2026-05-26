import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { Sidebar } from '../components/Sidebar';
import { ChatArea } from '../components/ChatArea';
import { useAuth } from '../hooks/useAuth';
import { useSSE } from '../hooks/useSSE';
import * as api from '../services/api';
import type { Message, Conversation } from '../types';

export function ChatPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const sse = useSSE();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);

  // Load conversations on mount
  useEffect(() => {
    api.listConversations().then(setConversations).catch(console.error);
  }, []);

  // Load messages when active conversation changes
  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    api.getConversation(activeId)
      .then(detail => setMessages(detail.messages))
      .catch(console.error);
  }, [activeId]);

  // Reload conversation list whenever any stream changes (for updated_at)
  useEffect(() => {
    const keys = Object.keys(sse.streams);
    if (keys.length === 0) return;
    api.listConversations().then(setConversations).catch(console.error);
  }, [sse.streams]);

  // Reload active conversation messages when its stream finishes
  const activeStream = sse.getStream(activeId);
  const prevStreamingRef = useRef(activeStream.isStreaming);

  useEffect(() => {
    const wasStreaming = prevStreamingRef.current;
    const isNowStreaming = activeStream.isStreaming;
    prevStreamingRef.current = isNowStreaming;

    if (wasStreaming && !isNowStreaming && activeId) {
      api.getConversation(activeId)
        .then(detail => setMessages(detail.messages))
        .catch(console.error);
    }
  }, [activeStream.isStreaming, activeId]);

  const handleNew = useCallback(async () => {
    try {
      const detail = await api.createConversation();
      setConversations(prev => [{
        id: detail.id,
        title: detail.title,
        created_at: detail.created_at,
        updated_at: detail.updated_at,
        message_count: 0,
      }, ...prev]);
      setActiveId(detail.id);
    } catch (err) {
      console.error('Failed to create conversation', err);
    }
  }, []);

  const handleSelect = useCallback((id: string) => {
    setActiveId(id);
  }, []);

  const handleDelete = useCallback(async (id: string) => {
    try {
      sse.reset(id);
      await api.deleteConversation(id);
      setConversations(prev => prev.filter(c => c.id !== id));
      if (activeId === id) {
        setActiveId(null);
        setMessages([]);
      }
    } catch (err) {
      console.error('Failed to delete', err);
    }
  }, [activeId, sse]);

  const handleSend = useCallback(async (content: string) => {
    let targetId = activeId;

    // Don't allow sending while this conversation is already streaming
    if (targetId && sse.hasActiveStream(targetId)) return;

    if (!targetId) {
      try {
        const detail = await api.createConversation();
        setConversations(prev => [{
          id: detail.id,
          title: detail.title,
          created_at: detail.created_at,
          updated_at: detail.updated_at,
          message_count: 0,
        }, ...prev]);
        targetId = detail.id;
        setActiveId(detail.id);
      } catch (err) {
        console.error('Failed to create conversation', err);
        return;
      }
    }

    // Add user message optimistically
    const tempUserMsg: Message = {
      id: 'temp-' + Date.now(),
      role: 'user',
      content,
      created_at: new Date().toISOString(),
    };
    setMessages(prev => [...prev, tempUserMsg]);

    await sse.start(targetId, content);
  }, [activeId, sse]);

  const handleLogout = useCallback(() => {
    logout();
    navigate('/');
  }, [logout, navigate]);

  return (
    <Layout>
      <Sidebar
        user={user}
        conversations={conversations}
        activeId={activeId}
        onSelect={handleSelect}
        onDelete={handleDelete}
        onNew={handleNew}
        onLogout={handleLogout}
      />
      <ChatArea
        messages={messages}
        streamingTokens={activeStream.tokens}
        streamingToolCalls={activeStream.toolCalls}
        isStreaming={activeStream.isStreaming}
        streamError={activeStream.error}
        onSend={handleSend}
        onDismissError={() => {
          if (activeId) sse.reset(activeId);
        }}
      />
    </Layout>
  );
}
