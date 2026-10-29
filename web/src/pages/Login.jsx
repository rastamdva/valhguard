import { useState } from 'react';
import { ArrowRight, Shield, Sparkles, Zap } from 'lucide-react';
import { api } from '../api.js';
import { LanguageSwitcher, useT } from '../i18n.jsx';
import { ThemeToggle } from '../theme.jsx';
import { Button, ErrorNote, Field, Input, cx } from '../ui.jsx';

export function Logo({ small }) {
  const t = useT();
  return (
    <div className="flex items-center gap-3">
      <span className={cx('grid shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-aurora-500 to-flare-500 btn-glow', small ? 'size-8' : 'size-11')}>
        <Shield className={cx('text-white', small ? 'size-4' : 'size-5')} strokeWidth={2.4} />
      </span>
      <div className="leading-tight">
        <div className={cx('brand-title text-ink-100', small ? 'text-sm' : 'text-base')}>ValhGuard</div>
        {!small && <div className="text-[11px] text-ink-400">{t("Панель администратора")}</div>}
      </div>
    </div>
  );
}

export default function Login({ onLogin }) {
  const t = useT();
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api('/auth/login', { method: 'POST', body: form });
      onLogin(r.user);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative grid min-h-full place-items-center overflow-hidden px-4 py-10">
      <div className="pointer-events-none absolute -left-32 top-10 size-96 rounded-full bg-flare-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-0 size-96 rounded-full bg-ice-500/15 blur-3xl" />

      <div className="relative w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mb-4 flex justify-center">
            <Logo />
          </div>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
            <span className="text-gradient">{t('Твой сервер.')}</span>
            <br />
            <span className="text-ink-100">{t('Под контролем.')}</span>
          </h1>
          <p className="mt-3 text-sm text-ink-400">{t('Управляй Valheim-сервером из браузера: игроки, мир, события и журналы.')}</p>
        </div>

        <form onSubmit={submit} className="glass rounded-3xl p-7 elev-2">
          <div className="space-y-4">
            <Field label={t('Логин')}>
              <Input autoComplete="username" autoFocus value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
            </Field>
            <Field label={t('Пароль')}>
              <Input type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </Field>
            <ErrorNote error={error} />
            <Button type="submit" variant="primary" icon={ArrowRight} loading={busy} className="w-full py-3" disabled={!form.username || !form.password}>
              {t('Войти')}
            </Button>
          </div>
        </form>

        <div className="mt-6 flex items-center justify-center gap-5 text-xs text-ink-500">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="size-3.5 text-flare-400" />
            {t('Журнал действий')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Zap className="size-3.5 text-ice-400" />
            {t('RCON в реальном времени')}
          </span>
        </div>
        <div className="mt-4 flex items-center justify-center gap-4">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </div>
    </div>
  );
}
