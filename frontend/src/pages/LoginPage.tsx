import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import { authApi } from '../api/authApi';

export default function LoginPage() {
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);

  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (isRegister) {
        await authApi.register({ email, username, password });
      }

      const { token } = await authApi.login({ email, password });
      login(
        { id: email, email, username: isRegister ? username : email.split('@')[0] },
        token
      );
      navigate('/games');
    } catch (err: any) {
      const message = err.response?.data?.message || err.message || 'Authentication failed';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full pine-canvas text-ivory flex flex-col lg:flex-row">
      {/* Left Editorial Panel (Desktop) */}
      <div className="hidden lg:flex lg:w-1/2 border-r border-line/70 flex-col justify-between p-12">
        <div className="text-sm font-semibold tracking-tight text-ivory">Chess Coach</div>

        <div className="flex flex-col items-start gap-6">
          <div className="flex items-end gap-2.5">
            <div className="w-16 h-16 rounded-[6px] bg-peach flex items-center justify-center p-1.5 border border-ivory/20">
              <img src="/pieces/bK.png" alt="" className="w-full h-full object-contain" />
            </div>
            <div className="w-16 h-16 rounded-[6px] bg-mint-soft flex items-center justify-center p-1.5 border border-ivory/20">
              <img src="/pieces/wN.png" alt="" className="w-full h-full object-contain" />
            </div>
          </div>
          <div className="max-w-sm">
            <h2 className="text-2xl font-semibold tracking-tight text-ivory leading-snug">
              Engine evaluation paired with plain-language position review.
            </h2>
            <p className="text-sm text-ivory-muted mt-2 leading-relaxed">
              Import PGN games, step through candidate lines, and inspect tactical turning points.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-4 w-32 h-8 border border-line-strong overflow-hidden rounded-[2px]">
          <div className="bg-board-light" />
          <div className="bg-board-dark" />
          <div className="bg-board-light" />
          <div className="bg-board-dark" />
        </div>
      </div>

      {/* Right Auth Column */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[340px]">
          <div className="flex items-center gap-2.5 mb-8 lg:hidden">
            <img src="/pieces/wN.png" alt="" className="w-8 h-8 object-contain" />
            <span className="text-base font-semibold tracking-tight text-ivory">Chess Coach</span>
          </div>

          <h1 className="text-xl font-semibold tracking-tight text-ivory">
            {isRegister ? 'Create account' : 'Sign in'}
          </h1>
          <p className="text-xs text-ivory-faint mt-1.5 mb-6">
            {isRegister
              ? 'Save uploaded games and analysis threads.'
              : 'Continue to your games and analysis board.'}
          </p>

          {error && (
            <div className="mb-4 border-l-2 border-peach bg-peach/10 px-3 py-2 text-xs text-peach-soft">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-ivory-muted">
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="magnus"
                  className="w-full bg-panel border border-line focus:border-line-strong focus:outline-none rounded px-3 py-2 text-[13px] text-ivory placeholder-ivory-faint"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ivory-muted">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-panel border border-line focus:border-line-strong focus:outline-none rounded px-3 py-2 text-[13px] text-ivory placeholder-ivory-faint"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ivory-muted">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-panel border border-line focus:border-line-strong focus:outline-none rounded px-3 py-2 text-[13px] text-ivory placeholder-ivory-faint"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 rounded bg-mint-deep hover:bg-mint-deep-hover text-[13px] font-medium text-ivory transition cursor-pointer disabled:opacity-50 mt-1"
            >
              {loading ? 'Connecting…' : isRegister ? 'Create account' : 'Sign in'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-line text-center">
            <button
              type="button"
              onClick={() => {
                setIsRegister(!isRegister);
                setError(null);
              }}
              className="text-xs text-ivory-muted hover:text-ivory transition cursor-pointer"
            >
              {isRegister ? 'Already have an account? Sign in' : 'Need an account? Register'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
