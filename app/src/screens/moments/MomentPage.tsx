import { Redirect, useRouter } from 'expo-router';
import React from 'react';
import { startRoute } from '../../model';
import type { Moment as MomentEntry } from '../../moments';
import { useSettings } from '../../settings';
import { Moment } from './Moment';

/** A "For when…" moment's page: the God's Word door only (the Mindset door never sees scripture). */
export function MomentPage({ moment }: { moment: MomentEntry | undefined }) {
  const { settings } = useSettings();
  const router = useRouter();
  const start = startRoute(settings);
  if (start !== '/today') return <Redirect href={start} />;
  if (settings.door !== 'faith' || !moment) return <Redirect href="/today" />;
  return <Moment moment={moment}
    back={() => (router.canGoBack() ? router.back() : router.replace('/today'))}
    listen={track => router.push({ pathname: '/listen/[track]', params: { track: track.sha256 } })}
    talk={() => router.navigate({ pathname: '/chat', params: { moment: moment.id } })} />;
}
