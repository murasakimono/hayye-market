import React, { useState } from 'react';
import { api, setAuthToken } from '../api';
import type { AuthUser } from '../types';

interface Props {
  needsSetup: boolean;
  onAuthenticated: (user: AuthUser, isNewSignup?: boolean) => void;
}

export const AuthGate: React.FC<Props> = ({ needsSetup, onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>(needsSetup ? 'register' : 'login');
  const [username, setUsername] = useState(needsSetup ? 'metehan' : '');
  const [displayName, setDisplayName] = useState(needsSetup ? 'Metehan' : '');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === 'register'
          ? await api.register({
              username: username.trim(),
              display_name: displayName.trim() || username.trim(),
              password,
              invite_code: needsSetup ? undefined : inviteCode.trim(),
            })
          : await api.login(username.trim(), password);
      setAuthToken(res.token);
      onAuthenticated(res.user, mode === 'register');
    } catch (err) {
      setError(String(err instanceof Error ? err.message : err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-6 relative"
      style={{ background: 'var(--bg, #080A0D)', color: 'var(--ink, #F5F2EB)' }}
    >
      <div className="hayye-mesh-bg" aria-hidden="true">
        <div className="hayye-orb hayye-orb-1" />
        <div className="hayye-orb hayye-orb-2" />
      </div>

      <div
        className="relative z-10 w-full max-w-md rounded-3xl p-7 shadow-2xl glass-card"
        style={{ background: 'var(--surface-solid, #11141A)', border: '1px solid var(--border, rgba(255,255,255,0.1))' }}
      >
        <div className="flex items-center gap-3 mb-6">
          <img src="/hayye-icon.png" alt="Hayye Market" className="w-11 h-11 rounded-2xl" />
          <div>
            <h1 className="font-editorial text-3xl leading-none">Hayye Market</h1>
            <p className="text-xs mt-1" style={{ color: 'var(--muted, #8F96A3)' }}>
              {needsSetup
                ? 'İlk yönetici hesabını oluştur (mevcut ürünlerin bu hesaba bağlanır)'
                : 'Kişisel fiyat & stok takip alanına giriş yap'}
            </p>
          </div>
        </div>

        {!needsSetup && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full mb-5" style={{ background: 'var(--surface-2, rgba(255,255,255,0.05))' }}>
            <button
              type="button"
              onClick={() => { setMode('login'); setError(null); }}
              className="py-2 rounded-full text-xs font-semibold cursor-pointer transition"
              style={
                mode === 'login'
                  ? { background: 'var(--accent, #10B981)', color: 'var(--accent-ink, #07100C)' }
                  : { color: 'var(--muted, #8F96A3)' }
              }
            >
              Giriş Yap
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(null); }}
              className="py-2 rounded-full text-xs font-semibold cursor-pointer transition"
              style={
                mode === 'register'
                  ? { background: 'var(--accent, #10B981)', color: 'var(--accent-ink, #07100C)' }
                  : { color: 'var(--muted, #8F96A3)' }
              }
            >
              Davet Koduyla Kayıt
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && !needsSetup && (
            <div>
              <label className="block text-[11px] mb-1" style={{ color: 'var(--muted)' }}>
                Davet Kodu
              </label>
              <input
                required
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="Örn. ILAYDA-HAYYE veya HAYYE-DOST"
                className="w-full px-4 py-2.5 rounded-xl text-sm font-mono-num focus:outline-none"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              />
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="block text-[11px] mb-1" style={{ color: 'var(--muted)' }}>
                Görünen İsim
              </label>
              <input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Örn. İlayda"
                className="w-full px-4 py-2.5 rounded-xl text-sm focus:outline-none"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] mb-1" style={{ color: 'var(--muted)' }}>
              Kullanıcı Adı
            </label>
            <input
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="metehan"
              className="w-full px-4 py-2.5 rounded-xl text-sm focus:outline-none"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            />
          </div>

          <div>
            <label className="block text-[11px] mb-1" style={{ color: 'var(--muted)' }}>
              Şifre
            </label>
            <input
              required
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              className="w-full px-4 py-2.5 rounded-xl text-sm focus:outline-none"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            />
          </div>

          {error && (
            <div className="px-3.5 py-2 rounded-xl text-xs bg-rose-500/15 border border-rose-400/30 text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl text-sm font-semibold cursor-pointer transition disabled:opacity-50"
            style={{ background: 'var(--accent, #10B981)', color: 'var(--accent-ink, #07100C)' }}
          >
            {loading
              ? 'İşleniyor...'
              : needsSetup
              ? 'Yönetici Hesabını Oluştur'
              : mode === 'login'
              ? 'Giriş Yap'
              : 'Hesap Oluştur'}
          </button>
        </form>
      </div>
    </div>
  );
};
