import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import TabLayout from '../../app/(tabs)/_layout';

const mockPress = jest.fn();

jest.mock('expo-router', () => {
  const Tabs = ({ children }: { children: React.ReactNode }) => children;
  Tabs.Screen = function Screen({ name, options }: any) {
    return options.tabBarButton?.({
      role: 'tab',
      'aria-selected': name === 'calendar',
      onPress: () => mockPress(name),
      children: null,
    }) ?? null;
  };
  return { Tabs };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

describe('TabLayout', () => {
  it('labels every tab, marks only the current one selected and keeps presses working', () => {
    const { getByText, getByRole } = render(<TabLayout />);

    for (const label of ['Seeds', 'Calendar', 'Weather', 'AI', 'Suppliers', 'Settings']) {
      expect(getByText(label)).toBeTruthy();
      expect(getByRole('tab', { name: label, selected: label === 'Calendar' })).toBeTruthy();
    }

    fireEvent.press(getByRole('tab', { name: 'Weather' }), {});
    expect(mockPress).toHaveBeenCalledWith('weather');
  });
});
