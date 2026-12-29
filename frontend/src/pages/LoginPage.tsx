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
      {/* Left Editorial Hero Artwork (fills 54% desktop width) */}
      <div className="relative hidden lg:block lg:w-[54%] min-h-screen overflow-hidden">
        <img
          src="/images/login-hero.jpg"
          alt="Chess Coach tactical studio illustration"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        {/* Smooth scrims blending artwork edges cleanly into the matte charcoal canvas */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#1b1b1a] via-[#1b1b1a]/30 to-[#1b1b1a]/45" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#1b1b1a]/20 via-transparent to-[#1b1b1a]/90" />

        <div className="relative z-10 h-full flex flex-col justify-between p-10">
          <div className="flex items-center gap-2.5">
            <img
              src="/images/brand-emblem.png"
              alt="Chess Coach"
              className="w-8 h-8 object-contain"
            />
            <span className="text-[17px] font-semibold tracking-tight text-ivory">
              Chess Coach
            </span>
          </div>

          <div className="max-w-md space-y-4">
            <h2 className="text-[36px] font-bold tracking-tight text-ivory leading-[1.12]">
              Clear engine insight, explained in plain language.
            </h2>
            <p className="text-sm text-ivory-muted leading-relaxed">
              Import PGN games, inspect Stockfish evaluations move by move, and review tactical turning points with your choice of LLM.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="text-[12px] font-medium px-3 py-1 rounded-full bg-[#252422]/85 text-ivory-muted backdrop-blur-sm">
                Stockfish 16 UCI
              </span>
              <span className="text-[12px] font-medium px-3 py-1 rounded-full bg-[#252422]/85 text-ivory-muted backdrop-blur-sm">
                Move annotations
              </span>
              <span className="text-[12px] font-medium px-3 py-1 rounded-full bg-[#252422]/85 text-ivory-muted backdrop-blur-sm">
                BYOK Coach
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Auth Column */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[380px] floating-panel rounded-[14px] p-8">
          <div className="flex items-center gap-3 mb-7">
            <img
              src="/images/brand-emblem.png"
              alt="Chess Coach"
              className="w-9 h-9 object-contain"
            />
            <div>
              <div className="text-[20px] font-bold tracking-tight text-ivory leading-tight">
                {isRegister ? 'Create your account' : 'Welcome back'}
              </div>
              <div className="text-[12px] text-ivory-muted mt-0.5">
                {isRegister
                  ? 'Save PGN games and review threads.'
                  : 'Sign in to Chess Coach studio.'}
              </div>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-[8px] bg-[#362825] px-3 py-2 text-[12px] text-[#e8a49c]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <div className="space-y-1.5">
                <label className="block text-[12px] font-medium text-ivory-muted">
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="magnus"
                  className="w-full bg-obsidian shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)] focus:shadow-[0_0_0_2px_rgba(46,162,223,0.45)] focus:outline-none rounded-[8px] px-3 py-2.5 text-[13px] text-ivory placeholder-ivory-faint transition"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-ivory-muted">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-obsidian shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)] focus:shadow-[0_0_0_2px_rgba(46,162,223,0.45)] focus:outline-none rounded-[8px] px-3 py-2.5 text-[13px] text-ivory placeholder-ivory-faint transition"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-ivory-muted">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-obsidian shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)] focus:shadow-[0_0_0_2px_rgba(46,162,223,0.45)] focus:outline-none rounded-[8px] px-3 py-2.5 text-[13px] text-ivory placeholder-ivory-faint transition"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary-sheen w-full h-10 rounded-[10px] bg-accent hover:bg-accent-hover text-[13px] font-semibold text-accent-ink transition cursor-pointer disabled:opacity-50 mt-1"
            >
              {loading ? 'Connecting…' : isRegister ? 'Create account' : 'Sign in'}
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between text-[12px]">
            <span className="text-ivory-muted">
              {isRegister ? 'Already registered?' : 'New here?'}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsRegister(!isRegister);
                setError(null);
              }}
              className="font-semibold text-accent-soft hover:text-ivory transition cursor-pointer"
            >
              {isRegister ? 'Sign in' : 'Create account'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
