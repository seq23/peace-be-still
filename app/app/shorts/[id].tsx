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
  ActivityIndicator, FlatList, Platform, Pressable, View, useWindowDimensions,
} from 'react-native';
import { Text } from '../../src/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { startRoute } from '../../src/model';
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
import { PillButton, NightStatusBar } from '../../src/ui';

const FILL = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;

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
}: {
  uri: string;
  durationS: number;
  posterUri: string;
  paused: boolean;
  muted: boolean;
  replays: number;
  onEnded: () => void;
}) {
  const player = useVideoPlayer(uri, p => {
    p.loop = false;
    p.muted = muted;
    p.timeUpdateEventInterval = 0.1;
    if (!paused) p.play();
  });
  const [held, setHeld] = useState(false);
  const [still, setStill] = useState<VideoThumbnail | null>(null);
  const asked = useRef(false);

  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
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
    else player.play();
  }, [player, paused]);

  useEffect(() => {
    if (!replays) return;
    player.replay();
    player.play();
  }, [player, replays]);

  return (
    <>
      <VideoView player={player} contentFit="contain" nativeControls={false} style={FILL} />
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
  // What the bars leave for the picture; a first guess until the phone has measured it.
  const [area, setArea] = useState({ width, height: height - topInset - bottomInset - 140 });
  const box = fitVideo(area.width, area.height);

  useEffect(() => {
    if (active) return;
    setPaused(false);
    setEnded(false);
    setReplays(0);
  }, [active]);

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
        <Pressable testID="shorts-mute" accessibilityRole="button" accessibilityLabel={muted ? t('shorts.unmute') : t('shorts.mute')} onPress={onToggleMute} style={barButton}>
          <Text style={{ fontFamily: fonts.strong, fontSize: 14, color: night.ink }}>
            {muted ? t('shorts.unmute') : t('shorts.mute')}
          </Text>
        </Pressable>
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
              uri={shortVideoUrl(item.id, version)}
              durationS={item.durationS}
              posterUri={posterUri}
              paused={paused || !focused}
              muted={muted}
              replays={replays}
              onEnded={() => setEnded(true)}
            />
          )}
        </View>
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

  const isTeen = settings.age !== 'adult';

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
                offers={offersPlans(settings.age)}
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
