// Full-screen vertical 9:16 Story Shorts feed (expo-video).
// Auto-plays the active visible Short, pauses off-screen items, supports tap to pause and a mute toggle.
// The whole 9:16 picture is shown with nothing drawn over it, it stops before the video's drawn end card
// (the reading finishes), then offers Replay. Each Short links to the full story screen, and shows a calm Peace Be Still upgrade card to anyone unpaid beyond
// the first FREE_SHORTS_LIMIT Shorts and today's (never in crisis). The card states that same number.
import { Image } from 'expo-image';
import { useEventListener } from 'expo';
import { Redirect, useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { VideoView, useVideoPlayer, type VideoThumbnail } from 'expo-video';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo, ActivityIndicator, FlatList, Platform, Pressable, ScrollView, View, useWindowDimensions,
} from 'react-native';
import { Text } from '../../src/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { rulesAge, startRoute } from '../../src/model';
import { usePlanPrices } from '../../src/purchases/prices';
import { usePurchases } from '../../src/purchases/provider';
import { useStories } from '../../src/screens/daily/Daily';
import { offersPlans } from '../../src/gates';
import { useSettings, useT } from '../../src/settings';
import {
  FREE_SHORTS_LIMIT,
  shouldShowShortPaywall,
  shortPosterUrl,
  shortVideoUrl,
  startsMuted,
  useStoryShorts,
  type StoryShortItem,
} from '../../src/shorts/catalog';
import { fitVideo, holdAt, nextHeld } from '../../src/shorts/logic';
import { dawn, fonts, night } from '../../src/theme/tokens';
import { PillButton, NightStatusBar, NAME_SCALE } from '../../src/ui';

const FILL = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;

/** How long a film asked to play may take to start before the slide says it can't. Long on purpose: a slow phone
 *  must not be told this falsely, and a film that starts after it takes the message away. */
export const START_WAIT_MS = 20_000;
/** How long "Try again" shows the film loading before the message may come back. With no signal the error returns
 *  at once, and the press would look like it did nothing. */
export const RETRY_SHOWS_MS = 1_000;

/** The playing video and, for its last seconds, a still of its last story frame: the drawn end card names the app
 *  stores, which the app must not show. The sound is left to finish, so no word is cut. */
function ActiveVideo({
  uri,
  durationS,
  posterUri,
  paused,
  muted,
  replays,
  onEnded,
  onFailed,
  onShown,
  onBlocked,
}: {
  uri: string;
  durationS: number;
  posterUri: string;
  paused: boolean;
  muted: boolean;
  replays: number;
  onEnded: () => void;
  /** True when the film cannot play; false again when it starts after all. */
  onFailed: (failed: boolean) => void;
  /** The film has a frame on screen, so the story's picture can come off it. */
  onShown: () => void;
  /** A browser that will not start sound by itself: not a failure, the person presses Play. */
  onBlocked: () => void;
}) {
  const player = useVideoPlayer(uri, p => {
    p.loop = false;
    p.muted = muted;
    p.timeUpdateEventInterval = 0.1;
    if (!paused && Platform.OS !== 'web') p.play();
  });
  const [held, setHeld] = useState(false);
  const [still, setStill] = useState<VideoThumbnail | null>(null);
  const asked = useRef(false);
  const [started, setStarted] = useState(false);
  const broken = useRef(false);
  const alive = useRef(true);
  const host = useRef<React.ComponentRef<typeof View>>(null);

  const begun = () => {
    setStarted(true);
    onFailed(false);
  };
  const broke = () => {
    broken.current = true;
    onFailed(true);
  };
  // On web expo-video calls video.play() and drops what it rejects with, so there the app asks the element itself.
  const start = () => {
    if (Platform.OS !== 'web') return player.play();
    const video = (host.current as unknown as HTMLElement | null)?.querySelector('video');
    video?.play()?.catch((why: { name?: string }) => {
      if (!alive.current || why.name === 'AbortError') return;
      if (why.name === 'NotAllowedError') onBlocked();
      else broke();
    });
  };

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  // The wait counts only while the film is meant to be playing: not while paused, or behind the story page.
  useEffect(() => {
    if (started || paused) return;
    const wait = setTimeout(() => onFailed(true), START_WAIT_MS);
    return () => clearTimeout(wait);
  }, [started, paused]);

  // The player is made while the slide renders, so it may have its answer before anything listens.
  useEffect(() => {
    if (player.status === 'error') broke();
    else if (player.status === 'readyToPlay') begun();
  }, [player]);

  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') return broke();
    if (status !== 'readyToPlay') return;
    broken.current = false;
    begun();
  });

  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    // A film that broke part way still reports the time it stopped at; that is not a start.
    if (currentTime > 0 && !broken.current) {
      begun();
      onShown();
    }
    const total = player.duration > 0 ? player.duration : durationS;
    setHeld(was => nextHeld(was, currentTime, total));
    if (asked.current || !(player.duration > 0)) return;
    asked.current = true;
    // Made at the start, so a slow phone has it in time. Until then, and if it cannot be made, the story art stands in.
    Promise.resolve()
      .then(() => player.generateThumbnailsAsync(holdAt(total), { maxWidth: 720, maxHeight: 1280 }))
      .then(([frame]) => { if (frame) setStill(frame); })
      .catch(() => {});
  });
  useEventListener(player, 'playToEnd', () => {
    setHeld(true);
    onEnded();
  });

  useEffect(() => {
    player.muted = muted;
  }, [player, muted]);

  useEffect(() => {
    if (paused) player.pause();
    else start();
  }, [player, paused]);

  useEffect(() => {
    if (!replays) return;
    // player.replay() plays by itself on web, so there the film is only wound back.
    if (Platform.OS === 'web') player.currentTime = 0;
    else player.replay();
    start();
  }, [player, replays]);

  const film = <VideoView player={player} contentFit="contain" nativeControls={false} onFirstFrameRender={onShown} style={FILL} />;

  return (
    <>
      {Platform.OS === 'web' ? <View ref={host} style={FILL}>{film}</View> : film}
      {/* Mounted from the start and only shown when held: nothing has to load at the moment it is needed. */}
      <Image
        testID="short-still"
        source={still ?? { uri: posterUri }}
        contentFit="cover"
        style={[FILL, { opacity: held ? 1 : 0 }]}
      />
    </>
  );
}

