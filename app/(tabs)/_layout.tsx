import { Tabs } from 'expo-router';
import {
  Sprout as Seed,
  Tractor,
  Calendar,
  Settings,
  Users,
  CloudRain,
  Brain,
} from 'lucide-react-native';
import { useTheme } from '@/lib/theme';
import React from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarButtonProps } from '@react-navigation/bottom-tabs';


// import { Slot } from 'expo-router';
// // This is the root layout for the app, which will render the tabs.
// // It uses the `expo-router` library to define the layout and navigation structure.
// const RootLayout = () => {
//   return (
//     <Slot />
//   );
// }
// export { RootLayout as default };

type TabIcon = React.ComponentType<{ size?: number; color?: string }>;

function TabButton({
  label,
  icon: Icon,
  href,
  role,
  testID,
  onPress,
  onLongPress,
  'aria-selected': ariaSelected,
  'aria-label': ariaLabel,
}: BottomTabBarButtonProps & { label: string; icon: TabIcon }) {
  const { colors } = useTheme();
  const selected = Boolean(ariaSelected);
  const tintColor = selected ? colors.tabBarActive : colors.tabBarInactive;

  const handlePress = (event: GestureResponderEvent) => {
    if (Platform.OS === 'web' && href) {
      const click = event as unknown as Partial<MouseEvent>;
      // Let the browser open the link in a new tab or window.
      if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey || (click.button ?? 0) !== 0) return;
      click.preventDefault?.();
    }
    onPress?.(event);
  };

  return (
    <Pressable
      {...(Platform.OS === 'web' && href ? { href } : null)}
      role={role ?? 'tab'}
      aria-selected={selected}
      aria-label={ariaLabel ?? label}
      testID={testID}
      onPress={handlePress}
      onLongPress={onLongPress}
      style={styles.buttonPressable}
    >
      <View
        style={[
          styles.tabContent,
          selected && {
            backgroundColor: `${colors.tabBarActive}22`,
            borderColor: `${colors.tabBarActive}66`,
          },
        ]}
      >
        <Icon size={22} color={tintColor} />
        <Text
          style={[styles.labelText, { color: tintColor }]}
          numberOfLines={1}
          maxFontSizeMultiplier={1.2}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const tabButton = (label: string, icon: TabIcon) =>
  function renderTabButton(props: BottomTabBarButtonProps) {
    return <TabButton {...props} label={label} icon={icon} />;
  };

export default function TabLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;

  const tabBarBaseHeight = isLandscape ? 56 : 64;
  const tabBarPaddingTop = isLandscape ? 4 : 8;
  const tabBarPaddingBottom = Math.max(insets.bottom, 8);
  const tabBarHeight = tabBarBaseHeight + tabBarPaddingTop + tabBarPaddingBottom;

  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        headerStyle: {
          backgroundColor: colors.header,
        },
        headerTintColor: colors.headerText,
        headerTitleStyle: {
          fontWeight: 'bold',
          fontSize: 18,
        },
        tabBarStyle: {
          backgroundColor: colors.tabBarBackground,
          borderTopWidth: 0,
          borderTopColor: colors.tabBarActive,
          height: tabBarHeight,
          paddingTop: tabBarPaddingTop,
          paddingBottom: tabBarPaddingBottom,
        },
        tabBarShowLabel: false,
        tabBarItemStyle: {
          justifyContent: 'center',
          alignItems: 'center',
          paddingVertical: 0,
        },
        tabBarActiveTintColor: colors.tabBarActive,
        tabBarInactiveTintColor: colors.tabBarInactive,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'My Seed Inventory',
          tabBarButton: tabButton('Seeds', Seed),
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: 'Planting Calendar',
          tabBarButton: tabButton('Calendar', Calendar),
        }}
      />
      <Tabs.Screen
        name="weather"
        options={{
          title: 'Weather & Garden',
          tabBarButton: tabButton('Weather', CloudRain),
        }}
      />
      <Tabs.Screen
        name="ai"
        options={{
          title: 'AI Assistant',
          tabBarButton: tabButton('AI', Brain),
        }}
      />
      <Tabs.Screen
        name="manage-suppliers"
        options={{
          title: 'Manage Suppliers',
          tabBarButton: tabButton('Suppliers', Users),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'App Settings',
          tabBarButton: tabButton('Settings', Settings),
        }}
      />
      <Tabs.Screen
        name="select-supplier"
        options={{
          href: null, // Hide from tabs - only accessible via direct navigation
          title: 'Select Supplier',
          tabBarIcon: ({ color }) => <Tractor size={24} color={color} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  buttonPressable: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 0,
  },
  tabContent: {
    alignSelf: 'stretch',
    minHeight: 44,
    marginHorizontal: 2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelText: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
});
