// Full-screen vertical 9:16 Story Shorts feed (expo-video).
// Auto-plays the active visible Short, pauses off-screen items, supports tap to pause and a mute toggle,
// links to the full story screen, and shows a calm Peace Be Still upgrade card to anyone unpaid beyond
// the first FREE_SHORTS_LIMIT Shorts and today's (never in crisis). The card states that same number.
import { Image } from 'expo-image';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { VideoView, useVideoPlayer } from 'expo-video';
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
import { dawn, fonts, night } from '../../src/theme/tokens';
import { PillButton, NightStatusBar } from '../../src/ui';

function ActiveVideo({
  uri,
  paused,
  muted,
}: {
  uri: string;
  paused: boolean;
  muted: boolean;
}) {
  const player = useVideoPlayer(uri, p => {
    p.loop = true;
    p.muted = muted;
    if (!paused) p.play();
  });

  useEffect(() => {
    player.muted = muted;
  }, [player, muted]);

  useEffect(() => {
    if (paused) player.pause();
    else player.play();
  }, [player, paused]);

  return (
    <VideoView
      player={player}
      contentFit="cover"
      nativeControls={false}
      style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
    />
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
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!active) setPaused(false);
  }, [active]);

  const refLabel = item.passageRef
    ? `${item.passageRef} · ${item.translation}`
    : item.translation;

  return (
    <View testID={`short-slide-${item.id}`} style={{ width, height, backgroundColor: night.bg }}>
      <Image
        source={{ uri: shortPosterUrl(item.posterId, version) }}
        cachePolicy="disk"
        contentFit="cover"
        style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
      />
      {active && <ActiveVideo uri={shortVideoUrl(item.id, version)} paused={paused} muted={muted} />}
      <Pressable
        testID={`short-toggle-${item.id}`}
        accessibilityRole="button"
        accessibilityLabel={paused ? t('shorts.play') : t('shorts.pause')}
        onPress={() => setPaused(p => !p)}
        style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
      />
      <View
        pointerEvents="box-none"
        style={{ flex: 1, justifyContent: 'space-between', paddingHorizontal: 18, paddingTop: topInset + 12, paddingBottom: bottomInset + 12 }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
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
          <Pressable
            testID="shorts-mute"
            accessibilityRole="button"
            accessibilityLabel={muted ? t('shorts.unmute') : t('shorts.mute')}
            onPress={onToggleMute}
            style={{
              minHeight: 44,
              paddingHorizontal: 14,
              justifyContent: 'center',
              borderRadius: 999,
              backgroundColor: 'rgba(14, 26, 34, 0.72)',
            }}
          >
            <Text style={{ fontFamily: fonts.strong, fontSize: 14, color: night.ink }}>
              {muted ? t('shorts.unmute') : t('shorts.mute')}
            </Text>
          </Pressable>
        </View>

        {paused && (
          <View pointerEvents="none" style={{ alignItems: 'center' }}>
            <View
              style={{
                backgroundColor: 'rgba(14, 26, 34, 0.76)',
                paddingHorizontal: 18,
                paddingVertical: 10,
                borderRadius: 999,
              }}
            >
              <Text style={{ fontFamily: fonts.strong, fontSize: 15, color: night.ink }}>{t('shorts.play')}</Text>
            </View>
          </View>
        )}

        <View
          style={{
            gap: 10,
            padding: 16,
            borderRadius: 18,
            backgroundColor: 'rgba(14, 26, 34, 0.78)',
          }}
        >
          {!!refLabel && (
            <View style={{ flexDirection: 'row' }}>
              <View
                style={{
                  backgroundColor: night.raised,
                  borderWidth: 1,
                  borderColor: night.line,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 999,
                }}
              >
                <Text style={{ fontFamily: fonts.mono, fontSize: 12, color: dawn }}>{refLabel}</Text>
              </View>
            </View>
          )}
          <Text style={{ fontFamily: fonts.serif, fontSize: 22, lineHeight: 28, color: night.ink }}>
            {item.title}
          </Text>
          <PillButton onPress={() => onReadStory(item.storyId)}>
            {t('shorts.readFull')}
          </PillButton>
        </View>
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
