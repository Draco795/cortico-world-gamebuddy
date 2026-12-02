/**
 * 把「用户库」合并进「内置库」，产出发版用的 data/*.json。
 *
 * 规则：
 *  - 同名（武将按 name、黑话按 term）以用户库为准（用户改过的覆盖版顶掉内置）；
 *  - 内置条目保持原顺序，新增条目按名字排序追加在后；
 *  - 只搬数据，不改内容——缺打法/占位释义这类问题由 CHANGELOG 说明。
 *
 * 用法：node merge-books.mjs [用户数据目录]
 *   默认读 %COOPANION_DATA% 或 .local-data，产出覆盖本包 data/generals.json / data/slang.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DATA_DIR, ROOT } from './dev.mjs';

const userDir = process.argv[2] ?? DATA_DIR;

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function merge({ builtinPath, userPath, key, field, version, note }) {
  const builtin = readJson(builtinPath);
  const user = readJson(userPath);
  const builtinList = builtin[key] ?? [];
  const userList = user[key] ?? [];

  const userByName = new Map();
  for (const item of userList) {
    const id = String(item[field] ?? '').trim();
    if (id) userByName.set(id, item);
  }

  const seen = new Set();
  const out = [];
  let replaced = 0;
  for (const item of builtinList) {
    const id = String(item[field] ?? '').trim();
    if (userByName.has(id)) {
      out.push(userByName.get(id));
      replaced += 1;
    } else {
      out.push(item);
    }
    seen.add(id);
  }

  const added = [];
  for (const [id, item] of userByName) {
    if (seen.has(id)) continue;
    added.push(item);
  }
  added.sort((a, b) => String(a[field]).localeCompare(String(b[field]), 'zh-Hans-CN'));

  const merged = [...out, ...added];
  const mergedNote = note(merged.length, builtinList.length, userList.length, replaced, added.length);

  writeFileSync(
    builtinPath,
    JSON.stringify({ version, note: mergedNote, [key]: merged }, null, 2) + '\n',
    'utf8',
  );

  return { total: merged.length, builtin: builtinList.length, added: added.length, replaced };
}

const generals = merge({
  builtinPath: join(ROOT, 'data/generals.json'),
  userPath: join(userDir, 'generals-user.json'),
  key: 'generals',
  field: 'name',
  version: 2,
  note: (total, base, user, replaced, added) =>
    `三国杀武将技能库（内置 ${total} 位）。2026-12 合并：原内置 ${base} 位 + 用户库 ${user} 条，新增 ${added} 位，覆盖 ${replaced} 位。字段 name/alias/kingdom/hp/skills[{name,text}]/play/counter/source；play 是打法提示，缺的条目只代表还没人写。`,
});

const slang = merge({
  builtinPath: join(ROOT, 'data/slang.json'),
  userPath: join(userDir, 'slang-user.json'),
  key: 'slang',
  field: 'term',
  version: 2,
  note: (total, base, user, replaced, added) =>
    `三国杀黑话库（内置 ${total} 条）。2026-12 合并：原内置 ${base} 条 + 用户库 ${user} 条，新增 ${added} 条，覆盖 ${replaced} 条。字段 term/kind(nickname·meme·jargon·card)/aliases[]/generals[]/meaning/note/source。`,
});

console.log(`武将库：${generals.builtin} → ${generals.total}（新增 ${generals.added}，覆盖 ${generals.replaced}）`);
console.log(`黑话库：${slang.builtin} → ${slang.total}（新增 ${slang.added}，覆盖 ${slang.replaced}）`);
