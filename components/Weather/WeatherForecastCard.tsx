import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, LayoutChangeEvent } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { WeatherMeteocon } from './MeteoconsFinal';
import { WeatherForecast } from '../../types/weather';
import { useTheme, ThemeColors } from '@/lib/theme';
import { fontSize, radius, spacing } from '@/lib/tokens';
import { AppCard } from '@/components/ui/AppCard';

const MIN_DAY_WIDTH = 108;
const DAY_GAP = spacing.sm;

interface WeatherForecastCardProps {
  forecast: WeatherForecast[];
  showTitle?: boolean;
}

export const WeatherForecastCard: React.FC<WeatherForecastCardProps> = ({ 
  forecast, 
  showTitle = true 
}) => {
  const [availableWidth, setAvailableWidth] = useState(0);
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const allDaysFit =
    forecast.length * MIN_DAY_WIDTH + (forecast.length - 1) * DAY_GAP <= availableWidth;
  const visibleDays = Math.max(1, Math.floor((availableWidth + DAY_GAP) / (MIN_DAY_WIDTH + DAY_GAP)));
  // The extra 0.35 leaves part of the next day visible as a scroll cue.
  const scrollDayWidth = availableWidth
    ? Math.max(100, (availableWidth - visibleDays * DAY_GAP) / (visibleDays + 0.35))
    : MIN_DAY_WIDTH;

  const handleLayout = (event: LayoutChangeEvent) => {
    setAvailableWidth(event.nativeEvent.layout.width);
  };
  
  const formatDate = (dateString: string): string => {
    // new Date('YYYY-MM-DD') is UTC midnight, which shows as the previous day west of UTC.
    const [year, month, dayOfMonth] = dateString.split('-').map(Number);
    const date = new Date(year, month - 1, dayOfMonth);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (date.toDateString() === tomorrow.toDateString()) {
      return 'Tomorrow';
    } else {
      return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    }
  };

  const renderDayCard = (day: WeatherForecast, index: number) => (
    <View
      key={day.date}
      testID={`forecast-day-${day.date}`}
      style={[
        styles.dayCard,
        allDaysFit ? styles.gridDayCard : { width: scrollDayWidth },
        index === 0 && styles.firstCard,
      ]}
      accessible
      accessibilityLabel={`${formatDate(day.date)}, ${day.condition.description}, high ${Math.round(day.temp.max)} degrees, low ${Math.round(day.temp.min)} degrees, rain ${Math.round(day.precipitation?.probability || 0)} percent, humidity ${day.humidity} percent, wind ${Math.round(day.wind.speed)} miles per hour`}
    >
      {/* Date Header */}
      <Text style={styles.dayLabel}>{formatDate(day.date)}</Text>
      
      {/* Weather Icon */}
      <View style={styles.iconContainer}>
        <WeatherMeteocon
          weatherCode={day.condition.icon || '01d'}
          size={40}
          style={styles.weatherIcon}
        />
      </View>
      
      {/* Temperature */}
      <View style={styles.tempRow}>
        <Text style={styles.temp}>
          {Math.round(day.temp.max)}°
        </Text>
        <Text style={styles.tempDivider}>/</Text>
        <Text style={[styles.temp, styles.tempLow]}>
          {Math.round(day.temp.min)}°
        </Text>
      </View>

      {/* Condition Description */}
      <Text style={styles.condition} numberOfLines={2}>
        {day.condition.description}
      </Text>

      {/* Weather Details Grid */}
      <View style={styles.detailsGrid}>
        {/* Precipitation */}
        <View style={styles.detailRow}>
          <FontAwesome5 name="tint" size={12} color={colors.icon} />
          <Text style={styles.detailLabel}>Rain</Text>
          <Text style={styles.detailValue}>
            {day.precipitation?.probability ? `${Math.round(day.precipitation.probability)}%` : '0%'}
          </Text>
        </View>

        {/* Humidity */}
        <View style={styles.detailRow}>
          <FontAwesome5 name="water" size={12} color={colors.icon} />
          <Text style={styles.detailLabel}>Humid</Text>
          <Text style={styles.detailValue}>{day.humidity}%</Text>
        </View>

        {/* Wind */}
        <View style={styles.detailRow}>
          <FontAwesome5 name="wind" size={12} color={colors.icon} />
          <Text style={styles.detailLabel}>Wind</Text>
          <Text style={styles.detailValue}>{Math.round(day.wind.speed)} mph</Text>
        </View>
      </View>
    </View>
  );

  return (
    <AppCard>
      {showTitle && (
        <Text style={styles.title} accessibilityRole="header">
          {forecast.length}-Day Forecast
        </Text>
      )}
      
      <View testID="forecast-layout" onLayout={handleLayout}>
        {allDaysFit ? (
          <View testID="forecast-grid" style={styles.gridContainer}>
            {forecast.map(renderDayCard)}
          </View>
        ) : (
          <ScrollView
            testID="forecast-scroll"
            horizontal
            showsHorizontalScrollIndicator={true}
            contentContainerStyle={styles.scrollContent}
            nestedScrollEnabled={true}
          >
            {forecast.map(renderDayCard)}
          </ScrollView>
        )}
      </View>
    </AppCard>
  );
};

function getStyles(colors: ThemeColors) {
  return StyleSheet.create({
    title: {
      fontSize: fontSize.lg,
      fontWeight: 'bold',
      color: colors.text,
      marginBottom: spacing.md,
    },
    scrollContent: {
      gap: DAY_GAP,
      paddingBottom: spacing.sm,
    },
    gridContainer: {
      flexDirection: 'row',
      gap: DAY_GAP,
    },
    dayCard: {
      alignItems: 'center',
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
    },
    gridDayCard: {
      flex: 1,
    },
    firstCard: {
      backgroundColor: colors.primary + '20',
    },
    dayLabel: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.text,
      marginBottom: 8,
      textAlign: 'center',
    },
    weatherIcon: {
      marginBottom: 8,
    },
    condition: {
      fontSize: 12,
      color: colors.text,
      textAlign: 'center',
      marginBottom: 8,
      textTransform: 'capitalize',
      minHeight: 32,
    },
    iconContainer: {
      alignItems: 'center',
      marginBottom: 8,
    },
    tempRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 4,
    },
    temp: {
      fontSize: 18,
      fontWeight: 'bold',
      color: colors.text,
    },
    tempDivider: {
      fontSize: 14,
      color: colors.textSecondary,
      marginHorizontal: 2,
    },
    tempLow: {
      fontSize: 16,
      color: colors.textSecondary,
      fontWeight: 'normal',
    },
    detailsGrid: {
      width: '100%',
      marginTop: 4,
    },
    detailRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 2,
    },
    detailLabel: {
      fontSize: 11,
      color: colors.textSecondary,
      marginLeft: 4,
      flex: 1,
    },
    detailValue: {
      fontSize: 11,
      color: colors.text,
      fontWeight: '500',
    },
  });
}