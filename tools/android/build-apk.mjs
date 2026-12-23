// Builds the Android test app dist/zerde-<version>.apk from dist/android/index.html (team MB). Run: npm run apk
// Needs only Node and a JDK (keytool, jarsigner). The signing key lives outside the repo: ZERDE_KEYSTORE (default
// ~/.zerde/android-test.p12) with its password in ZERDE_KEYSTORE_PASS or in "<keystore>.pass"; created on first run.
// Phones accept updates only with the same key, so keep that file: a new key means reinstalling the app.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { assemble, versionCode, APP_ID } from './apk.mjs';
import { readZip, parseXml, parseDex } from './inspect.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const page = path.join(ROOT, 'dist/android/index.html');
if (!fs.existsSync(page)) { console.error('Нет dist/android/index.html — сначала node tools/build.mjs'); process.exit(1); }

const html = fs.readFileSync(page, 'utf8');
const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const label = (fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(/<title>([^<]+)<\/title>/) || [, 'Zerde'])[1].split(' — ')[0].trim();
const icon = fs.readFileSync(path.join(ROOT, 'public/icons/icon-192.png'));

const unsignedFile = path.join(ROOT, 'dist/android/unsigned.apk');
fs.writeFileSync(unsignedFile, assemble({ html, icon, version, label }));

// Test key: created once, never committed
const keystore = process.env.ZERDE_KEYSTORE || path.join(os.homedir(), '.zerde/android-test.p12');
const passFile = keystore + '.pass';
let pass = process.env.ZERDE_KEYSTORE_PASS || (fs.existsSync(passFile) ? fs.readFileSync(passFile, 'utf8').trim() : '');
if (!fs.existsSync(keystore)) {
  fs.mkdirSync(path.dirname(keystore), { recursive: true, mode: 0o700 });
  if (!pass) { pass = crypto.randomBytes(18).toString('base64url'); fs.writeFileSync(passFile, pass + '\n', { mode: 0o600 }); }
  execFileSync('keytool', ['-genkeypair', '-keystore', keystore, '-storetype', 'PKCS12', '-storepass:env', 'ZERDE_KS', '-alias', 'zerde',
    '-keyalg', 'RSA', '-keysize', '3072', '-validity', '10000', '-dname', 'CN=Zerde test builds, O=Zerde, C=KZ'], { env: { ...process.env, ZERDE_KS: pass }, stdio: 'pipe' });
  console.log(`Создан ключ подписи: ${keystore} (храните его — обновления ставятся только с тем же ключом)`);
}
if (!pass) { console.error(`Нет пароля ключа: задайте ZERDE_KEYSTORE_PASS или положите его в ${passFile}`); process.exit(1); }

// APK signature scheme v1 (JAR signing): enough for minSdk 24 with targetSdk 29
const out = path.join(ROOT, `dist/zerde-${version}.apk`);
const env = { ...process.env, ZERDE_KS: pass };
execFileSync('jarsigner', ['-keystore', keystore, '-storetype', 'PKCS12', '-storepass:env', 'ZERDE_KS', '-sigalg', 'SHA256withRSA', '-digestalg', 'SHA-256',
  '-signedjar', out, unsignedFile, 'zerde'], { env, stdio: 'pipe' });
fs.rmSync(unsignedFile);

// Checks before anyone installs it: signature, the archive itself, manifest and code readable
const verify = execFileSync('jarsigner', ['-verify', out], { env, encoding: 'utf8' });
if (!/jar verified/.test(verify)) { console.error(verify); process.exit(1); }
const zip = readZip(fs.readFileSync(out));
for (const need of ['AndroidManifest.xml', 'classes.dex', 'resources.arsc', 'assets/index.html']) if (!zip.has(need)) throw new Error(`в APK нет ${need}`);
const unsignedNames = [...zip.keys()].filter(n => !n.startsWith('META-INF/'));
const mf = zip.get('META-INF/MANIFEST.MF').data.toString('utf8').replace(/\r?\n /g, '');
for (const n of unsignedNames) if (!mf.includes(`Name: ${n}`)) throw new Error(`файл ${n} не подписан`);
const pkg = parseXml(zip.get('AndroidManifest.xml').data).root.attrs.find(a => a.name === 'package').raw;
const dex = parseDex(zip.get('classes.dex').data);
if (pkg !== APP_ID || !Object.values(dex.checks).every(Boolean)) throw new Error('манифест или код в APK не прошли проверку');

const cert = execFileSync('keytool', ['-list', '-v', '-keystore', keystore, '-storetype', 'PKCS12', '-storepass:env', 'ZERDE_KS', '-alias', 'zerde'], { env, encoding: 'utf8' });
const fp = (cert.match(/SHA256:\s*([0-9A-F:]+)/) || [])[1] || '?';
const bytes = fs.statSync(out).size;
console.log(`APK ${version} (код версии ${versionCode(version)}): ${path.relative(ROOT, out)}, ${(bytes / 1024).toFixed(0)} КБ`);
console.log(`SHA-256 файла: ${crypto.createHash('sha256').update(fs.readFileSync(out)).digest('hex')}`);
console.log(`Отпечаток ключа: ${fp}`);