function LockedSlide({
  item,
  version,
  width,
  height,
  topInset,
  bottomInset,
  offers,
  onClose,
  onUpgrade,
}: {
  item: StoryShortItem;
  version: number;
  width: number;
  height: number;
  topInset: number;
  bottomInset: number;
  /** An adult is told what a plan adds; anyone else is told only what is free. */
  offers: boolean;
  onClose: () => void;
  onUpgrade: () => void;
}) {
  const t = useT('journey');
  const prices = usePlanPrices();

  return (
    <View testID={`short-locked-${item.id}`} style={{ width, height, backgroundColor: night.bg }}>
      <Image
        source={{ uri: shortPosterUrl(item.posterId, version) }}
        cachePolicy="disk"
        contentFit="cover"
        style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: 0.22 }}
      />
      <View style={{ flex: 1, justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: topInset + 20, paddingBottom: bottomInset + 20 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-start' }}>
          <Pressable
            testID="shorts-close"
            accessibilityRole="button"
            accessibilityLabel={t('shorts.close')}
            onPress={onClose}
            style={{
              minHeight: 44,
              paddingHorizontal: 14,
              justifyContent: 'center',
              borderRadius: 999,
              backgroundColor: 'rgba(14, 26, 34, 0.72)',
            }}
          >
            <Text style={{ fontFamily: fonts.strong, fontSize: 15, color: night.ink }}>{t('shorts.close')}</Text>
          </Pressable>
        </View>
        <View
          style={{
            backgroundColor: night.raised,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: night.line,
            padding: 24,
            gap: 12,
          }}
        >
          <Text style={{ fontFamily: fonts.mono, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', color: dawn }}>
            {t(offers ? 'shorts.lockedLabel' : 'free.locked')}
          </Text>
          <Text style={{ fontFamily: fonts.serif, fontSize: 24, lineHeight: 32, color: night.ink }}>
            {t(offers ? 'shorts.upgradeTitle' : 'free.shortsTitle')}
          </Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: night.muted }}>
            {t(offers ? 'shorts.upgradeBody' : 'free.shorts', { count: FREE_SHORTS_LIMIT })}
          </Text>
          {offers && <PillButton onPress={onUpgrade}>
            {t('shorts.upgradeCta')}
          </PillButton>}
          {offers && prices && (
            <View style={{ gap: 2 }}>
              <Text style={{ fontFamily: fonts.body, fontSize: 14, lineHeight: 20, textAlign: 'center', color: night.muted }}>
                {t('paid.offer.price', prices)}
              </Text>
              <Text style={{ fontFamily: fonts.body, fontSize: 14, lineHeight: 20, textAlign: 'center', color: night.muted }}>
                {t('paid.keepFree')}
              </Text>
            </View>
          )}
        </View>
        <View />
      </View>
    </View>
  );
}

