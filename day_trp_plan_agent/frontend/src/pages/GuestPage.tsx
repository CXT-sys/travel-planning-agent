import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export function GuestPage() {
  const { loginAsGuest, user } = useAuth();
  const navigate = useNavigate();
  const called = useRef(false);

  useEffect(() => {
    if (called.current) return;
    called.current = true;

    async function enter() {
      try {
        await loginAsGuest();
      } catch {
        navigate('/');
      }
    }
    enter();
  }, [loginAsGuest, navigate]);

  useEffect(() => {
    if (user) navigate('/chat', { replace: true });
  }, [user, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin h-8 w-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4" />
        <p className="text-gray-500">正在创建游客账号...</p>
      </div>
    </div>
  );
}
