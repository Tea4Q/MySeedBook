import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { GardeningConditions } from '../../types/weather';
import { useTheme, ThemeColors } from '@/lib/theme';
import { minTouchTarget, radius, spacing } from '@/lib/tokens';
import { AppCard } from '@/components/ui/AppCard';

interface GardeningConditionsCardProps {
  conditions: GardeningConditions;
  /** 'summary' shows suitability and warnings; 'tips' shows recommendations and best times */
  section: 'summary' | 'tips';
  onRecommendationPress?: (recommendation: string) => void;
}

export const GardeningConditionsCard: React.FC<GardeningConditionsCardProps> = ({ 
  conditions, 
  section,
  onRecommendationPress 
}) => {
  const { colors } = useTheme();
  const styles = getStyles(colors);

  const getSuitabilityColor = (suitability: string): string => {
    switch (suitability) {
      case 'excellent':
      case 'good': return colors.success;
      case 'fair': return colors.warning;
      case 'poor':
      case 'unsuitable': return colors.error;
      default: return colors.textSecondary;
    }
  };

  const getSuitabilityIcon = (suitability: string): keyof typeof FontAwesome5.glyphMap => {
    switch (suitability) {
      case 'excellent': return 'smile';
      case 'good': return 'smile';
      case 'fair': return 'meh';
      case 'poor': return 'frown';
      case 'unsuitable': return 'sad-tear';
      default: return 'question';
    }
  };

  const getConditionColor = (condition: string): string => {
    switch (condition) {
      case 'ideal':
      case 'good':
      case 'workable': return colors.success;
      case 'needed':
      case 'challenging':
      case 'protect':
      case 'soggy':
      case 'dry': return colors.warning;
      case 'avoid':
      case 'delay':
      case 'frozen': return colors.error;
      default: return colors.textSecondary;
    }
  };

  const getConditionIcon = (condition: string, type: string): keyof typeof FontAwesome5.glyphMap => {
    if (type === 'planting') {
      switch (condition) {
        case 'ideal': return 'seedling';
        case 'good': return 'seedling';
        case 'challenging': return 'exclamation-triangle';
        case 'avoid': return 'times';
        default: return 'seedling';
      }
    }
    
    if (type === 'watering') {
      switch (condition) {
        case 'needed': return 'tint';
        case 'optional': return 'tint';
        case 'avoid': return 'ban';
        default: return 'tint';
      }
    }
    
    if (type === 'harvesting') {
      switch (condition) {
        case 'ideal': return 'apple-alt';
        case 'good': return 'apple-alt';
        case 'protect': return 'shield-alt';
        case 'delay': return 'clock';
        default: return 'apple-alt';
      }
    }
    
    if (type === 'soil') {
      switch (condition) {
        case 'workable': return 'mountain';
        case 'soggy': return 'water';
        case 'frozen': return 'snowflake';
        case 'dry': return 'sun';
        default: return 'mountain';
      }
    }
    
    return 'info';
  };

  const formatConditionText = (condition: string): string => {
    return condition.charAt(0).toUpperCase() + condition.slice(1);
  };

  const hasRecommendations = conditions.recommendations.length > 0;
  const hasBestTimes = Object.keys(conditions.bestTimes).length > 0;

  if (section === 'tips') {
    if (!hasRecommendations && !hasBestTimes) return null;

    return (
      <AppCard>
        {hasRecommendations && (
          <View style={styles.recommendationsSection}>
            <View style={styles.sectionHeader}>
              <FontAwesome5 name="lightbulb" size={16} color={colors.warning} />
              <Text style={styles.sectionTitle} accessibilityRole="header">Recommendations</Text>
            </View>
            {conditions.recommendations.map((recommendation, index) => (
              <TouchableOpacity 
                key={index} 
                style={styles.recommendationItem}
                onPress={() => onRecommendationPress?.(recommendation)}
                accessibilityRole="button"
                accessibilityLabel={`Garden tip: ${recommendation}`}
              >
                <Text style={styles.bodyText}>
                  • {recommendation}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {hasBestTimes && (
          <View style={styles.bestTimesSection}>
            <View style={styles.sectionHeader}>
              <FontAwesome5 name="clock" size={16} color={colors.icon} />
              <Text style={styles.sectionTitle} accessibilityRole="header">Best Times</Text>
            </View>
            {Object.entries(conditions.bestTimes).map(([activity, time]) => (
              <View key={activity} style={styles.bestTimeItem}>
                <Text style={styles.bestTimeActivity}>
                  {formatConditionText(activity)}:
                </Text>
                <Text style={styles.bodyText}>{time}</Text>
              </View>
            ))}
          </View>
        )}
      </AppCard>
    );
  }

  return (
    <AppCard>
      <View style={styles.header}>
        <View style={styles.suitabilityContainer}>
          <FontAwesome5 
            name={getSuitabilityIcon(conditions.suitability)} 
            size={24} 
            color={getSuitabilityColor(conditions.suitability)}
            style={styles.suitabilityIcon}
          />
          <View>
            <Text style={styles.suitabilityLabel}>Garden Conditions</Text>
            <Text style={styles.suitabilityValue}>
              {formatConditionText(conditions.suitability)}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.conditionsGrid}>
        <View style={styles.conditionItem}>
          <FontAwesome5 
            name={getConditionIcon(conditions.conditions.planting, 'planting')} 
            size={18} 
            color={getConditionColor(conditions.conditions.planting)}
          />
          <Text style={styles.conditionLabel}>Planting</Text>
          <Text style={styles.conditionValue}>
            {formatConditionText(conditions.conditions.planting)}
          </Text>
        </View>

        <View style={styles.conditionItem}>
          <FontAwesome5 
            name={getConditionIcon(conditions.conditions.watering, 'watering')} 
            size={18} 
            color={getConditionColor(conditions.conditions.watering)}
          />
          <Text style={styles.conditionLabel}>Watering</Text>
          <Text style={styles.conditionValue}>
            {formatConditionText(conditions.conditions.watering)}
          </Text>
        </View>

        <View style={styles.conditionItem}>
          <FontAwesome5 
            name={getConditionIcon(conditions.conditions.harvesting, 'harvesting')} 
            size={18} 
            color={getConditionColor(conditions.conditions.harvesting)}
          />
          <Text style={styles.conditionLabel}>Harvesting</Text>
          <Text style={styles.conditionValue}>
            {formatConditionText(conditions.conditions.harvesting)}
          </Text>
        </View>

        <View style={styles.conditionItem}>
          <FontAwesome5 
            name={getConditionIcon(conditions.conditions.soil, 'soil')} 
            size={18} 
            color={getConditionColor(conditions.conditions.soil)}
          />
          <Text style={styles.conditionLabel}>Soil</Text>
          <Text style={styles.conditionValue}>
            {formatConditionText(conditions.conditions.soil)}
          </Text>
        </View>
      </View>

      {conditions.warnings.length > 0 && (
        <View style={styles.warningsSection}>
          <View style={styles.sectionHeader}>
            <FontAwesome5 name="exclamation-triangle" size={16} color={colors.error} />
            <Text style={styles.sectionTitle} accessibilityRole="header">Warnings</Text>
          </View>
          {conditions.warnings.map((warning, index) => (
            <Text key={index} style={styles.bodyText}>
              • {warning}
            </Text>
          ))}
        </View>
      )}
    </AppCard>
  );
};

function getStyles(colors: ThemeColors) {
  return StyleSheet.create({
    header: {
      marginBottom: 20,
    },
    suitabilityContainer: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    suitabilityIcon: {
      marginRight: 12,
    },
    suitabilityLabel: {
      fontSize: 16,
      color: colors.text,
      marginBottom: 2,
    },
    suitabilityValue: {
      fontSize: 20,
      fontWeight: 'bold',
      color: colors.text,
      textTransform: 'capitalize',
    },
    conditionsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      marginBottom: 20,
    },
    conditionItem: {
      width: '48%',
      alignItems: 'center',
      padding: 12,
      backgroundColor: colors.surface,
      borderRadius: 8,
      marginBottom: 8,
    },
    conditionLabel: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 8,
      marginBottom: 4,
    },
    conditionValue: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.text,
      textTransform: 'capitalize',
    },
    warningsSection: {
      padding: 12,
      backgroundColor: colors.error + '15',
      borderRadius: radius.md,
      borderLeftWidth: 3,
      borderLeftColor: colors.error,
    },
    recommendationsSection: {
      padding: 12,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderLeftWidth: 3,
      borderLeftColor: colors.warning,
    },
    bestTimesSection: {
      marginTop: spacing.sm,
      padding: 12,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderLeftWidth: 3,
      borderLeftColor: colors.primary,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 8,
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.text,
      marginLeft: 8,
    },
    bodyText: {
      fontSize: 14,
      color: colors.text,
      lineHeight: 20,
    },
    recommendationItem: {
      minHeight: minTouchTarget,
      justifyContent: 'center',
    },
    bestTimeItem: {
      marginBottom: 8,
    },
    bestTimeActivity: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.text,
      textTransform: 'capitalize',
    },
  });
}