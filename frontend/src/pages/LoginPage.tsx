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
    <div className="min-h-screen w-full studio-canvas text-ivory flex flex-col lg:flex-row">
      {/* Left Editorial Hero Artwork (fills 52% desktop height with zero blank void) */}
      <div className="relative hidden lg:block lg:w-[54%] min-h-screen overflow-hidden border-r border-line">
        <img
          src="/images/login-hero.jpg"
          alt="Chess Coach tactical studio illustration"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        {/* Smooth scrims blending artwork edges cleanly into the graphite canvas */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#111317] via-[#111317]/30 to-[#111317]/45" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#111317]/20 via-transparent to-[#111317]/85" />

        <div className="relative z-10 h-full flex flex-col justify-between p-10">
          <div className="flex items-center gap-2.5">
            <img
              src="/images/brand-emblem.png"
              alt="Chess Coach"
              className="w-8 h-8 object-contain"
            />
            <span className="font-display text-[17px] font-semibold tracking-tight text-ivory">
              Chess Coach
            </span>
          </div>

          <div className="max-w-md space-y-4">
            <h2 className="font-display text-[36px] font-medium tracking-tight text-ivory leading-[1.12]">
              Clear engine insight, explained in plain language.
            </h2>
            <p className="text-sm text-ivory-muted leading-relaxed">
              Import PGN games, inspect Stockfish evaluations move by move, and review tactical turning points with your choice of LLM.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-[#171a20]/80 border border-white/10 text-ivory-muted backdrop-blur-sm">
                Stockfish 16 UCI
              </span>
              <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-[#171a20]/80 border border-white/10 text-ivory-muted backdrop-blur-sm">
                Move annotations
              </span>
              <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-[#171a20]/80 border border-white/10 text-ivory-muted backdrop-blur-sm">
                BYOK Coach
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Auth Column */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[380px] floating-panel rounded-xl p-8">
          <div className="flex items-center gap-2.5 mb-7">
            <img
              src="/images/brand-emblem.png"
              alt="Chess Coach"
              className="w-9 h-9 object-contain"
            />
            <div>
              <div className="font-display text-[20px] font-medium tracking-tight text-ivory leading-tight">
                {isRegister ? 'Create your account' : 'Welcome back'}
              </div>
              <div className="text-xs text-ivory-muted/90 mt-0.5">
                {isRegister
                  ? 'Save PGN games and review threads.'
                  : 'Sign in to Chess Coach studio.'}
              </div>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-md border border-[#d94848]/40 bg-[#d94848]/10 px-3 py-2 text-xs text-[#f28b8b]">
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
                  className="w-full bg-obsidian border border-line focus:border-accent focus:outline-none rounded-md px-3 py-2.5 text-[13px] text-ivory placeholder-ivory-faint transition"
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
                className="w-full bg-obsidian border border-line focus:border-accent focus:outline-none rounded-md px-3 py-2.5 text-[13px] text-ivory placeholder-ivory-faint transition"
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
                className="w-full bg-obsidian border border-line focus:border-accent focus:outline-none rounded-md px-3 py-2.5 text-[13px] text-ivory placeholder-ivory-faint transition"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 rounded-md bg-accent hover:bg-accent-hover text-[13px] font-semibold text-accent-ink transition cursor-pointer disabled:opacity-50 mt-1 shadow-[0_6px_18px_rgba(201,154,73,0.22)]"
            >
              {loading ? 'Connecting…' : isRegister ? 'Create account' : 'Sign in'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-line flex items-center justify-between text-xs">
            <span className="text-ivory-muted/90">
              {isRegister ? 'Already registered?' : 'New here?'}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsRegister(!isRegister);
                setError(null);
              }}
              className="font-medium text-accent-soft hover:text-ivory transition cursor-pointer"
            >
              {isRegister ? 'Sign in' : 'Create account'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
