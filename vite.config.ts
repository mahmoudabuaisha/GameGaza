import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';

/** بعد البناء: يكتب sw.js بقائمة الملفات الناتجة وبصمة محتواها. */
function serviceWorker(): Plugin {
  let out = '';
  return {
    name: 'aid-sw', apply: 'build',
    configResolved(c) { out = resolve(c.root, c.build.outDir); },
    closeBundle() {
      const files = readdirSync(out, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => relative(out, resolve(f.parentPath, f.name)).replaceAll('\\', '/')).filter((f) => f !== 'sw.js').sort();
      const hash = createHash('sha256').update(readFileSync(resolve(import.meta.dirname, 'tools/sw.js'))); for (const f of files) hash.update(f).update(readFileSync(resolve(out, f)));
      // اللعبتان كاملتان بأول خط لهما في القائمة الأساسية. الخطوط غير العربية واللاتينية وصور صفحة التعريف والمهمات ليست شرطًا للعمل
      const later = (f: string) => /-(vietnamese|latin-ext|extra)-|^shots\/|^og\.|autopilot-|\/(rimal|shati|nasr|shujaiya|jabalia|nuseirat|zawaida|deir|khan|mawasi|quick|hard)-/.test(f) && !/\/rimal-(1-)?[\w-]{8}\.js$/.test(f);
      const src = readFileSync(resolve(import.meta.dirname, 'tools/sw.js'), 'utf8');
      writeFileSync(resolve(out, 'sw.js'), src.replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__CORE__', JSON.stringify(files.filter((f) => !later(f)))).replace('__REST__', JSON.stringify(files.filter(later))));
    },
  };
}
/** صورة المشاركة تحتاج رابطًا كاملًا، ولا يُعرف إلا وقت النشر. */
const share: Plugin = { name: 'aid-share', transformIndexHtml: (h) => (process.env.SITE_URL ? h.replace('content="./hero.jpg"', `content="${process.env.SITE_URL}hero.jpg"`) : h) };
// BASE_PATH يُضبط وقت النشر على اسم المستودع، والمسارات النسبية تعمل تحت أي مجلد.
export default defineConfig({
  base: process.env.BASE_PATH ?? './',
  plugins: [serviceWorker(), share],
  build: {
    target: ['es2020', 'safari15'],
    rollupOptions: { input: { landing: resolve(import.meta.dirname, 'index.html'), play: resolve(import.meta.dirname, 'play/index.html'), nammerha: resolve(import.meta.dirname, 'nammerha/index.html') } },
    chunkSizeWarningLimit: 900,
  },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
