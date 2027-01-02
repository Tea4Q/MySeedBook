import React from 'react';
import { Platform } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import InventoryScreen from '@/app/(tabs)/index';
import GlobalSubscriptionModal from '@/components/GlobalSubscriptionModal';

const mockPush = jest.fn();
const mockCount = jest.fn();
const mockRefresh = jest.fn();
const mockSession = { user: { id: 'user-1' } };
const mockSubscription = {
  isPremium: false,
  isLoading: false,
  subscriptionVerificationError: false,
  refresh: mockRefresh,
  tier: 'free',
  offerings: null,
};

jest.mock('expo-router', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: mockPush }),
    useNavigation: () => ({ setOptions: jest.fn() }),
    useFocusEffect: (callback: () => void) => React.useEffect(callback, [callback]),
  };
});
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/auth', () => ({
  useAuth: () => ({ session: mockSession, isGuest: false }),
}));
jest.mock('@/lib/globalSubscriptionManager', () => ({
  useGlobalSubscription: () => mockSubscription,
}));
jest.mock('@/lib/globalRevenueCat', () => ({
  globalRevenueCat: { getOfferings: async () => null },
}));
jest.mock('@/hooks/useGuestLimits', () => ({
  useGuestLimits: () => ({ checkAndPromptForLimit: async () => true }),
}));
jest.mock('@/utils/responsive', () => ({
  useResponsive: () => ({ screenWidth: 375 }),
}));
jest.mock('@/components/SeedCard', () => ({ SeedCard: () => null }));
jest.mock('@/components/GuestStatusBanner', () => () => null);
jest.mock('@/components/PremiumModal', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return function MockPremiumModal({ visible, feature }: { visible: boolean; feature: string }) {
    return visible ? React.createElement(Text, null, feature) : null;
  };
});
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: (_columns: string, options?: { head?: boolean }) => options?.head
        ? { eq: () => ({ is: () => mockCount() }) }
        : { eq: () => ({ is: () => ({ order: async () => ({ data: [], error: null }) }) }) },
    }),
  },
}));

let platform: ReturnType<typeof jest.replaceProperty>;

beforeEach(() => {
  jest.clearAllMocks();
  platform = jest.replaceProperty(Platform, 'OS', 'web');
  mockSubscription.isPremium = false;
  mockSubscription.isLoading = false;
  mockSubscription.subscriptionVerificationError = false;
  mockCount.mockResolvedValue({ count: 10, error: null });
  mockRefresh.mockResolvedValue(undefined);
});

afterEach(() => platform.restore());

it('shows a verification error instead of a paywall when access cannot be checked', async () => {
  mockSubscription.subscriptionVerificationError = true;
  const { findByRole, findByText, queryByText } = render(<InventoryScreen />);
  fireEvent.press(await findByRole('button', { name: 'Add seed' }));
  expect(await findByText('Unable to verify subscription access. Check your connection and retry.')).toBeTruthy();
  expect(queryByText('Seed inventory limit')).toBeNull();
  expect(mockPush).not.toHaveBeenCalled();
});

it('still allows adding within the free limit when verification fails', async () => {
  mockSubscription.subscriptionVerificationError = true;
  mockCount.mockResolvedValue({ count: 3, error: null });
  const { findByRole } = render(<InventoryScreen />);
  fireEvent.press(await findByRole('button', { name: 'Add seed' }));
  await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/add-seed'));
});

it('shows the seed limit prompt for a verified free account at the limit', async () => {
  const { findByRole, findByText } = render(<InventoryScreen />);
  fireEvent.press(await findByRole('button', { name: 'Add seed' }));
  expect(await findByText('Seed inventory limit')).toBeTruthy();
  expect(mockPush).not.toHaveBeenCalled();
});

it('allows a verified premium account to add a seed', async () => {
  mockSubscription.isPremium = true;
  const { findByRole } = render(<InventoryScreen />);
  fireEvent.press(await findByRole('button', { name: 'Add seed' }));
  await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/add-seed'));
  expect(mockCount).not.toHaveBeenCalled();
});

it('does not silently allow adding when the seed count fails', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  mockCount.mockResolvedValue({ count: null, error: new Error('Offline') });
  const { findByRole, findByText } = render(<InventoryScreen />);
  fireEvent.press(await findByRole('button', { name: 'Add seed' }));
  expect(await findByText('Unable to check your seed limit. Check your connection and try again.')).toBeTruthy();
  expect(mockPush).not.toHaveBeenCalled();
  log.mockRestore();
});

it('explains the seed limit rather than AI access in the web subscription prompt', async () => {
  const { getByText, queryByText } = render(
    <GlobalSubscriptionModal visible feature="Seed inventory limit" onClose={jest.fn()} />
  );
  await act(async () => {});
  expect(getByText('Seed inventory limit')).toBeTruthy();
  expect(getByText('The free plan includes 10 seeds. Essential and Voice & AI include unlimited seeds.')).toBeTruthy();
  expect(queryByText('AI & Voice Access')).toBeNull();
});
