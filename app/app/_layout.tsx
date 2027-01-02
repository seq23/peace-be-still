// Root: fonts, the person's saved choices, and the stack. The tabs layout and Settings send anyone who has not
// finished onboarding to the first unfinished step, so a deep link never skips the door or the birth year.
import { Figtree_400Regular, Figtree_600SemiBold } from '@expo-google-fonts/figtree';
import { LibreCaslonText_400Regular, LibreCaslonText_400Regular_Italic } from '@expo-google-fonts/libre-caslon-text';
import { SplineSansMono_500Medium } from '@expo-google-fonts/spline-sans-mono';
import { useFonts } from 'expo-font';
import { Stack, usePathname, type ErrorBoundaryProps } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Platform, StatusBar, View } from 'react-native';
import { Text } from '../src/ui/Text';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ageSettled, forgetForParent } from '../src/chat/api';
import { crashes } from '../src/crash';
import { PurchasesProvider } from '../src/purchases/provider';
import { ReminderSync } from '../src/reminders';
import { SettingsProvider, useSettings, useT } from '../src/settings';
import { Body, Screen, useLightStatusBar, usePalette } from '../src/ui';
import { WidgetSync } from '../src/widget/Sync';
import { LetterSync } from '../src/wish/LetterSync';
import { ErrorScreen } from '../src/ui/ErrorScreen';
import { fonts } from '../src/theme/tokens';
import { rulesAge } from '../src/model';

/** Any screen that throws lands here (expo-router's route error boundary), never on a white screen. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <Caught error={error} retry={() => void retry()} />;
}

/** The error screen, and the crash report that goes with it (adult phones only: src/crash). */
function Caught({ error, retry }: { error: Error; retry: () => void }) {
  React.useEffect(() => { void crashes.report(error, false); }, [error]);
  return <ErrorScreen retry={retry} />;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ LibreCaslonText_400Regular, LibreCaslonText_400Regular_Italic, Figtree_400Regular, Figtree_600SemiBold, SplineSansMono_500Medium });
  return (
    <SafeAreaProvider>
      <SettingsProvider>
        {/* A font that fails or times out (a slow phone) falls back to the system face; it never holds the app on a spinner. */}
        <WidgetSync />
        <PurchasesProvider><Root fontsLoaded={fontsLoaded || !!fontError} /></PurchasesProvider>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}

export function Root({ fontsLoaded }: { fontsLoaded: boolean }) {
  const { settings, ready, readFailed, saveFailed } = useSettings();
  // Unknown until the settings are read, and unknown sends nothing.
  const age = ready && !readFailed ? settings.age ?? null : null;
  // Crash reports follow the rules age; the chat token below is made for the typed one.
  const band = ready && !readFailed ? rulesAge(settings) : null;
  React.useEffect(() => { if (ready) void crashes.setAge(band); }, [ready, band]);
  // Also on each start: a token made for another age is put aside and its note deleted, for a child too.
  React.useEffect(() => { if (ready) void ageSettled(age); }, [ready, age]);
  // A parent's mark (Teens and parents) or the app store's answer that makes her younger than the typed age deletes
  // the chat summary too.
  const parentAge = ready && !readFailed ? settings.parentAge : undefined;
  const storeAge = ready && !readFailed ? settings.storeAge : undefined;
  const marked = parentAge === 'child' || storeAge === 'child' || ((parentAge === 'teen' || storeAge === 'teen') && age === 'adult');
  React.useEffect(() => { if (marked) void forgetForParent(); }, [marked, parentAge, storeAge]);
  const t = useT();
  const c = usePalette();
  // Drawn again on every move between screens, so the clock follows the app past midnight and 5 AM.
  usePathname();
  // Both are needed. iOS asks the screen in front (react-native-screens: the Stack's statusBarStyle, or it follows
  // the phone and ignores the app's own night); Android and an iOS modal follow <StatusBar>.
  const light = useLightStatusBar() || saveFailed;
  const bar = <StatusBar barStyle={light ? 'light-content' : 'dark-content'} />;
  if (!ready || !fontsLoaded) return <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: 'center' }}>{bar}<ActivityIndicator color={c.accent} /></View>;
  // Nothing can be tapped: a failed read must never let anyone redo an age restriction.
  if (readFailed) return <>{bar}<Screen><Body muted={false} style={{ marginTop: 40 }}><Text accessibilityRole="alert">{t('error.read')}</Text></Body></Screen></>;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {bar}
      <ReminderSync />
      <LetterSync />
      {saveFailed ? (
        <SafeAreaView edges={['top']} style={{ backgroundColor: c.wine }}>
          <Text accessibilityRole="alert" style={{ color: c.on, padding: 12, textAlign: 'center', fontFamily: fonts.body }}>{t('error.save')}</Text>
        </SafeAreaView>
      ) : null}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, ...(Platform.OS === 'ios' && { statusBarStyle: light ? 'light' as const : 'dark' as const }) }}>
        <Stack.Screen name="shorts/[id]" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
      </Stack>
    </View>
  );
}
