// Журнал онлайна: раз в минуту пишется число игроков и их имена. Хранится 7 дней.
import fs from 'node:fs/promises';

const KEEP_MS = 7 * 24 * 3600 * 1000;

export class StatsLog {
  constructor(file) {
    this.file = file;
  }

  async add(sample) {
    await fs.mkdir(this.file.replace(/[\\/][^\\/]*$/, ''), { recursive: true });
    await fs.appendFile(this.file, `${JSON.stringify(sample)}\n`, { mode: 0o600 });
  }

  async since(ms) {
    let text = '';
    try {
      text = await fs.readFile(this.file, 'utf8');
    } catch {
      return [];
    }
    const out = [];
    for (const line of text.split('\n')) {
      if (!line) continue;
      try {
        const s = JSON.parse(line);
        if (s.t >= ms) out.push(s);
      } catch {}
    }
    return out;
  }

  // Удаляет записи старше 7 дней, чтобы файл не рос бесконечно.
  async prune() {
    const keep = await this.since(Date.now() - KEEP_MS);
    await fs.writeFile(this.file, keep.map((s) => `${JSON.stringify(s)}\n`).join(''), { mode: 0o600 });
  }
}
