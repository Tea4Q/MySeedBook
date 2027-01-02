import React from 'react';
import { Platform } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import ManageSuppliersScreen from '@/app/(tabs)/manage-suppliers';
import GlobalSubscriptionModal from '@/components/GlobalSubscriptionModal';

const mockRouter = { push: jest.fn() };
const mockCount = jest.fn();
const mockUpdate = jest.fn();
const mockSeedCheck = jest.fn();
const mockRefresh = jest.fn();
const mockSubscription = {
  isPremium: false,
  isLoading: false,
  subscriptionVerificationError: false,
  refresh: mockRefresh,
  tier: 'free',
  offerings: null,
};
const mockSuppliers = [
  { id: 'one', supplier_name: 'Garden Shop', webaddress: 'garden.example', email: 'shop@example.test', is_active: true },
  { id: 'two', supplier_name: 'Seed House', webaddress: 'seeds.example', is_active: false },
];

jest.mock('expo-router', () => ({
  get router() { return mockRouter; },
  useRouter: () => mockRouter,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/auth', () => ({ useAuth: () => ({ isGuest: false, session: { user: { id: 'user-1' } } }) }));
jest.mock('@/lib/globalSubscriptionManager', () => ({ useGlobalSubscription: () => mockSubscription }));
jest.mock('@/lib/globalRevenueCat', () => ({ globalRevenueCat: { getOfferings: async () => null } }));
jest.mock('@/hooks/useGuestLimits', () => ({ useGuestLimits: () => ({ checkAndPromptForLimit: async () => true }) }));
jest.mock('@/utils/guestDataManager', () => ({ guestDataManager: { getAllSuppliers: async () => [] } }));
jest.mock('@/components/DemoBanner', () => ({ DemoBanner: () => null }));
jest.mock('@/components/AddSupplierForm', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return function MockAddSupplierForm() { return React.createElement(Text, null, 'Supplier form'); };
});
jest.mock('@/components/PremiumModal', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return function MockPremiumModal({ visible, feature }: { visible: boolean; feature: string }) {
    return visible ? React.createElement(Text, null, feature) : null;
  };
});
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      if (table === 'seeds') {
        return { select: () => ({ eq: () => ({ is: () => mockSeedCheck() }) }) };
      }
      return {
        select: (_columns: string, options?: { head?: boolean }) => options?.head
          ? { is: () => mockCount() }
          : { is: () => ({ order: async () => ({ data: mockSuppliers, error: null }) }) },
        update: (values: object) => ({ eq: (_column: string, id: string) => mockUpdate(values, id) }),
      };
    },
  },
}));

let platform: ReturnType<typeof jest.replaceProperty>;
let log: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  platform = jest.replaceProperty(Platform, 'OS', 'web');
  log = jest.spyOn(console, 'log').mockImplementation(() => {});
  mockSubscription.isPremium = false;
  mockSubscription.isLoading = false;
  mockSubscription.subscriptionVerificationError = false;
  mockCount.mockResolvedValue({ count: 3, error: null });
  mockUpdate.mockResolvedValue({ error: null });
  mockSeedCheck.mockResolvedValue({ data: [], error: null });
  mockRefresh.mockResolvedValue(undefined);
});

afterEach(() => {
  platform.restore();
  log.mockRestore();
});

it('filters suppliers by name or website and shows an empty search state', async () => {
  const { findByRole, findByText, getByLabelText, queryByRole } = render(<ManageSuppliersScreen />);
  await findByRole('button', { name: 'Edit Garden Shop' });
  fireEvent.changeText(getByLabelText('Search suppliers'), 'seeds.example');
  expect(queryByRole('button', { name: 'Edit Garden Shop' })).toBeNull();
  expect(await findByRole('button', { name: 'Edit Seed House' })).toBeTruthy();
  fireEvent.changeText(getByLabelText('Search suppliers'), 'no match');
  expect(await findByText('No suppliers match your search.')).toBeTruthy();
});

