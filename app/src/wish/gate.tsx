// Who may open a wish screen: the Mindset door, a wish she is shown, and the journal feature writing belongs to.
import { Redirect } from 'expo-router';
import React from 'react';
import { onboarded, startRoute } from '../model';
import { useCanUse } from '../purchases/provider';
import { useSettings } from '../settings';
import { wishShown } from './open';
import { useWishBook } from './phone';

export function WishGate({ children }: { children: React.ReactNode }) {
  const { settings } = useSettings();
  const canUse = useCanUse();
  const saved = useWishBook();
  if (!onboarded(settings)) return <Redirect href={startRoute(settings)} />;
  const shown = wishShown(settings, saved);
  if (settings.door !== 'mindset' || shown === false || !canUse('journal')) return <Redirect href="/today" />;
  if (shown === null) return null;
  return <>{children}</>;
}
