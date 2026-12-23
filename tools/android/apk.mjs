// Assembles the unsigned Android test app (team MB): a WebView activity that opens the bundled page from the APK assets.
// Security choices (docs/mobile.md): JavaScript and DOM storage on; file:// and content:// access off (assets still load);
// no JavaScript bridge to Java; INTERNET only for the fonts; Back moves the app to the background instead of closing it.
import { buildDex, op, ACC } from './dex.mjs';
import { buildXml, el, str, int, hex, ref, bool } from './axml.mjs';
import { buildTable, DENSITY } from './arsc.mjs';
import { writeZip } from './zip.mjs';

export const APP_ID = 'kz.zerde.preview'; // test builds; the store app will get its own id
export const ACTIVITY = 'kz.zerde.shell.Main';
export const ICON_FILE = 'res/mipmap-xxxhdpi-v4/ic.png';
export const PAGE_URL = 'file:///android_asset/index.html';
export const MIN_SDK = 24, TARGET_SDK = 29;

// 0.4.1 → 401: every release must raise it, or phones refuse the update
export function versionCode(version) {
  const [a, b, c] = version.split(/[.+-]/).map(Number);
  return a * 10000 + b * 100 + c;
}

const L = d => `L${d.replace(/\./g, '/')};`;
const ACTIVITY_T = 'Landroid/app/Activity;', BUNDLE = 'Landroid/os/Bundle;', VIEW = 'Landroid/view/View;';
const WEBVIEW = 'Landroid/webkit/WebView;', SETTINGS = 'Landroid/webkit/WebSettings;', CONTEXT = 'Landroid/content/Context;', STRING = 'Ljava/lang/String;';

export function shellDex() {
  const self = L(ACTIVITY);
  return buildDex({
    cls: self, superCls: ACTIVITY_T, access: ACC.PUBLIC,
    methods: [
      { // public Main() { super(); }
        name: '<init>', ret: 'V', params: [], access: ACC.PUBLIC | ACC.CONSTRUCTOR, direct: true, registers: 1, ins: 1, outs: 1,
        code: r => [...op.invoke(op.DIRECT, r.method(ACTIVITY_T, '<init>', 'V', []), [0]), ...op.returnVoid()],
      },
      { // v0 webview, v1 settings/url, v2 flag, v3 this, v4 bundle
        name: 'onCreate', ret: 'V', params: [BUNDLE], access: ACC.PROTECTED, registers: 5, ins: 2, outs: 2,
        code: r => [
          ...op.const4(2, 1),
          ...op.invoke(op.SUPER, r.method(ACTIVITY_T, 'onCreate', 'V', [BUNDLE]), [3, 4]),
          ...op.invoke(op.VIRTUAL, r.method(ACTIVITY_T, 'requestWindowFeature', 'Z', ['I']), [3, 2]), // Window.FEATURE_NO_TITLE
          ...op.newInstance(0, r.type(WEBVIEW)),
          ...op.invoke(op.DIRECT, r.method(WEBVIEW, '<init>', 'V', [CONTEXT]), [0, 3]),
          ...op.invoke(op.VIRTUAL, r.method(WEBVIEW, 'getSettings', SETTINGS, []), [0]),
          ...op.moveResultObject(1),
          ...op.invoke(op.VIRTUAL, r.method(SETTINGS, 'setJavaScriptEnabled', 'V', ['Z']), [1, 2]),
          ...op.invoke(op.VIRTUAL, r.method(SETTINGS, 'setDomStorageEnabled', 'V', ['Z']), [1, 2]),
          ...op.const4(2, 0),
          ...op.invoke(op.VIRTUAL, r.method(SETTINGS, 'setAllowFileAccess', 'V', ['Z']), [1, 2]),
          ...op.invoke(op.VIRTUAL, r.method(SETTINGS, 'setAllowContentAccess', 'V', ['Z']), [1, 2]),
          ...op.invoke(op.VIRTUAL, r.method(ACTIVITY_T, 'setContentView', 'V', [VIEW]), [3, 0]),
          ...op.constString(1, r.string(PAGE_URL)),
          ...op.invoke(op.VIRTUAL, r.method(WEBVIEW, 'loadUrl', 'V', [STRING]), [0, 1]),
          ...op.returnVoid(),
        ],
      },
      { // Back keeps the game where it was: the task goes to the background, nothing is lost
        name: 'onBackPressed', ret: 'V', params: [], access: ACC.PUBLIC, registers: 2, ins: 1, outs: 2,
        code: r => [...op.const4(0, 1), ...op.invoke(op.VIRTUAL, r.method(ACTIVITY_T, 'moveTaskToBack', 'Z', ['Z']), [1, 0]), ...op.returnVoid()],
      },
    ],
  });
}

// orientation|keyboardHidden|keyboard|screenSize|smallestScreenSize|screenLayout|uiMode|navigation: no restart, no lost game
const CONFIG_CHANGES = 0x80 | 0x20 | 0x10 | 0x400 | 0x800 | 0x100 | 0x200 | 0x40;

export function manifest({ version, label, iconId }) {
  return buildXml(el('manifest', { 'android:versionCode': int(versionCode(version)), 'android:versionName': str(version.split('+')[0]), package: str(APP_ID) },
    el('uses-sdk', { 'android:minSdkVersion': int(MIN_SDK), 'android:targetSdkVersion': int(TARGET_SDK) }),
    el('uses-permission', { 'android:name': str('android.permission.INTERNET') }),
    el('application', { 'android:label': str(label), 'android:icon': ref(iconId) },
      el('activity', { 'android:name': str(ACTIVITY), 'android:exported': bool(true), 'android:configChanges': hex(CONFIG_CHANGES) },
        el('intent-filter', {},
          el('action', { 'android:name': str('android.intent.action.MAIN') }),
          el('category', { 'android:name': str('android.intent.category.LAUNCHER') }))))));
}

// Unsigned APK bytes; signing is done by build-apk.mjs
export function assemble({ html, icon, version, label }) {
  const table = buildTable({ pkg: APP_ID, type: 'mipmap', density: DENSITY.XXXHDPI, entries: [{ key: 'ic', file: ICON_FILE }] });
  return writeZip([
    { name: 'AndroidManifest.xml', data: manifest({ version, label, iconId: table.ids.ic }) },
    { name: 'classes.dex', data: shellDex() },
    { name: 'resources.arsc', data: table.bytes, store: true },
    { name: ICON_FILE, data: icon, store: true },
    { name: 'assets/index.html', data: Buffer.from(html, 'utf8') },
  ]);
}
