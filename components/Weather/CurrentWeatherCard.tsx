import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { WeatherMeteocon } from './MeteoconsFinal';
import { CurrentWeather } from '../../types/weather';
import { useTheme, ThemeColors } from '@/lib/theme';
import { AppCard } from '@/components/ui/AppCard';

interface CurrentWeatherCardProps {
  weather: CurrentWeather;
  onPress?: () => void;
}

export const CurrentWeatherCard: React.FC<CurrentWeatherCardProps> = ({ weather, onPress }) => {
  const { colors } = useTheme();
  const styles = getStyles(colors);

  const formatTime = (timestamp: number): string => {
    return new Date(timestamp).toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true 
    });
  };

  return (
    <AppCard>
      <View style={styles.mainWeather}>
        <View style={styles.temperatureSection}>
          <Text style={styles.temperature}>
            {Math.round(weather.temperature)}°
          </Text>
          <Text style={styles.feelsLike}>
            Feels like {Math.round(weather.feelsLike)}°
          </Text>
        </View>

        <View style={styles.conditionSection}>
          <WeatherMeteocon
            weatherCode={weather.condition.icon || '01d'}
            size={50}
            style={styles.weatherIcon}
          />
          <Text style={styles.condition}>{weather.condition.description}</Text>
        </View>
      </View>

      <View style={styles.details}>
        <View style={styles.detailRow}>
          <View style={styles.detailItem}>
            <FontAwesome5 name="tint" size={16} color={colors.icon} />
            <Text style={styles.detailLabel}>Humidity</Text>
            <Text style={styles.detailValue}>{weather.humidity}%</Text>
          </View>
          
          <View style={styles.detailItem}>
            <FontAwesome5 name="wind" size={16} color={colors.icon} />
            <Text style={styles.detailLabel}>Wind</Text>
            <Text style={styles.detailValue}>{Math.round(weather.wind.speed)} mph</Text>
          </View>
        </View>

        <View style={styles.detailRow}>
          <View style={styles.detailItem}>
            <FontAwesome5 name="thermometer-half" size={16} color={colors.icon} />
            <Text style={styles.detailLabel}>Pressure</Text>
            <Text style={styles.detailValue}>{Math.round(weather.pressure)} mb</Text>
          </View>
          
          <View style={styles.detailItem}>
            <FontAwesome5 name="eye" size={16} color={colors.icon} />
            <Text style={styles.detailLabel}>Visibility</Text>
            <Text style={styles.detailValue}>{Math.round(weather.visibility / 1609)} mi</Text>
          </View>
        </View>

        <View style={styles.sunTimes}>
          <View style={styles.sunTimeItem}>
            <FontAwesome5 name="sun" size={14} color={colors.icon} />
            <Text style={styles.sunTimeLabel}>Sunrise</Text>
            <Text style={styles.sunTimeValue}>{formatTime(weather.sunrise)}</Text>
          </View>
          
          <View style={styles.sunTimeItem}>
            <FontAwesome5 name="moon" size={14} color={colors.icon} />
            <Text style={styles.sunTimeLabel}>Sunset</Text>
            <Text style={styles.sunTimeValue}>{formatTime(weather.sunset)}</Text>
          </View>
        </View>
      </View>
    </AppCard>
  );
};

function getStyles(colors: ThemeColors) {
  return StyleSheet.create({
    mainWeather: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 20,
    },
    temperatureSection: {
      alignItems: 'center',
    },
    temperature: {
      fontSize: 60,
      fontWeight: 'bold',
      lineHeight: 70,
      color: colors.text,
    },
    feelsLike: {
      fontSize: 14,
      color: colors.textSecondary,
      marginTop: -5,
    },
    conditionSection: {
      alignItems: 'center',
      flex: 1,
      marginLeft: 20,
    },
    weatherIcon: {
      marginBottom: 8,
    },
    condition: {
      fontSize: 16,
      color: colors.text,
      textAlign: 'center',
      textTransform: 'capitalize',
    },
    details: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 15,
    },
    detailRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 12,
    },
    detailItem: {
      flex: 1,
      alignItems: 'center',
    },
    detailLabel: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 4,
      marginBottom: 2,
    },
    detailValue: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.text,
    },
    sunTimes: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      marginTop: 8,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    sunTimeItem: {
      alignItems: 'center',
    },
    sunTimeLabel: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 4,
      marginBottom: 2,
    },
    sunTimeValue: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.text,
    },
  });
}