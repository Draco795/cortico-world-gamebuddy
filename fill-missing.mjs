/**
 * 补齐内置库里缺字段的条目（势力/体力）。
 * 只补空的，不覆盖已有内容；查不到的条目原样保留并在末尾列出。
 *
 * 用法：node fill-missing.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { ROOT } from './dev.mjs';
import { fetchGeneral } from './src/wiki.ts';

const path = join(ROOT, 'data/generals.json');
const book = JSON.parse(readFileSync(path, 'utf8'));

const missing = book.generals.filter((g) => typeof g.hp !== 'number' || !g.kingdom);
console.log(`需要补的条目：${missing.length}`);

let fixed = 0;
const failed = [];
for (const item of missing) {
  try {
    const found = await fetchGeneral(item.name, 12000);
    if (!found) {
      failed.push(item.name);
      continue;
    }
    if (!item.kingdom && found.kingdom) item.kingdom = found.kingdom;
    if (typeof item.hp !== 'number' && typeof found.hp === 'number') item.hp = found.hp;
    if (!item.skills?.length && found.skills?.length) item.skills = found.skills;
    if (!item.alias?.length && found.alias?.length) item.alias = found.alias;
    if (!item.source) item.source = found.source;
    fixed += 1;
    console.log(`  补 ${item.name}：${item.kingdom ?? '?'} ${item.hp ?? '?'} 血（wiki）`);
  } catch (error) {
    failed.push(item.name);
    console.log(`  跳过 ${item.name}：${error instanceof Error ? error.message : String(error)}`);
  }
}

writeFileSync(path, JSON.stringify(book, null, 2) + '\n', 'utf8');
console.log(`\n补上 ${fixed} 条，失败 ${failed.length} 条${failed.length ? '：' + failed.join(', ') : ''}`);
