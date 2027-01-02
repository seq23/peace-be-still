// The tab bar (expo-router Tabs) follows the door and the age: tabsFor() hides Chat under 13 and Bible on
// the Mindset door. Inside the tabs the journey's language applies (Mi Refugio is Spanish).
import { Redirect, Tabs, usePathname } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { askForRatingOnOpen } from '../../src/askForRating';
import { markOpened, onboarded, rulesAge, startRoute, tabsFor, type Tab } from '../../src/model';
import { ageMarkCleared } from '../../src/chat/api';
import { useSettings, useT } from '../../src/settings';
import { TabIcon } from '../../src/ui/art';
import { usePalette } from '../../src/ui';
import { fonts } from '../../src/theme/tokens';

const ALL: Tab[] = ['today', 'chat', 'bible', 'nights', 'more'];

// The navigator's own 49 pt bar fits only its 10 pt label: a tab is 5 pt padding, a 28 pt icon box, the label,
// 5 pt padding. Ours is 12 pt on a 16 pt line, so the bar is sized from that content (plus 4 pt of air), and
// the navigator adds the home-indicator inset as padding itself. The preview check measures every label.
const TAB_LABEL = { fontSize: 12, lineHeight: 16 } as const;
const TAB_BAR_CONTENT = 5 + 28 + TAB_LABEL.lineHeight + 5 + 4;

export default function TabsLayout() {
  const { settings, save } = useSettings();
  const t = useT('journey');
  const c = usePalette();
  const shown = tabsFor(settings);
  // A chat that closes while it is being read keeps its tab until she leaves: expo-router sends a focused tab that
  // turns hidden (href: null) straight to Today, and the closing message and its help lines were never read. Set
  // while rendering, because the navigator's own redirect runs before any effect here could. With AI off under Teens
  // and parents the route stays too while she is on it: a link to chat says it is off, with the crisis line.
  const onChat = usePathname() === '/chat';
  const reading = useRef(false);
  reading.current = onChat && (reading.current || shown.includes('chat'));
  const insets = useSafeAreaInsets();
  const ready = onboarded(settings);
  // Each day she opens the app counts once toward Today's "N days this week".
  useEffect(() => {
    const next = ready ? markOpened(settings) : null;
    if (next) save(next);
  }, [ready, settings, save]);
  // Native in-app review prompt: asked on a calm daytime open after a completed whispered sleep session.
  useEffect(() => {
    if (!ready || Platform.OS === 'web') return;
    void askForRatingOnOpen(rulesAge(settings));
    const sub = AppState.addEventListener('change', next => {
      if (next === 'active') void askForRatingOnOpen(rulesAge(settings));
    });
    return () => sub.remove();
  }, [ready, settings.age, settings.saidTeen, settings.saidChild, settings.parentAge, settings.storeAge]);
  // Support can clear an age mark set in chat; asked once as the app opens. No answer keeps the mark.
  const latest = useRef(settings);
  latest.current = settings;
  const marked = ready && !!(settings.saidTeen || settings.saidChild);
  useEffect(() => {
    if (!marked || !latest.current.age) return;
    void ageMarkCleared(latest.current.age).then(cleared => {
      if (cleared) save({ ...latest.current, saidTeen: undefined, saidChild: undefined });
    });
  }, [marked, save]);
  // The tabs exist only once onboarding is done; a deep link before that goes to the first unfinished step.
  if (!ready) return <Redirect href={startRoute(settings)} />;
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: c.accent,
      tabBarInactiveTintColor: c.muted,
      tabBarStyle: { backgroundColor: c.card, borderTopColor: c.line, height: TAB_BAR_CONTENT + insets.bottom },
      tabBarLabelStyle: { fontFamily: fonts.body, ...TAB_LABEL },
      // The bar has a set height, so its words stay this size (iOS already does; Android cut them at large text).
      // The whole word is still what a screen reader says.
      tabBarAllowFontScaling: false,
      sceneStyle: { backgroundColor: c.bg },
    }}>
      {ALL.map(tab => (
        <Tabs.Screen key={tab} name={tab} options={{
          title: t(`tabs.${tab}`),
          href: shown.includes(tab) || (tab === 'chat' && (reading.current || (onChat && !!settings.aiOff))) ? undefined : null,
          tabBarIcon: ({ color }) => <TabIcon tab={tab} color={String(color)} />,
        }} />
      ))}
    </Tabs>
  );
}
