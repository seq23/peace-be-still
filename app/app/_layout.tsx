// Root: fonts, the person's saved choices, and the stack. The tabs layout and Settings send anyone who has not
// finished onboarding to the first unfinished step, so a deep link never skips the door or the birth year.
import { Figtree_400Regular, Figtree_600SemiBold } from '@expo-google-fonts/figtree';
import { LibreCaslonText_400Regular, LibreCaslonText_400Regular_Italic } from '@expo-google-fonts/libre-caslon-text';
import { SplineSansMono_500Medium } from '@expo-google-fonts/spline-sans-mono';
import { useFonts } from 'expo-font';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import React from 'react';
import { ActivityIndicator, StatusBar, View } from 'react-native';
import { Text } from '../src/ui/Text';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { crashes } from '../src/crash';
import { PurchasesProvider } from '../src/purchases/provider';
import { ReminderSync } from '../src/reminders';
import { SettingsProvider, useSettings, useT } from '../src/settings';
import { Body, Screen, usePalette } from '../src/ui';
import { WidgetSync } from '../src/widget/Sync';
import { ErrorScreen } from '../src/ui/ErrorScreen';
import { fonts } from '../src/theme/tokens';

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
  React.useEffect(() => { if (ready) void crashes.setAge(age); }, [ready, age]);
  const t = useT();
  const c = usePalette();
  if (!ready || !fontsLoaded) return <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: 'center' }}><ActivityIndicator color={c.accent} /></View>;
  // Nothing can be tapped: a failed read must never let anyone redo an age restriction.
  if (readFailed) return <Screen><Body muted={false} style={{ marginTop: 40 }}><Text accessibilityRole="alert">{t('error.read')}</Text></Body></Screen>;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {/* Android draws the status bar icons white unless told: invisible on cream. */}
      <StatusBar barStyle={c.dark || saveFailed ? 'light-content' : 'dark-content'} />
      <ReminderSync />
      {saveFailed ? (
        <SafeAreaView edges={['top']} style={{ backgroundColor: c.wine }}>
          <Text accessibilityRole="alert" style={{ color: c.on, padding: 12, textAlign: 'center', fontFamily: fonts.body }}>{t('error.save')}</Text>
        </SafeAreaView>
      ) : null}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Screen name="shorts/[id]" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
      </Stack>
    </View>
  );
}
