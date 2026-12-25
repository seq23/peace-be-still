// CI only (.github/workflows/wish-widget.yml), after `expo prebuild`: puts a seeding component into the runner's
// copy of the app, so the pictures come from the app's own code writing the widget. Nothing here is committed
// into the app or built for a store.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const platform = process.argv[2];
if (platform !== 'ios' && platform !== 'android') throw new Error('usage: node seed.mjs ios|android (from app/)');

function patch(file, find, put) {
  const text = readFileSync(file, 'utf8');
  if (!text.includes(find)) throw new Error(`NAMED STOP SHOT_PATCH_MISSED: ${file} has no "${find}"`);
  writeFileSync(file, text.replace(find, put));
}

writeFileSync('src/widget/ShotSeed.tsx', `import { useEffect } from 'react';
import { Linking, Platform, Settings as Defaults } from 'react-native';
import { useSettings } from '../settings';
import { letWishGo, wishBook } from '../wish/phone';

const WORDS = { en: 'TEST: a quiet house for my children', es: 'TEST: una casa tranquila para mis hijos' };

export function ShotSeed() {
  const { ready, save } = useSettings();
  useEffect(() => {
    if (!ready) return;
    const run = async (mode: string) => {
      const [, lang, state] = mode.match(/^(en|es)-(shown|long|hidden|erased|faith)$/) ?? [];
      if (!lang) return;
      if (state === 'erased') { await letWishGo(); return; }
      // Story Shorts, the full-screen player, is behind the God's Word door.
      // save() replaces the whole settings: a door alone drops age and journey, and the app asks for them again.
      if (state === 'faith') { save({ door: 'faith', age: 'adult', voice: 'plain', language: lang as 'en' | 'es', journey: 'hush-harbor' }); return; }
      // The longest a wish can be (140 characters), to look for a cut line at large text.
      const long = 'TEST: una casa tranquila para mis hijos, donde cada noche podamos comer juntos sin prisa, reír otra vez y dormir en paz hasta la mañana';
      await wishBook.keepWish(state === 'long' ? long : WORDS[lang as 'en' | 'es']);
      const id = wishBook.state().book?.wish?.id;
      save({ door: 'mindset', age: 'adult', voice: 'plain', language: lang as 'en' | 'es', journey: 'imagination-nights', ...(state === 'shown' || state === 'long' ? { widgetWish: id } : {}) });
    };
    if (Platform.OS === 'ios') { void run(String(Defaults.get('pbsShot') ?? '')); return; }
    const fromUrl = (url: string | null) => void run(url?.match(/shot=([a-z-]+)/)?.[1] ?? '');
    void Linking.getInitialURL().then(fromUrl);
    const listener = Linking.addEventListener('url', event => fromUrl(event.url));
    return () => listener.remove();
    // Once per start: save() and ready do not change after that.
  }, [ready, save]);
  return null;
}
`);
patch('app/_layout.tsx', '<WidgetSync />', '<WidgetSync />\n      <ShotSeed />');
patch('app/_layout.tsx', 'import ', "import { ShotSeed } from '../src/widget/ShotSeed';\nimport ");

if (platform === 'android') {
  const main = join('android/app/src/main/java', ...'com.peacebestillapp.mobile'.split('.'), 'MainActivity.kt');
  if (readFileSync(main, 'utf8').includes('fun onResume(')) throw new Error('NAMED STOP SHOT_PATCH_MISSED: MainActivity already has onResume');
  // The launcher's own "add this widget" dialog, asked for by the app: the emulator has no command that places one.
  patch(main, 'override fun onCreate(', `override fun onResume() {
    super.onResume()
    if (intent?.data?.getQueryParameter("pin") == "1") {
      intent = android.content.Intent()
      getSystemService(android.appwidget.AppWidgetManager::class.java)
        .requestPinAppWidget(android.content.ComponentName(this, PBSWishProvider::class.java), null, null)
    }
  }

  override fun onCreate(`);
  patch('android/app/src/main/AndroidManifest.xml', 'android:name="expo.modules.updates.ENABLED" android:value="true"', 'android:name="expo.modules.updates.ENABLED" android:value="false"');
}
console.log(`OUTPUT seed: ${platform} patched`);
