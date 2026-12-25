// Changes to what expo-widgets generates: two so her words are never seen where she did not put them, and a picture
// of the widget for Android's picker and "Add to home screen" sheet, which otherwise show only the app's name.
// (docs: https://docs.expo.dev/versions/v58.0.0/sdk/widgets/, https://developer.apple.com/documentation/widgetkit,
// https://developer.android.com/develop/ui/views/appwidgets/previews).
// iPhone: the widget gallery asks the widget for a snapshot and expo-widgets answers it from what is stored; a
// preview now gets the placeholder, which never reads storage.
// Android: the widget is a home-screen widget only (not_keyguard, so never on a lock screen).
// The Android preview is a fixed layout with the quiet line in the phone's language: it can never hold her words.
// All stop the build loudly if expo-widgets changes what it writes: a silent miss would ship the leak.
const fs = require('node:fs');
const path = require('node:path');
const { withFinalizedMod } = require('expo/config-plugins');

const GENERATED = 'StaticConfiguration(kind: name, provider: WidgetsTimelineProvider(name: name))';
const PROVIDER = `
// The widget gallery and the picker's preview never read what is stored: they show the quiet fallback.
struct PBSPreviewSafeProvider: TimelineProvider {
  let base: WidgetsTimelineProvider
  func placeholder(in context: Context) -> WidgetsTimelineEntry { base.placeholder(in: context) }
  func getSnapshot(in context: Context, completion: @escaping @Sendable (WidgetsTimelineEntry) -> Void) {
    if context.isPreview { completion(base.placeholder(in: context)) } else { base.getSnapshot(in: context, completion: completion) }
  }
  func getTimeline(in context: Context, completion: @escaping @Sendable (Timeline<WidgetsTimelineEntry>) -> Void) {
    base.getTimeline(in: context, completion: completion)
  }
}
`;

function previewSafe(swift) {
  if (!swift.includes(GENERATED)) throw new Error('wish-widget: expo-widgets changed its Swift widget; the preview guard cannot be applied');
  return `${swift.replace(GENERATED, 'StaticConfiguration(kind: name, provider: PBSPreviewSafeProvider(base: WidgetsTimelineProvider(name: name)))').trimEnd()}\n${PROVIDER}`;
}

const HOME = 'android:widgetCategory="home_screen"';

function homeScreenOnly(xml) {
  if (!xml.includes(HOME)) throw new Error('wish-widget: expo-widgets changed its Android widget file; the lock-screen guard cannot be applied');
  return xml.replace(HOME, 'android:widgetCategory="home_screen|not_keyguard"');
}

const INITIAL = 'android:initialLayout="@layout/expo_widgets_initial_layout"';

// previewLayout is read from Android 12; previewImage by older phones.
function withPreview(xml) {
  if (!xml.includes(INITIAL) || /android:preview(Layout|Image)=/.test(xml)) throw new Error('wish-widget: expo-widgets changed its Android widget file; the preview cannot be added');
  return xml.replace(INITIAL, `${INITIAL}\n  android:previewLayout="@layout/pbs_widget_preview"\n  android:previewImage="@drawable/pbs_widget_preview"`);
}

// Resource folder suffix for each app language, and the words the widget itself shows when hidden.
const LANGUAGES = [['', 'en'], ['-es', 'es'], ['-ko', 'ko'], ['-b+zh+Hans', 'zh-Hans'], ['-b+zh+Hant', 'zh-Hant']];
// The widget's own colours (src/widget/PBSWish.tsx).
const CREAM = '#F4F0E6';
const INK = '#0E1A22';

const resources = body => `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n${body}\n</resources>\n`;
const colours = (background, text) => `  <color name="pbs_widget_preview_bg">${background}</color>\n  <color name="pbs_widget_preview_text">${text}</color>`;
const escaped = value => value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '\\"').replace(/&/g, '&amp;').replace(/</g, '&lt;');

const LAYOUT = `<?xml version="1.0" encoding="utf-8"?>
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
  android:layout_width="match_parent"
  android:layout_height="match_parent"
  android:background="@drawable/pbs_widget_preview_bg"
  android:padding="12dp">
  <TextView
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:layout_gravity="center"
    android:gravity="center"
    android:text="@string/pbs_widget_quiet"
    android:textColor="@color/pbs_widget_preview_text"
    android:textSize="17sp" />
</FrameLayout>
`;

const SHAPE = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android">
  <solid android:color="@color/pbs_widget_preview_bg" />
  <corners android:radius="24dp" />
</shape>
`;

function writePreview(res) {
  const write = (folder, file, data) => {
    fs.mkdirSync(path.join(res, folder), { recursive: true });
    fs.writeFileSync(path.join(res, folder, file), data);
  };
  write('layout', 'pbs_widget_preview.xml', LAYOUT);
  write('drawable', 'pbs_widget_preview_bg.xml', SHAPE);
  write('values-night', 'pbs_widget_preview.xml', resources(colours(INK, CREAM)));
  for (const [suffix, language] of LANGUAGES) {
    const line = require(`../src/i18n/${language}.json`)['widget.quiet'];
    if (!line) throw new Error(`wish-widget: no quiet line in ${language}`);
    const words = `  <string name="pbs_widget_quiet">${escaped(line)}</string>`;
    write(`values${suffix}`, 'pbs_widget_preview.xml', resources(suffix ? words : `${words}\n${colours(CREAM, INK)}`));
    // Drawn from the same line by scripts/widget-shots/preview-image.swift.
    write(`drawable${suffix}-xxhdpi`, 'pbs_widget_preview.png', fs.readFileSync(path.join(__dirname, '../assets/widget-preview', `${language}.png`)));
  }
}

function androidWidget(res) {
  const folder = path.join(res, 'xml');
  const providers = fs.readdirSync(folder).filter(file => fs.readFileSync(path.join(folder, file), 'utf8').includes('<appwidget-provider'));
  if (!providers.length) throw new Error('wish-widget: no Android widget file to guard');
  for (const file of providers) fs.writeFileSync(path.join(folder, file), withPreview(homeScreenOnly(fs.readFileSync(path.join(folder, file), 'utf8'))));
  writePreview(res);
}

const NAME = 'PBSWish';

function withWishWidget(config) {
  config = withFinalizedMod(config, ['ios', config => {
    const file = path.join(config.modRequest.platformProjectRoot, 'ExpoWidgetsTarget', `${NAME}.swift`);
    fs.writeFileSync(file, previewSafe(fs.readFileSync(file, 'utf8')));
    return config;
  }]);
  return withFinalizedMod(config, ['android', config => {
    androidWidget(path.join(config.modRequest.platformProjectRoot, 'app/src/main/res'));
    return config;
  }]);
}

module.exports = withWishWidget;
Object.assign(module.exports, { previewSafe, homeScreenOnly, androidWidget });
