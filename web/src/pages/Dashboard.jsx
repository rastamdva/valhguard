import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Archive, Boxes, CalendarDays, Copy, Cpu, Gamepad2, Gauge, HardDrive, MemoryStick, Monitor, MessageSquare, Play, RefreshCw, RotateCw, Save, ScrollText, Square, SquareTerminal, Swords, TriangleAlert, Users } from 'lucide-react';
import { api, formatBytes, formatDate, formatDuration, formatNumber, useApi } from '../api.js';
import { useCan } from '../auth.jsx';
import { HistoryList, PlatformBadge } from '../components.jsx';
import { BarChart, Sparkline } from '../charts.jsx';
import { useT } from '../i18n.jsx';
import { PhaseBadge, useServerControl, useStatus } from '../status.jsx';
import { Badge, Button, Card, Empty, Input, Meter, Modal, Spinner, cx, useAction, useFeedback } from '../ui.jsx';

const HISTORY = 60;

// Боссы и их глобальные ключи в игре (проверено на сервере).
const BOSSES = [
  ['Eikthyr', 'defeated_eikthyr'],
  ['The Elder', 'defeated_gdking'],
  ['Bonemass', 'defeated_bonemass'],
  ['Moder', 'defeated_dragon'],
  ['Yagluth', 'defeated_goblinking'],
];

// Копит последние значения показателей: по одному новому значению на каждый опрос статуса.
function useHistory(status) {
  const [series, setSeries] = useState({ players: [], fps: [], cpu: [], memory: [] });
  useEffect(() => {
    if (!status) return;
    const push = (list, value) => [...list, Number.isFinite(value) ? value : 0].slice(-HISTORY);
    setSeries((prev) => ({
      players: push(prev.players, status.players.length),
      fps: push(prev.fps, status.stats?.fps ?? NaN),
      cpu: push(prev.cpu, status.service.cpu ?? NaN),
      memory: push(prev.memory, status.service.memory ?? NaN),
    }));
  }, [status]);
  return series;
}

// Предупреждения: то, что требует внимания администратора.
function alertsOf(s) {
  const list = [];
  const diskUsed = 1 - s.disk.free / s.disk.total;
  const memUsed = 1 - s.host.memAvailable / s.host.memTotal;
  const cpuLoad = s.host.load[0] / s.host.cpus;
  if (diskUsed > 0.9) list.push({ tone: 'ruby', text: 'Мало места на диске: меньше 10 % свободно.' });
  if (memUsed > 0.9) list.push({ tone: 'ruby', text: 'Память хоста почти заполнена.' });
  if (cpuLoad > 0.9) list.push({ tone: 'ice', text: 'Высокая загрузка процессора хоста.' });
  if (s.rconError && ['online', 'starting'].includes(s.phase)) list.push({ tone: 'ruby', text: 'Нет связи с сервером по RCON: данные игроков могут быть неполными.' });
  if (s.pendingRestart) list.push({ tone: 'ice', text: 'Настройки изменились после запуска. Перезапустите сервер, чтобы они применились.' });
  return list;
}