function ShortSlide({
  item,
  version,
  width,
  height,
  topInset,
  bottomInset,
  active,
  muted,
  onToggleMute,
  onClose,
  onReadStory,
}: {
  item: StoryShortItem;
  version: number;
  width: number;
  height: number;
  topInset: number;
  bottomInset: number;
  active: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onClose: () => void;
  onReadStory: (storyId: string) => void;
}) {
  const t = useT('journey');
  const focused = useIsFocused();
  const [paused, setPaused] = useState(false);
  const [ended, setEnded] = useState(false);
  const [replays, setReplays] = useState(0);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(false);
  // Each try is a new player, so "Try again" loads the film afresh.
  const [attempt, setAttempt] = useState(0);
  const [holding, setHolding] = useState(false);
  const cantPlay = failed && !holding;
  // What the bars leave for the picture; a first guess until the phone has measured it.
  const [area, setArea] = useState({ width, height: height - topInset - bottomInset - 140 });
  const box = fitVideo(area.width, area.height);

  const fromTheStart = () => {
    setPaused(false);
    setEnded(false);
    setReplays(0);
    setFailed(false);
    setShown(false);
    setHolding(false);
  };

  useEffect(() => {
    if (!active) fromTheStart();
  }, [active]);

  const retry = () => {
    fromTheStart();
    setHolding(true);
    setAttempt(n => n + 1);
  };

  useEffect(() => {
    if (!holding) return;
    const hold = setTimeout(() => setHolding(false), RETRY_SHOWS_MS);
    return () => clearTimeout(hold);
  }, [holding, attempt]);

  // iOS reads nothing out by itself; Android and web announce the alert below.
  useEffect(() => {
    if (cantPlay && focused && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(t('shorts.cantPlay'));
  }, [cantPlay, focused]);

  const toggle = () => {
    if (!ended) return setPaused(p => !p);
    setEnded(false);
    setPaused(false);
    setReplays(n => n + 1);
  };
  const state = t(ended ? 'shorts.replay' : paused ? 'shorts.play' : 'shorts.pause');
  const refLabel = item.passageRef
    ? `${item.passageRef} · ${item.translation}`
    : item.translation;
  const posterUri = shortPosterUrl(item.posterId, version);
  const barButton = {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: 999,
    backgroundColor: night.raised,
  } as const;

  return (
    <View testID={`short-slide-${item.id}`} style={{ width, height, backgroundColor: night.bg, paddingTop: topInset + 8, paddingBottom: bottomInset + 12 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, paddingHorizontal: 16, paddingBottom: 8 }}>
        <Pressable testID="shorts-close" accessibilityRole="button" accessibilityLabel={t('shorts.close')} onPress={onClose} style={barButton}>
          <Text style={{ fontFamily: fonts.strong, fontSize: 15, color: night.ink }}>{t('shorts.close')}</Text>
        </Pressable>
        {!cantPlay && (
          <Pressable testID="shorts-mute" accessibilityRole="button" accessibilityLabel={muted ? t('shorts.unmute') : t('shorts.mute')} onPress={onToggleMute} style={barButton}>
            <Text style={{ fontFamily: fonts.strong, fontSize: 14, color: night.ink }}>
              {muted ? t('shorts.unmute') : t('shorts.mute')}
            </Text>
          </Pressable>
        )}
      </View>

      <View
        testID={`short-area-${item.id}`}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
        onLayout={e => setArea({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
      >
        <View testID={`short-video-${item.id}`} style={box}>
          <Image source={{ uri: posterUri }} cachePolicy="disk" contentFit="cover" style={FILL} />
          {active && (
            <ActiveVideo
              key={attempt}
              uri={shortVideoUrl(item.id, version)}
              durationS={item.durationS}
              posterUri={posterUri}
              paused={paused || !focused}
              muted={muted}
              replays={replays}
              onEnded={() => setEnded(true)}
              onFailed={setFailed}
              onShown={() => setShown(true)}
              onBlocked={() => setPaused(true)}
            />
          )}
          {/* Over the player until it has a frame to show, and while it cannot play: never a dark screen. */}
          {active && (!shown || failed) && (
            <Image testID="short-cover" source={{ uri: posterUri }} cachePolicy="disk" contentFit="cover" style={FILL} />
          )}
          {active && attempt > 0 && !shown && !cantPlay && !paused && (
            <ActivityIndicator testID="short-loading" color={night.glow} style={FILL} />
          )}
        </View>
        {cantPlay ? (
          // Scrolls, so the largest text on the smallest phone loses no word and the button is always reachable.
          <ScrollView testID="short-failed" style={FILL} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 12 }}>
            <View style={{ backgroundColor: night.raised, borderRadius: 20, borderWidth: 1, borderColor: night.line, padding: 16, gap: 12 }}>
              <Text
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                maxFontSizeMultiplier={NAME_SCALE}
                style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 24, textAlign: 'center', color: night.ink }}
              >
                {t('shorts.cantPlay')}
              </Text>
              <PillButton onPress={retry}>{t('listen.retry')}</PillButton>
            </View>
          </ScrollView>
        ) : (
          <>
          <Pressable
            testID={`short-toggle-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={[state, item.title, refLabel].filter(Boolean).join(', ')}
            onPress={toggle}
            style={FILL}
          />
          {(paused || ended) && (
            <View pointerEvents="none" style={[FILL, { alignItems: 'center', justifyContent: 'center' }]}>
              <View
                style={{
                  backgroundColor: 'rgba(14, 26, 34, 0.76)',
                  paddingHorizontal: 18,
                  paddingVertical: 10,
                  borderRadius: 999,
                }}
              >
                <Text style={{ fontFamily: fonts.strong, fontSize: 15, color: night.ink }}>{state}</Text>
              </View>
            </View>
          )}
          </>
        )}
      </View>

      <View style={{ gap: 8, paddingHorizontal: 16, paddingTop: 10 }}>
        {item.wordsInVideo === false && (
          <>
            {!!refLabel && <Text style={{ fontFamily: fonts.mono, fontSize: 12, color: dawn }}>{refLabel}</Text>}
            <Text style={{ fontFamily: fonts.serif, fontSize: 22, lineHeight: 28, color: night.ink }}>
              {item.title}
            </Text>
          </>
        )}
        <PillButton onPress={() => onReadStory(item.storyId)}>
          {t('shorts.readFull')}
        </PillButton>
      </View>
    </View>
  );
}

export default function ShortsFeedScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { settings } = useSettings();
  const { paid } = usePurchases();
  const { today } = useStories(useMemo(() => new Date(), []));
  const { manifest, items, loading } = useStoryShorts();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const initialIndex = useMemo(() => {
    if (!id || !items.length) return 0;
    const idx = items.findIndex(item => item.id === id);
    return idx >= 0 ? idx : 0;
  }, [id, items]);

  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [muted, setMuted] = useState(() => startsMuted(Platform.OS, typeof navigator === 'undefined' ? undefined : (navigator as never)));

  useEffect(() => {
    setActiveIndex(initialIndex);
  }, [initialIndex]);

  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 80 }).current;
  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: Array<{ isViewable: boolean; index?: number | null }> }) => {
      const first = viewableItems.find(v => v.isViewable && typeof v.index === 'number');
      if (first && typeof first.index === 'number') setActiveIndex(first.index);
    },
    [],
  );

  const start = startRoute(settings);
  if (start !== '/today') return <Redirect href={start} />;
  if (settings.door !== 'faith') return <Redirect href="/today" />;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/today'));
  const readStory = (storyId: string) =>
    router.push({ pathname: '/today/[page]', params: { page: 'story', id: storyId } });
  const upgrade = () => router.push('/paid');

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: night.bg, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator color={night.glow} />
      </View>
    );
  }

  if (!items.length) return <Redirect href="/today" />;

  const isTeen = rulesAge(settings) !== 'adult';

  return (
    <View style={{ flex: 1, backgroundColor: night.bg }}>
      <NightStatusBar />
      <FlatList
        data={items}
        keyExtractor={item => item.id}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={height}
        snapToAlignment="start"
        initialScrollIndex={initialIndex}
        getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
        viewabilityConfig={viewabilityConfig}
        onViewableItemsChanged={onViewableItemsChanged}
        renderItem={({ item, index }) => {
          const isToday = !!today && item.storyId === today.id;
          if (shouldShowShortPaywall(index, isToday, paid, isTeen)) {
            return (
              <LockedSlide
                item={item}
                version={manifest.version}
                width={width}
                height={height}
                topInset={insets.top}
                bottomInset={insets.bottom}
                offers={offersPlans(rulesAge(settings))}
                onClose={close}
                onUpgrade={upgrade}
              />
            );
          }
          return (
            <ShortSlide
              item={item}
              version={manifest.version}
              width={width}
              height={height}
              topInset={insets.top}
              bottomInset={insets.bottom}
              active={index === activeIndex}
              muted={muted}
              onToggleMute={() => setMuted(m => !m)}
              onClose={close}
              onReadStory={readStory}
            />
          );
        }}
      />
    </View>
  );
}
