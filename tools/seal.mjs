// Seals your PRIVATE files (folder  private/ ) into encrypted files (public/vault/*.bin) that are safe to put on GitHub.
//   npm run seal -- "your secret key"
// Files it looks for in private/ :  letter.txt · to-my-princess.pdf · letter-voice.(aac|m4a|mp3) · vn1 … vn15 .(aac|m4a|mp3)
// It writes public/vault/ :  letter.bin (text) · lecture.bin (PDF) · let_vn.bin (voice letter) · vn1.bin … vn15.bin
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { pbkdf2Sync, randomBytes, createCipheriv } from 'node:crypto';
const pass = process.argv[2];
if (!pass || pass.length < 12) { console.error('Give a secret key of at least 12 characters:  npm run seal -- "your secret key"'); process.exit(1); }
const key = pbkdf2Sync(pass, 'our-world-vault-v1', 200000, 32, 'sha256');
mkdirSync('public/vault', { recursive: true });
const AUDIO = ['aac', 'm4a', 'mp3'];
const jobs = [['letter', ['txt']], ['pdf', ['pdf'], 'to-my-princess'], ['letter-voice', AUDIO], ...Array.from({ length: 15 }, (_, i) => [`vn${i + 1}`, AUDIO])];
let n = 0;
for (const [name, exts, file] of jobs) {
  const src = file || (name === 'letter' ? 'letter' : name);
  const ext = exts.find(e => existsSync(`private/${src}.${e}`));
  if (!ext) { console.log(`  – ${name}: not found (skipped)`); continue; }
  const data = readFileSync(`private/${src}.${ext}`), e = Buffer.from(ext), plain = Buffer.concat([Buffer.from([e.length]), e, data]);
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv), ct = Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]);
  writeFileSync(`public/vault/${({ pdf: 'lecture', 'letter-voice': 'let_vn' })[name] ?? name}.bin`, Buffer.concat([iv, ct])); n++; console.log(`  ✓ ${name}  (${(data.length / 1024).toFixed(0)} KB)`);
}
console.log(`Sealed ${n} file(s) into public/vault/.  Link for her:  https://YOUR-SITE/#k=${encodeURIComponent(pass)}`);
