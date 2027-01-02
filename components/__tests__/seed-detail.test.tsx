import React from 'react';
import { Alert, Platform } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import SeedDetailScreen from '@/app/seed/[id]';

const mockRouter = { back: jest.fn(), push: jest.fn() };
const mockGetAllSeeds = jest.fn();
const mockGetAllSuppliers = jest.fn();
const mockDeleteDemoSeed = jest.fn();
const mockRefreshGuestUsage = jest.fn();
const mockSelectSeed = jest.fn();
const mockSelectSupplier = jest.fn();
const mockSelectHistory = jest.fn();
const mockUpdateSeed = jest.fn();
const mockAuth: { isGuest: boolean; session: { user: { id: string } } | null } = {
  isGuest: true,
  session: null,
};
const mockParams = { id: 'demo-seed-1' };

jest.mock('expo-router', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  return {
    get router() { return mockRouter; },
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (callback: () => void) => React.useEffect(callback, [callback]),
  };
});
jest.mock('@/lib/auth', () => ({
  useAuth: () => ({ ...mockAuth, refreshGuestUsage: mockRefreshGuestUsage }),
}));
jest.mock('@/utils/guestDataManager', () => ({
  guestDataManager: {
    getAllSeeds: () => mockGetAllSeeds(),
    getAllSuppliers: () => mockGetAllSuppliers(),
    deleteDemoSeed: (id: string) => mockDeleteDemoSeed(id),
  },
}));
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      if (table === 'seeds') {
        return {
          select: () => ({ eq: () => ({ eq: () => ({ is: () => ({ maybeSingle: mockSelectSeed }) }) }) }),
          update: mockUpdateSeed,
        };
      }
      if (table === 'suppliers') {
        return { select: () => ({ eq: () => ({ is: () => ({ maybeSingle: mockSelectSupplier }) }) }) };
      }
      return { select: () => ({ eq: () => ({ eq: () => ({ order: mockSelectHistory }) }) }) };
    },
  },
}));

const seed = {
  id: 'demo-seed-1',
  user_id: 'guest',
  seed_name: 'Brandywine',
  type: 'vegetable',
  quantity: 2,
  seed_images: [],
  supplier_id: 'supplier-1',
  source: 'Seed swap',
  description: 'A detailed description that remains visible in full.',
  planting_season: 'Spring',
  harvest_season: 'Autumn',
  date_purchased: '2025-01-01',
};

beforeEach(() => {
  jest.clearAllMocks();
  mockAuth.isGuest = true;
  mockAuth.session = null;
  mockParams.id = seed.id;
  mockGetAllSeeds.mockResolvedValue([{ ...seed }]);
  mockGetAllSuppliers.mockResolvedValue([{ id: 'supplier-1', supplier_name: 'Garden Shop' }]);
  mockDeleteDemoSeed.mockResolvedValue(true);
  mockRefreshGuestUsage.mockResolvedValue(undefined);
  mockSelectSeed.mockResolvedValue({ data: { ...seed }, error: null });
  mockSelectSupplier.mockResolvedValue({ data: { id: 'supplier-1', supplier_name: 'Garden Shop' }, error: null });
  mockSelectHistory.mockResolvedValue({ data: [], error: null });
  mockUpdateSeed.mockReturnValue({
    eq: () => ({ eq: () => ({ is: () => ({ select: () => ({ maybeSingle: async () => ({ data: { id: seed.id }, error: null }) }) }) }) }),
  });
});

it('shows full seed details and opens the existing editor', async () => {
  const { findByRole, getByRole, getByText } = render(<SeedDetailScreen />);
  await findByRole('button', { name: 'Edit Brandywine' });
  expect(getByText(/A detailed description that remains visible in full/)).toBeTruthy();
  expect(getByText('Source: Seed swap')).toBeTruthy();
  expect(getByText('Supplier: Garden Shop')).toBeTruthy();
  expect(getByText('Quantity: 2 packages')).toBeTruthy();
  expect(getByText('Plant: Spring')).toBeTruthy();
  expect(getByText('Harvest: Autumn')).toBeTruthy();
  fireEvent.press(getByRole('button', { name: 'Edit Brandywine' }));
  expect(mockRouter.push).toHaveBeenCalledWith({
    pathname: '/add-seed',
    params: { id: seed.id, returnTo: '/(tabs)/' },
  });
});

