import fs from 'fs';
import path from 'path';

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|js|jsx|json)$/.test(e.name)) out.push(p);
  }
  return out;
}

describe('sin claves de IA en el cliente', () => {
  it('ningún archivo de src/ menciona GEMINI ni generativelanguage', () => {
    const root = path.resolve(__dirname, '..', '..');
    const files = [...walk(path.join(root, 'src'))].filter((f) => f !== __filename);
    const appDir = path.join(root, 'app');
    if (fs.existsSync(appDir)) files.push(...walk(appDir));
    const offenders = files.filter((f) => /GEMINI|generativelanguage/i.test(fs.readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
