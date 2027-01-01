import { act, renderHook } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { getResponsiveConfig, useResponsive } from '../responsive';

describe('useResponsive', () => {
  const originalWindow = Dimensions.get('window');

  afterEach(() => {
    act(() => {
      Dimensions.set({ window: originalWindow });
    });
  });

  it('updates immediately when the window is resized or rotated', () => {
    act(() => {
      Dimensions.set({ window: { ...originalWindow, width: 390, height: 844 } });
    });
    const { result } = renderHook(() => useResponsive());

    expect(result.current.screenWidth).toBe(390);
    expect(result.current.isLandscape).toBe(false);
    expect(result.current).toEqual(getResponsiveConfig());

    act(() => {
      Dimensions.set({ window: { ...originalWindow, width: 844, height: 390 } });
    });

    expect(result.current.screenWidth).toBe(844);
    expect(result.current.screenHeight).toBe(390);
    expect(result.current.isLandscape).toBe(true);
    expect(result.current).toEqual(getResponsiveConfig());
  });
});