it('preserves edit, status and delete actions', async () => {
  const { findByRole, findByText, getByRole, getByText } = render(<ManageSuppliersScreen />);
  fireEvent.press(await findByRole('button', { name: 'Edit Garden Shop' }));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/edit-supplier/[id]', params: { id: 'one' } });

  fireEvent.press(getByRole('button', { name: 'Deactivate Garden Shop' }));
  await waitFor(() => expect(mockUpdate).toHaveBeenCalledWith({ is_active: false }, 'one'));
  expect(await findByRole('button', { name: 'Activate Garden Shop' })).toBeTruthy();

  fireEvent.press(getByRole('button', { name: 'Delete Garden Shop' }));
  expect(await findByText('Delete Supplier')).toBeTruthy();
  fireEvent.press(getByText('Cancel'));
  expect(getByText('Garden Shop')).toBeTruthy();
  fireEvent.press(getByRole('button', { name: 'Delete Garden Shop' }));
  fireEvent.press(getByRole('button', { name: 'Confirm delete supplier' }));
  await waitFor(() => expect(mockSeedCheck).toHaveBeenCalled());
  await waitFor(() => expect(mockUpdate).toHaveBeenCalledWith(
    expect.objectContaining({ deleted_at: expect.any(String) }), 'one'
  ));
});

it('opens the form for a verified premium user', async () => {
  mockSubscription.isPremium = true;
  const { findByRole, findByText } = render(<ManageSuppliersScreen />);
  fireEvent.press(await findByRole('button', { name: 'Add supplier' }));
  expect(await findByText('Supplier form')).toBeTruthy();
  expect(mockCount).not.toHaveBeenCalled();
});

it('opens the form below the free limit even if access verification failed', async () => {
  mockSubscription.subscriptionVerificationError = true;
  mockCount.mockResolvedValue({ count: 2, error: null });
  const { findByRole, findByText } = render(<ManageSuppliersScreen />);
  fireEvent.press(await findByRole('button', { name: 'Add supplier' }));
  expect(await findByText('Supplier form')).toBeTruthy();
});

it('uses the latest verified access when the supplier count returns', async () => {
  let resolveCount: (value: { count: number; error: null }) => void = () => {};
  mockSubscription.isLoading = true;
  mockCount.mockImplementation(() => new Promise(resolve => { resolveCount = resolve; }));
  const { findByRole, findByText, rerender } = render(<ManageSuppliersScreen />);
  fireEvent.press(await findByRole('button', { name: 'Add supplier' }));
  await waitFor(() => expect(mockCount).toHaveBeenCalledTimes(1));
  mockSubscription.isPremium = true;
  mockSubscription.isLoading = false;
  rerender(<ManageSuppliersScreen />);
  await act(async () => { resolveCount({ count: 3, error: null }); });
  expect(await findByText('Supplier form')).toBeTruthy();
});

it('shows a retryable verification error at the limit instead of a paywall', async () => {
  mockSubscription.subscriptionVerificationError = true;
  const { findByRole, findByText, queryByText } = render(<ManageSuppliersScreen />);
  fireEvent.press(await findByRole('button', { name: 'Add supplier' }));
  expect(await findByText('Unable to verify subscription access. Retry or sign in again.')).toBeTruthy();
  expect(queryByText('Supplier limit')).toBeNull();
  fireEvent.press(await findByRole('button', { name: 'Retry access' }));
  await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
});

it('shows the supplier limit for a verified free user at the limit', async () => {
  const { findByRole, findByText, queryByText } = render(<ManageSuppliersScreen />);
  fireEvent.press(await findByRole('button', { name: 'Add supplier' }));
  expect(await findByText('Supplier limit')).toBeTruthy();
  expect(queryByText('Supplier form')).toBeNull();
});

it('reports a failed count without opening the form', async () => {
  const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
  mockCount.mockResolvedValue({ count: null, error: new Error('Offline') });
  const { findByRole, findByText, queryByText } = render(<ManageSuppliersScreen />);
  fireEvent.press(await findByRole('button', { name: 'Add supplier' }));
  expect(await findByText('Unable to check your supplier limit. Check your connection and try again.')).toBeTruthy();
  expect(queryByText('Supplier form')).toBeNull();
  errorLog.mockRestore();
});

it('explains the supplier limit rather than AI access in the web subscription prompt', async () => {
  const { getByText, queryByText } = render(
    <GlobalSubscriptionModal visible feature="Supplier limit" onClose={jest.fn()} />
  );
  await act(async () => {});
  expect(getByText('Supplier limit')).toBeTruthy();
  expect(getByText('The free plan includes 3 suppliers. Essential and Voice & AI include unlimited suppliers.')).toBeTruthy();
  expect(queryByText('AI & Voice Access')).toBeNull();
});
