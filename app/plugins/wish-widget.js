// Two changes to what expo-widgets generates, both so her words are never seen where she did not put them
// (docs: https://docs.expo.dev/versions/v58.0.0/sdk/widgets/, https://developer.apple.com/documentation/widgetkit).
// iPhone: the widget gallery asks the widget for a snapshot and expo-widgets answers it from what is stored; a
// preview now gets the placeholder, which never reads storage.
// Android: the widget is a home-screen widget only (not_keyguard, so never on a lock screen).
// Both stop the build loudly if expo-widgets changes what it writes: a silent miss would ship the leak.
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

const NAME = 'PBSWish';

function withWishWidget(config) {
  config = withFinalizedMod(config, ['ios', config => {
    const file = path.join(config.modRequest.platformProjectRoot, 'ExpoWidgetsTarget', `${NAME}.swift`);
    fs.writeFileSync(file, previewSafe(fs.readFileSync(file, 'utf8')));
    return config;
  }]);
  return withFinalizedMod(config, ['android', config => {
    const folder = path.join(config.modRequest.platformProjectRoot, 'app/src/main/res/xml');
    const providers = fs.readdirSync(folder).filter(file => fs.readFileSync(path.join(folder, file), 'utf8').includes('<appwidget-provider'));
    if (!providers.length) throw new Error('wish-widget: no Android widget file to guard');
    for (const file of providers) fs.writeFileSync(path.join(folder, file), homeScreenOnly(fs.readFileSync(path.join(folder, file), 'utf8')));
    return config;
  }]);
}

module.exports = withWishWidget;
Object.assign(module.exports, { previewSafe, homeScreenOnly });
