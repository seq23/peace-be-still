// Horizontal Story Shorts row for Today (right below Today's Story on the God's Word door).
// Renders nothing when the manifest is empty or offline so Today never shows an empty box.
import { rulesAge } from '../model';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from '../ui/Text';
import Svg, { Path, Rect } from 'react-native-svg';
import { usePurchases } from '../purchases/provider';
import { offersPlans } from '../gates';
import { useSettings, useT } from '../settings';
import { fonts, night } from '../theme/tokens';
import { Label, NAME_SCALE, useBigText, usePalette } from '../ui';
import { fitScale } from '../ui/wordFit';
import { isShortFree, shortPosterUrl, useStoryShorts } from './catalog';

function LockIcon({ color }: { color: string }) {
  return (
    <Svg width={12} height={12} viewBox="0 0 16 16" fill="none">
      <Path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      <Rect x={3} y={7} width={10} height={7} rx={2} stroke={color} strokeWidth={1.6} />
    </Svg>
  );
}

export function ShortsRow({ todayStoryId }: { todayStoryId?: string }) {
  const { manifest, items } = useStoryShorts();
  const { paid } = usePurchases();
  const { settings } = useSettings();
  const t = useT('journey');
  const c = usePalette();
  const router = useRouter();
  // At large text the cover grows with its words (they stop at NAME_SCALE); at 124 pt a title broke as "Pea/ce".
  const zoom = useBigText() ? NAME_SCALE : 1;
  const coverWidth = 124 * zoom;

  if (!items.length) return null;

  const isTeen = rulesAge(settings) !== 'adult';

  return (
    <View testID="story-shorts-row" style={{ gap: 10 }}>
      <Label>{t('shorts.label')}</Label>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 12, paddingRight: 4 }}
      >
        {items.map((item, index) => {
          const isToday = !!todayStoryId && item.storyId === todayStoryId;
          const free = isShortFree(index, isToday, paid, isTeen);
          const seconds = Math.max(1, Math.round(item.durationS || 60));
          const duration = t('shorts.duration', { seconds });
          return (
            <Pressable
              key={item.id}
              testID={`story-short-card-${item.id}`}
              accessibilityRole="button"
              accessibilityLabel={`${item.title}, ${duration}${free ? '' : `, ${t(offersPlans(rulesAge(settings)) ? 'shorts.lockedLabel' : 'free.locked')}`}`}
              onPress={() => router.push({ pathname: '/shorts/[id]', params: { id: item.id } })}
              style={({ pressed }) => ({
                width: coverWidth,
                height: 220 * zoom,
                borderRadius: 16,
                overflow: 'hidden',
                backgroundColor: night.raised,
                borderWidth: 1,
                borderColor: c.line,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <Image
                source={{ uri: shortPosterUrl(item.posterId, manifest.version) }}
                cachePolicy="disk"
                contentFit="cover"
                style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
              />
              <View
                style={{
                  position: 'absolute',
                  top: 8,
                  left: 8,
                  right: 8,
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                {!free ? (
                  <View
                    testID={`story-short-lock-${item.id}`}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      backgroundColor: 'rgba(14, 26, 34, 0.78)',
                      paddingHorizontal: 7,
                      paddingVertical: 3,
                      borderRadius: 999,
                    }}
                  >
                    <LockIcon color={night.ink} />
                  </View>
                ) : (
                  <View />
                )}
                <View
                  style={{
                    backgroundColor: 'rgba(14, 26, 34, 0.78)',
                    paddingHorizontal: 7,
                    paddingVertical: 3,
                    borderRadius: 999,
                  }}
                >
                  <Text maxFontSizeMultiplier={NAME_SCALE} style={{ fontFamily: fonts.mono, fontSize: 11, color: night.ink }}>{duration}</Text>
                </View>
              </View>
              <View
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  padding: 10,
                  backgroundColor: 'rgba(14, 26, 34, 0.76)',
                  gap: 2,
                }}
              >
                <Text
                  numberOfLines={2}
                  // The room is the cover less its padding and border.
                  maxFontSizeMultiplier={Math.min(NAME_SCALE, fitScale(item.title, 14, coverWidth - 22))}
                  style={{ fontFamily: fonts.serif, fontSize: 14, lineHeight: 18, color: night.ink }}
                >
                  {item.title}
                </Text>
                {!!item.passageRef && (
                  <Text
                    numberOfLines={1}
                    maxFontSizeMultiplier={NAME_SCALE}
                    style={{ fontFamily: fonts.mono, fontSize: 10, color: night.muted }}
                  >
                    {item.passageRef}
                  </Text>
                )}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
