// Android test app (team MB, QA): the APK parts must be what a phone expects — manifest, resources, code, signed page.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { assemble, versionCode, APP_ID, ACTIVITY, ICON_FILE, PAGE_URL, MIN_SDK, TARGET_SDK } from '../../tools/android/apk.mjs';
import { ATTR } from '../../tools/android/axml.mjs';
import { readZip, parseXml, parseDex, parseArsc } from '../../tools/android/inspect.mjs';

const PNG = Buffer.from('89504e470d0a1a0a', 'hex');
const zip = readZip(assemble({ html: '<!doctype html><p>Зерде</p>', icon: PNG, version: '0.4.1+2026-12-23', label: 'Зерде' }));
const find = (n, tag) => n.tag === tag ? n : n.children.map(c => find(c, tag)).find(Boolean);
const attr = (n, name) => n.attrs.find(a => a.name === name);

test('version code grows with the version', () => {
  assert.equal(versionCode('0.4.1'), 401);
  assert.equal(versionCode('1.2.3+2027-01-01'), 10203);
  assert.ok(versionCode('0.5.0') > versionCode('0.4.9'));
});

test('archive holds the manifest, code, resources, icon and page', () => {
  assert.deepEqual([...zip.keys()], ['AndroidManifest.xml', 'classes.dex', 'resources.arsc', ICON_FILE, 'assets/index.html']);
  assert.equal(zip.get('resources.arsc').method, 0, 'resources.arsc must be stored');
  assert.equal(zip.get('assets/index.html').data.toString('utf8'), '<!doctype html><p>Зерде</p>');
});

test('manifest: package, versions, SDK levels, label, icon, launcher activity', () => {
  const xml = parseXml(zip.get('AndroidManifest.xml').data), m = xml.root;
  assert.equal(m.tag, 'manifest');
  assert.equal(attr(m, 'package').raw, APP_ID);
  assert.equal(attr(m, 'versionCode').data, 401);
  assert.equal(attr(m, 'versionName').raw, '0.4.1');
  const sdk = find(m, 'uses-sdk');
  assert.equal(attr(sdk, 'minSdkVersion').data, MIN_SDK); assert.equal(attr(sdk, 'targetSdkVersion').data, TARGET_SDK);
  const app = find(m, 'application');
  assert.equal(attr(app, 'label').raw, 'Зерде');
  assert.equal(attr(app, 'icon').data, 0x7f010000);
  const act = find(m, 'activity');
  assert.equal(attr(act, 'name').raw, ACTIVITY);
  assert.equal(attr(act, 'exported').data, 0xffffffff);
  assert.equal(attr(find(act, 'action'), 'name').raw, 'android.intent.action.MAIN');
  assert.equal(attr(find(act, 'category'), 'name').raw, 'android.intent.category.LAUNCHER');
  assert.equal(find(m, 'uses-permission').attrs[0].raw, 'android.permission.INTERNET');
  // every android: attribute carries its platform id, and ids are sorted inside each element (the runtime relies on it)
  const walk = n => {
    const ids = n.attrs.filter(a => a.ns).map(a => a.resId);
    assert.deepEqual(ids, [...ids].sort((a, b) => a - b), `attributes of <${n.tag}> not sorted`);
    for (const a of n.attrs.filter(a => a.ns)) assert.equal(a.resId, ATTR[a.name], a.name);
    n.children.forEach(walk);
  };
  walk(m);
});

test('resources: the icon id resolves to the icon file inside the APK', () => {
  const t = parseArsc(zip.get('resources.arsc').data);
  assert.equal(t.packages.length, 1);
  assert.equal(t.packages[0].name, APP_ID);
  const icon = t.packages[0].resources[0x7f010000];
  assert.equal(icon.value, ICON_FILE); assert.equal(icon.type, 'mipmap'); assert.equal(icon.density, 640);
  assert.ok(zip.has(icon.value));
});

test('code: valid DEX, the activity opens the bundled page with storage on and file access off', () => {
  const dex = parseDex(zip.get('classes.dex').data);
  assert.ok(Object.values(dex.checks).every(Boolean), JSON.stringify(dex.checks));
  assert.deepEqual(dex.strings, [...dex.strings].sort(), 'strings must be sorted');
  const [cls] = dex.classes;
  assert.equal(cls.name, `L${ACTIVITY.replace(/\./g, '/')};`); assert.equal(cls.superName, 'Landroid/app/Activity;');
  const onCreate = cls.methods.find(m => m.name === 'onCreate');
  const calls = onCreate.ops.filter(o => o.method).map(o => o.method.split('->')[1]);
  assert.deepEqual(calls, ['onCreate(Landroid/os/Bundle;)V', 'requestWindowFeature(I)Z', '<init>(Landroid/content/Context;)V', 'getSettings()Landroid/webkit/WebSettings;',
    'setJavaScriptEnabled(Z)V', 'setDomStorageEnabled(Z)V', 'setAllowFileAccess(Z)V', 'setAllowContentAccess(Z)V', 'setContentView(Landroid/view/View;)V', 'loadUrl(Ljava/lang/String;)V']);
  assert.ok(onCreate.ops.some(o => o.op === 'const-string' && o.value === PAGE_URL));
  assert.ok(!onCreate.ops.some(o => o.op === 'unknown'));
  assert.ok(!dex.methods.some(m => m.name === 'addJavascriptInterface'), 'no bridge from the page to Java');
  for (const m of cls.methods) assert.ok(m.code.registers >= m.code.ins && m.ops.at(-1).op === 'return-void', m.name);
});

test('the Android page pins its script by hash and marks the shell', () => {
  const html = fs.readFileSync(new URL('../../dist/android/index.html', import.meta.url), 'utf8');
  const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  assert.match(html, /<meta name="zerde-shell" content="android">/);
  assert.match(csp, /default-src 'none'/); assert.match(csp, /connect-src 'none'/); assert.doesNotMatch(csp, /'unsafe-eval'|'self'/);
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.equal(scripts.length, 1);
  assert.ok(csp.includes(`'sha256-${crypto.createHash('sha256').update(scripts[0], 'utf8').digest('base64')}'`));
});