export default function Dashboard() {
  const { status: s, error, reload } = useStatus();
  const [control, busy] = useServerControl();
  const { toast } = useFeedback();
  const can = useCan();
  const t = useT();
  const series = useHistory(s);
  const [run, runBusy] = useAction();
  const [message, setMessage] = useState(null);

  const canWorld = can('world.view');
  const canWorlds = can('worlds.manage');
  const canAudit = can('audit.view');
  const canEdit = can('world.edit');
  const canMessage = can('world.message');
  const canConsole = can('console');

  const stats = useApi('/stats', { interval: 60000 });
  const world = useApi('/world', { interval: 60000, enabled: canWorld });
  const worlds = useApi('/worlds', { interval: 120000, enabled: canWorlds });
  const audit = useApi('/audit', { interval: 30000, enabled: canAudit });

  if (!s) {
    if (error) {
      return (
        <Card title={t('Состояние недоступно')} icon={TriangleAlert}>
          <p className="text-sm text-ink-300">{error.message || String(error)}</p>
          <Button className="mt-4" icon={RefreshCw} onClick={reload}>
            {t('Повторить')}
          </Button>
        </Card>
      );
    }
    return (
      <div className="grid h-64 place-items-center">
        <Spinner />
      </div>
    );
  }

  const running = ['online', 'starting'].includes(s.phase);
  const uptime = running && s.service.since ? (Date.now() - Date.parse(s.service.since)) / 1000 : null;
  const copy = (text) => navigator.clipboard?.writeText(text).then(() => toast(t('Скопировано')));
  const memRatio = s.service.memory && s.host.memTotal ? s.service.memory / s.host.memTotal : 0;
  const alerts = alertsOf(s);
  const bossKeys = new Set((world.data?.globalKeys || []).map((k) => k.key));
  const bossesDone = BOSSES.filter(([, key]) => bossKeys.has(key)).length;
  const hourLabels = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`);
  const hoursNow = new Date().getHours();

  const save = () => run('save', () => api('/world/save', { method: 'POST' }), t('Мир сохранён'));
  const sendMessage = async () => {
    const r = await run('message', () => api('/world/message', { method: 'POST', body: { text: message, kind: 'say' } }), t('Сообщение отправлено'));
    if (r !== undefined) setMessage(null);
  };

  return (
    <div className="space-y-6">
      {/* Шапка */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <PhaseBadge phase={s.phase} />
            {s.game.crossplay && <Badge tone="blue">Crossplay</Badge>}
            <Badge>{t(s.game.public ? 'В списке серверов' : 'Скрыт из списка')}</Badge>
          </div>
          <h1 className="mt-3 truncate text-3xl font-extrabold tracking-tight text-ink-100">{s.game.name}</h1>
          <p className="mt-1 text-sm text-ink-400">
            {t('Мир')} <span className="text-ink-200">{s.game.world}</span>
            {s.game.version && <> · Valheim {s.game.version}</>}
            {uptime != null && <> · {t('работает {duration}', { duration: formatDuration(uptime) })}</>}
          </p>
        </div>
        {can('server.control') && (
          <div className="flex flex-wrap gap-2">
            {running || s.phase === 'updating' ? (
              <>
                <Button icon={RotateCw} loading={busy === 'restart'} onClick={() => control('restart')}>
                  {t('Перезапустить')}
                </Button>
                <Button variant="danger" icon={Square} loading={busy === 'stop'} onClick={() => control('stop')}>
                  {t('Остановить')}
                </Button>
              </>
            ) : (
              <Button variant="primary" icon={Play} loading={busy === 'start'} disabled={s.phase === 'stopping'} onClick={() => control('start')}>
                {t('Запустить')}
              </Button>
            )}
          </div>
        )}
      </div>

      {alerts.length > 0 && (
        <div className="grid gap-2">
          {alerts.map((a) => (
            <div
              key={a.text}
              className={cx(
                'flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm',
                a.tone === 'ruby' ? 'border-ruby-500/30 bg-ruby-500/10 text-ruby-400' : 'border-ice-500/30 bg-ice-500/10 text-ice-400',
              )}
            >
              <TriangleAlert className="size-4 shrink-0" />
              <span>{t(a.text)}</span>
            </div>
          ))}
        </div>
      )}

      {/* Показатели */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi icon={Users} label={t('Игроки онлайн')} value={s.players.length} sub={t('сейчас на сервере')} data={series.players} color="#8b5cf6" />
        <Kpi icon={Gauge} label={t('FPS сервера')} value={s.stats?.fps ?? '—'} sub={t('30 — норма')} data={series.fps} color="#22d3ee" />
        <Kpi
          icon={Cpu}
          label={t('Нагрузка CPU')}
          value={s.service.cpu != null ? `${s.service.cpu} %` : '—'}
          sub={t('100 % = 1 ядро из {n}', { n: s.host.cpus })}
          data={series.cpu}
          color="#f472b6"
        />
        <Kpi icon={MemoryStick} label={t('Память сервера')} value={formatBytes(s.service.memory)} sub={<Meter value={memRatio} max={1} className="mt-2" />} data={series.memory} color="#34d399" />
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Mini icon={CalendarDays} label={t('День в игре')} value={s.stats?.day ?? '—'} />
        <Mini icon={Boxes} label={t('Объекты мира')} value={formatNumber(s.stats?.objects)} />
        <Mini icon={Activity} label={t('Перезапусков')} value={s.service.restarts ?? 0} />
        <Mini icon={Monitor} label={t('Адрес сервера')} value={`${s.game.host}:${s.game.port}`} mono />
      </div>

      {/* Онлайн за сутки и быстрые действия */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title={t('Онлайн за 24 часа')} icon={Activity} className="lg:col-span-2">
          {stats.data ? (
            <>
              <div className="grid grid-cols-3 gap-3">
                <Figure label={t('Пик')} value={stats.data.peak} />
                <Figure label={t('Среднее')} value={stats.data.average} />
                <Figure label={t('Уникальных игроков')} value={stats.data.unique} />
              </div>
              <div className="mt-5">
                <BarChart values={stats.data.hours} labels={hourLabels} height={110} color="#8b5cf6" />
                <div className="mt-2 flex justify-between text-[10px] uppercase tracking-wider text-ink-500">
                  <span>00:00</span>
                  <span>06:00</span>
                  <span>12:00</span>
                  <span>18:00</span>
                  <span>{hourLabels[hoursNow]}</span>
                </div>
              </div>
              {!stats.data.samples && <p className="mt-3 text-xs text-ink-500">{t('Данные появятся через минуту после запуска сервера.')}</p>}
            </>
          ) : (
            <Spinner />
          )}
        </Card>

        <Card title={t('Быстрые действия')} icon={Gamepad2}>
          <div className="grid gap-2">
            <Button icon={Save} loading={runBusy === 'save'} disabled={!canEdit || !running} onClick={save} className="justify-start">
              {t('Сохранить мир')}
            </Button>
            <Button icon={MessageSquare} disabled={!canMessage || !running} onClick={() => setMessage('')} className="justify-start">
              {t('Написать игрокам')}
            </Button>
            {canConsole && (
              <Link to="/console" className="inline-flex items-center gap-2 rounded-xl border border-line bg-soft px-3.5 py-2.5 text-sm font-semibold text-ink-100 transition hover:bg-soft-strong">
                <SquareTerminal className="size-4" />
                {t('Открыть консоль')}
              </Link>
            )}
            {!running && <p className="pt-1 text-xs text-ink-500">{t('Действия доступны, когда сервер запущен.')}</p>}
          </div>
        </Card>
      </div>

      {/* Подключение и машина */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title={t('Подключение игроков')} icon={Gamepad2} className="lg:col-span-2">
          <div className="grid gap-3 md:grid-cols-2">
            <JoinTile icon={Monitor} title={t('ПК')} value={`${s.game.host}:${s.game.port}`} hint={t('Добавьте сервер вручную в списке игр')} onCopy={copy} />
            <JoinTile
              icon={Gamepad2}
              title={t('Консоли (код)')}
              value={s.game.joinCode || '—'}
              onCopy={s.game.joinCode ? copy : null}
              hint={
                !s.game.crossplay
                  ? t('Crossplay выключен: включите в настройках.')
                  : s.game.joinCode
                    ? t('Меняется при каждом перезапуске.')
                    : t('Появится через несколько секунд после запуска.')
              }
            />
          </div>
        </Card>

        <Card title={t('Машина')} icon={HardDrive}>
          <div className="space-y-4">
            <HostRow label={t('Загрузка CPU')} value={`${s.host.load[0].toFixed(2)} / ${s.host.cpus}`} ratio={s.host.load[0] / s.host.cpus} />
            <HostRow label={t('Память')} value={`${formatBytes(s.host.memTotal - s.host.memAvailable)} / ${formatBytes(s.host.memTotal)}`} ratio={1 - s.host.memAvailable / s.host.memTotal} />
            <HostRow label={t('Диск')} value={`${formatBytes(s.disk.total - s.disk.free)} / ${formatBytes(s.disk.total)}`} ratio={1 - s.disk.free / s.disk.total} />
            <div className="flex justify-between border-t border-line pt-3 text-xs text-ink-500">
              <span>{t('Работает без перезагрузки')}</span>
              <span>{formatDuration(s.host.uptime)}</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Игроки и события */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title={t('Игроки онлайн')} icon={Users} className="lg:col-span-2" padded={false}>
          {s.players.length ? (
            <ul className="divide-y divide-line">
              {s.players.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-ink-100">{p.name}</div>
                    <div className="truncate font-mono text-xs text-ink-500">{p.id}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    {p.maxHp ? (
                      <span className="hidden text-xs tabular-nums text-ink-400 sm:inline">
                        {Math.round(p.hp)} / {Math.round(p.maxHp)} {t('HP')}
                      </span>
                    ) : null}
                    <PlatformBadge platform={p.platform} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty icon={Users} title={t('Сейчас никого нет')}>
              {t(s.rconError && s.phase === 'starting' ? 'Мир загружается…' : 'Подключившиеся игроки появятся здесь.')}
            </Empty>
          )}
        </Card>

        <Card title={t('Последние события')} icon={Activity}>
          <HistoryList events={s.recent} limit={8} />
        </Card>
      </div>

      {/* Мир, резервные копии, журнал администраторов */}
      <div className="grid gap-4 lg:grid-cols-3">
        {canWorld && (
          <Card title={t('Прогресс мира')} icon={Swords}>
            {world.data ? (
              <>
                <div className="flex items-end justify-between">
                  <div>
                    <div className="text-3xl font-bold tabular-nums text-ink-100">
                      {bossesDone}
                      <span className="text-lg text-ink-500"> / {BOSSES.length}</span>
                    </div>
                    <div className="text-xs text-ink-500">{t('боссов побеждено')}</div>
                  </div>
                  <div className="text-right text-xs text-ink-500">
                    {world.data.time?.day != null && <div>{t('День {n}', { n: world.data.time.day })}</div>}
                    {world.data.currentEvent && <div className="text-flare-400">{t('Событие: {name}', { name: world.data.currentEvent })}</div>}
                  </div>
                </div>
                <ul className="mt-4 space-y-2.5">
                  {BOSSES.map(([name, key]) => {
                    const done = bossKeys.has(key);
                    return (
                      <li key={key} className="flex items-center justify-between text-sm">
                        <span className={done ? 'text-ink-100' : 'text-ink-500'}>{name}</span>
                        <Badge tone={done ? 'green' : 'neutral'}>{t(done ? 'побеждён' : 'не побеждён')}</Badge>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <Spinner />
            )}
          </Card>
        )}

        {canWorlds && (
          <Card title={t('Резервные копии')} icon={Archive}>
            {worlds.data ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Figure label={t('Миров')} value={worlds.data.worlds.length} />
                  <Figure label={t('Архивов')} value={worlds.data.archives.length} />
                </div>
                <ul className="mt-4 space-y-2.5 text-sm">
                  {worlds.data.worlds.slice(0, 5).map((w) => (
                    <li key={w.name} className="flex items-center justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-ink-100">{w.name}</span>
                        {w.name === worlds.data.active && <Badge tone="ember">{t('активный')}</Badge>}
                      </span>
                      <span className="shrink-0 text-xs text-ink-500">
                        {w.backups?.length ?? 0} {t('копий')} · {formatDate(w.modified)}
                      </span>
                    </li>
                  ))}
                </ul>
                <Link to="/mondes" className="mt-4 inline-block text-xs font-semibold text-aurora-400 hover:underline">
                  {t('Управление мирами →')}
                </Link>
              </>
            ) : (
              <Spinner />
            )}
          </Card>
        )}

        {canAudit && (
          <Card title={t('Действия администраторов')} icon={ScrollText}>
            {audit.data ? (
              audit.data.entries.length ? (
                <ul className="space-y-3">
                  {audit.data.entries.slice(0, 6).map((e, i) => (
                    <li key={`${e.time}-${i}`} className="text-sm">
                      <div className="truncate text-ink-200">{e.action}</div>
                      <div className="text-xs text-ink-500">
                        {e.user} · {formatDate(e.time)}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty icon={ScrollText} title={t('Журнал пуст')} />
              )
            ) : (
              <Spinner />
            )}
          </Card>
        )}
      </div>

      <Modal
        open={message !== null}
        onClose={() => setMessage(null)}
        title={t('Сообщение игрокам')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setMessage(null)}>
              {t('Отмена')}
            </Button>
            <Button variant="primary" loading={runBusy === 'message'} disabled={!message?.trim()} onClick={sendMessage}>
              {t('Отправить')}
            </Button>
          </>
        }
      >
        <Input autoFocus value={message ?? ''} maxLength={300} placeholder={t('Текст сообщения (до 300 символов)')} onChange={(e) => setMessage(e.target.value)} />
      </Modal>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, sub, data, color }) {
  return (
    <div className="glass elev-1 group relative overflow-hidden rounded-2xl p-5 transition hover:border-line-strong">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-400">{label}</span>
        <span className="grid size-8 place-items-center rounded-xl" style={{ background: `${color}22`, color }}>
          <Icon className="size-4" />
        </span>
      </div>
      <div className="mt-3 text-3xl font-bold tabular-nums tracking-tight text-ink-100">{value}</div>
      <div className="mt-1 text-xs text-ink-500">{sub}</div>
      <div className="mt-3 -mx-1">
        <Sparkline values={data} color={color} height={40} />
      </div>
    </div>
  );
}

function Mini({ icon: Icon, label, value, mono }) {
  return (
    <div className="glass elev-1 flex items-center gap-3 rounded-2xl px-4 py-3">
      <Icon className="size-4 shrink-0 text-ink-500" />
      <div className="min-w-0">
        <div className="text-[11px] uppercase tracking-[0.1em] text-ink-500">{label}</div>
        <div className={cx('truncate text-sm font-semibold text-ink-100', mono ? 'font-mono' : 'tabular-nums')}>{value}</div>
      </div>
    </div>
  );
}

function Figure({ label, value }) {
  return (
    <div className="rounded-2xl border border-line bg-soft px-4 py-3">
      <div className="text-[11px] uppercase tracking-[0.1em] text-ink-500">{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums text-ink-100">{value}</div>
    </div>
  );
}

function JoinTile({ icon: Icon, title, value, hint, onCopy }) {
  const t = useT();
  return (
    <div className="rounded-2xl border border-line bg-soft p-4">
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-500">
        <Icon className="size-4" />
        {title}
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="min-w-0 break-all font-mono text-lg text-ink-100 sm:text-xl">{value}</span>
        {onCopy && (
          <Button size="sm" variant="ghost" icon={Copy} onClick={() => onCopy(value)}>
            {t('Копировать')}
          </Button>
        )}
      </div>
      <p className="mt-1 text-xs text-ink-500">{hint}</p>
    </div>
  );
}

function HostRow({ label, value, ratio }) {
  const tone = ratio > 0.85 ? 'bg-ruby-500' : ratio > 0.65 ? 'bg-aurora-500' : 'bg-jade-500';
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-sm">
        <span className="text-ink-400">{label}</span>
        <span className="tabular-nums text-ink-200">{value}</span>
      </div>
      <Meter value={ratio} max={1} tone={tone} />
    </div>
  );
}
