import React from 'react';
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { SmartImage } from '@/components/SmartImage';
import SeedImageCarousel from '@/components/SeedImageCarousel';
import { Seed } from '@/types/database';
import { useTheme } from '@/lib/theme';
import { spacing, radius, shadows, fontFamily, fontSize } from '@/lib/tokens';
import { getSeedQuantityLabel } from '@/lib/services/seedCabinetService';

interface SeedCardProps {
  seed: Seed;
  onPress: () => void;
}

const SUPABASE_URL = 'https://fodtwysfcqltykejkffn.supabase.co';
const SEED_IMAGE_BUCKET = 'seed-images';
const DEFAULT_FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=400&h=400&fit=crop&crop=center&auto=format&q=60';

function constructSeedImageUrl(path: string): string {
  if (path.startsWith('http')) return path;
  if (path.startsWith('/storage')) return `${SUPABASE_URL}${path}`;
  return `${SUPABASE_URL}/storage/v1/object/public/${SEED_IMAGE_BUCKET}/${path}`;
}

function getSeedImageUris(seed: Seed): string[] {
  if (!seed.seed_images) return [];

  if (Array.isArray(seed.seed_images)) {
    return seed.seed_images
      .map((image) => {
        if (!image || typeof image !== 'object' || typeof image.url !== 'string') return null;
        const trimmedUrl = image.url.trim();
        return trimmedUrl ? constructSeedImageUrl(trimmedUrl) : null;
      })
      .filter((imageUri): imageUri is string => Boolean(imageUri));
  }

  if (typeof seed.seed_images === 'string' && seed.seed_images.trim()) {
    return [constructSeedImageUrl(seed.seed_images.trim())];
  }

  return [];
}

function getSeedFallbackImageUri(seed: Seed): string {
  const type = (seed.type || '').toLowerCase();
  if (type.includes('tomato'))
    return 'https://images.unsplash.com/photo-1592841200221-a6898f307baa?w=400&h=400&fit=crop&crop=center&auto=format&q=60';
  if (type.includes('pea'))
    return 'https://images.unsplash.com/photo-1587049693270-c7560da11218?w=400&h=400&fit=crop&crop=center&auto=format&q=60';
  if (type.includes('herb'))
    return 'https://images.unsplash.com/photo-1466692476868-aef1dfb1e735?w=400&h=400&fit=crop&crop=center&auto=format&q=60';
  if (type.includes('flower'))
    return 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=400&h=400&fit=crop&crop=center&auto=format&q=60';
  return 'https://images.unsplash.com/photo-1530836369250-ef72a3f5cda8?w=400&h=400&fit=crop&crop=center&auto=format&q=60';
}

export function SeedCard({ seed, onPress }: SeedCardProps) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const [isCarouselVisible, setIsCarouselVisible] = React.useState(false);
  const seedImageUris = getSeedImageUris(seed);
  const hasUploadedImages = seedImageUris.length > 0;
  const quantity = getSeedQuantityLabel(seed.quantity, seed.quantity_unit);

  return (
    <>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, shadowColor: colors.shadowColor }]}>
        <Pressable
          style={styles.imageContainer}
          onPress={hasUploadedImages ? () => setIsCarouselVisible(true) : onPress}
          accessibilityRole="button"
          accessibilityLabel={hasUploadedImages ? `Open ${seed.seed_name} image gallery` : `View ${seed.seed_name} details`}
        >
          <SmartImage
            uri={seedImageUris[0] ?? getSeedFallbackImageUri(seed)}
            style={styles.seedImage}
            resizeMode="cover"
            fallbackUri={DEFAULT_FALLBACK_IMAGE}
          />
          {hasUploadedImages && (
            <View style={styles.imageBadge}>
              <Text style={styles.imageBadgeText}>
                {seedImageUris.length} {seedImageUris.length === 1 ? 'photo' : 'photos'}
              </Text>
            </View>
          )}
        </Pressable>

        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`View ${seed.seed_name} details, ${seed.type}, ${quantity}`}
          style={[styles.content, { height: 48 + 110 * Math.max(fontScale, 1) }]}
        >
          <Text
            numberOfLines={2}
            style={[styles.seedName, { color: colors.text, height: 48 * Math.max(fontScale, 1) }]}
          >
            {seed.seed_name}
          </Text>
          <Text numberOfLines={1} style={[styles.meta, { color: colors.textSecondary }]}>{seed.type}</Text>
          <Text numberOfLines={1} style={[styles.meta, { color: colors.textSecondary }]}>{quantity}</Text>
          <Text numberOfLines={1} style={[styles.detailsLink, { color: colors.primary }]}>View seed details</Text>
        </Pressable>
      </View>
      <SeedImageCarousel
        images={seedImageUris}
        visible={isCarouselVisible}
        onClose={() => setIsCarouselVisible(false)}
        seedName={seed.seed_name}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    ...shadows.md,
  },
  imageContainer: {
    width: '100%',
    height: 160,
    position: 'relative',
  },
  seedImage: {
    width: '100%',
    height: '100%',
  },
  imageBadge: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
    borderRadius: radius.full,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    backgroundColor: 'rgba(0,0,0,0.58)',
  },
  imageBadgeText: {
    fontSize: fontSize.xs,
    fontFamily: fontFamily.medium,
    color: '#fff',
  },
  content: {
    padding: spacing.md,
    justifyContent: 'space-between',
  },
  seedName: {
    fontSize: fontSize.lg,
    lineHeight: 24,
    fontFamily: fontFamily.bold,
  },
  meta: {
    fontSize: fontSize.sm,
    lineHeight: 20,
    fontFamily: fontFamily.regular,
  },
  detailsLink: {
    fontSize: fontSize.sm,
    lineHeight: 20,
    fontFamily: fontFamily.semiBold,
  },
});