it('prevents editing and deleting sample seeds', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockParams.id = 'sample-seed-1';
  mockGetAllSeeds.mockResolvedValue([{ ...seed, id: mockParams.id }]);
  const { findByRole } = render(<SeedDetailScreen />);
  fireEvent.press(await findByRole('button', { name: 'Edit Brandywine' }));
  fireEvent.press(await findByRole('button', { name: 'Delete Brandywine' }));
  expect(alert).toHaveBeenCalledTimes(2);
  expect(mockRouter.push).not.toHaveBeenCalled();
  expect(mockDeleteDemoSeed).not.toHaveBeenCalled();
  alert.mockRestore();
});

it('explains sample seed restrictions on web', async () => {
  const platform = jest.replaceProperty(Platform, 'OS', 'web');
  const originalAlert = window.alert;
  const alert = jest.fn();
  window.alert = alert;
  mockParams.id = 'sample-seed-1';
  mockGetAllSeeds.mockResolvedValue([{ ...seed, id: mockParams.id }]);
  try {
    const { findByRole } = render(<SeedDetailScreen />);
    fireEvent.press(await findByRole('button', { name: 'Edit Brandywine' }));
    fireEvent.press(await findByRole('button', { name: 'Delete Brandywine' }));
    expect(alert).toHaveBeenCalledWith(expect.stringContaining('Sample seeds cannot be edited.'));
    expect(alert).toHaveBeenCalledWith(expect.stringContaining('Sample seeds cannot be deleted.'));
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(mockDeleteDemoSeed).not.toHaveBeenCalled();
  } finally {
    window.alert = originalAlert;
    platform.restore();
  }
});

it('deletes a guest seed only after confirmation and refreshes usage', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const { findByRole } = render(<SeedDetailScreen />);
  fireEvent.press(await findByRole('button', { name: 'Delete Brandywine' }));
  expect(mockDeleteDemoSeed).not.toHaveBeenCalled();
  const buttons = alert.mock.calls[0][2];
  const deleteButton = buttons?.find((button) => button.text === 'Delete');
  expect(deleteButton?.onPress).toBeDefined();
  await act(async () => { deleteButton?.onPress?.(); });
  await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  expect(mockDeleteDemoSeed).toHaveBeenCalledWith(seed.id);
  expect(mockRefreshGuestUsage).toHaveBeenCalled();
  alert.mockRestore();
});

it('reports a failed guest deletion without leaving the detail screen', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  mockDeleteDemoSeed.mockResolvedValue(false);
  const { findByRole } = render(<SeedDetailScreen />);
  fireEvent.press(await findByRole('button', { name: 'Delete Brandywine' }));
  await act(async () => {
    alert.mock.calls[0][2]?.find((button) => button.text === 'Delete')?.onPress?.();
  });
  await waitFor(() => expect(alert).toHaveBeenCalledWith('Error', 'Seed could not be found.'));
  expect(mockRouter.back).not.toHaveBeenCalled();
  expect(mockRefreshGuestUsage).not.toHaveBeenCalled();
  alert.mockRestore();
  log.mockRestore();
});

it('loads the supplier and soft-deletes an authenticated seed', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockAuth.isGuest = false;
  mockAuth.session = { user: { id: 'user-1' } };
  const { findByText, getByRole } = render(<SeedDetailScreen />);
  expect(await findByText('Supplier: Garden Shop')).toBeTruthy();
  fireEvent.press(getByRole('button', { name: 'Delete Brandywine' }));
  await act(async () => {
    alert.mock.calls[0][2]?.find((button) => button.text === 'Delete')?.onPress?.();
  });
  await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  expect(mockUpdateSeed).toHaveBeenCalledWith({ deleted_at: expect.any(String) });
  alert.mockRestore();
});
