import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AddOrEditSeedScreen from '@/app/add-seed';

const mockParams: { id?: string } = {};
const mockGetSeedById = jest.fn();
const mockAddDemoSeed = jest.fn();
const mockUpdateDemoSeed = jest.fn();
const mockRefreshGuestUsage = jest.fn();
const mockRouter = { back: jest.fn(), replace: jest.fn(), push: jest.fn() };
const mockNavigation = { addListener: jest.fn(() => () => {}), dispatch: jest.fn() };

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useNavigation: () => mockNavigation,
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => {},
}));
jest.mock('react-native-get-random-values', () => ({}));
jest.mock('uuid', () => ({ v4: () => 'image-id' }));
jest.mock('@react-native-community/datetimepicker', () => () => null);
jest.mock('@/components/ImageHandler', () => () => null);
jest.mock('@/components/SupplierInput', () => ({ SupplierInput: () => null }));
jest.mock('@/components/VoiceNotes', () => ({ VoiceNotes: () => null }));
jest.mock('@/components/GuestStatusBanner', () => () => null);
jest.mock('@/components/PremiumModal', () => () => null);
jest.mock('@/hooks/usePremiumFeature', () => ({
  usePremiumFeature: () => ({ checkFeature: () => false }),
}));
jest.mock('@/hooks/useGuestLimits', () => ({
  useGuestLimits: () => ({ checkAndPromptForLimit: async () => true }),
}));
jest.mock('@/lib/auth', () => ({
  useAuth: () => ({ user: null, isGuest: true, refreshGuestUsage: mockRefreshGuestUsage }),
}));
jest.mock('@/lib/globalSubscriptionManager', () => ({
  useGlobalSubscription: () => ({ isPremium: false }),
}));
jest.mock('@/lib/supabase', () => ({
  supabase: { auth: { getUser: async () => ({ data: { user: null } }) } },
}));
jest.mock('@/utils/guestDataManager', () => ({
  guestDataManager: {
    getSeedById: (...args: unknown[]) => mockGetSeedById(...args),
    addDemoSeed: (...args: unknown[]) => mockAddDemoSeed(...args),
    updateDemoSeed: (...args: unknown[]) => mockUpdateDemoSeed(...args),
  },
}));

beforeEach(async () => {
  delete mockParams.id;
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockAddDemoSeed.mockResolvedValue({ id: 'new-seed' });
  mockUpdateDemoSeed.mockResolvedValue(undefined);
  mockRefreshGuestUsage.mockResolvedValue(undefined);
});

describe('Add/Edit Seed optional details', () => {
  it('saves entered optional details after collapsing them in the add wizard', async () => {
    const { getByPlaceholderText, getByText, getByRole } = render(<AddOrEditSeedScreen />);

    fireEvent.changeText(getByPlaceholderText('e.g., Brandywine Tomato'), 'Brandywine');
    fireEvent.press(getByText('Vegetable'));
    fireEvent.changeText(getByPlaceholderText('1'), '1');
    fireEvent.press(getByText('Next'));
    fireEvent.changeText(getByPlaceholderText('e.g. Gift from grandma, saved from last year'), 'Seed swap');
    fireEvent.press(getByText('Next'));

    const toggle = () => getByRole('button', { name: 'Growing details and notes (optional)' });
    expect(toggle().props.accessibilityState.expanded).toBe(false);
    fireEvent.press(toggle());
    fireEvent.changeText(getByPlaceholderText('Any additional notes...'), 'Keep moist');
    fireEvent.press(toggle());
    fireEvent.press(getByText('Save Seed'));

    await waitFor(() => {
      expect(mockAddDemoSeed).toHaveBeenCalledWith(
        expect.objectContaining({ seed_name: 'Brandywine', source: 'Seed swap', notes: 'Keep moist' })
      );
    });
  });

  it('shows existing optional details when editing and preserves them after collapse', async () => {
    mockParams.id = 'seed-1';
    mockGetSeedById.mockResolvedValue({
      id: 'seed-1',
      user_id: 'guest',
      seed_name: 'Brandywine',
      type: 'vegetable',
      quantity: 1,
      source: 'Seed swap',
      seed_images: [],
      notes: 'Existing notes',
    });

    const { findByPlaceholderText, getByRole, getByText } = render(<AddOrEditSeedScreen />);
    const notes = await findByPlaceholderText('Any additional notes...');
    expect(notes.props.value).toBe('Existing notes');

    fireEvent.press(getByRole('button', { name: 'Growing details and notes (optional)' }));
    fireEvent.press(getByText('Save Changes'));

    await waitFor(() => {
      expect(mockUpdateDemoSeed).toHaveBeenCalledWith(
        'seed-1',
        expect.objectContaining({ notes: 'Existing notes' })
      );
    });
  });

  it('saves a longer description when editing a seed', async () => {
    mockParams.id = 'seed-1';
    mockGetSeedById.mockResolvedValue({
      id: 'seed-1',
      user_id: 'guest',
      seed_name: 'Brandywine',
      type: 'vegetable',
      quantity: 1,
      source: 'Seed swap',
      seed_images: [],
    });
    const description = 'A detailed description of this seed. '.repeat(30);
    const { findByPlaceholderText, getByText } = render(<AddOrEditSeedScreen />);
    fireEvent.changeText(await findByPlaceholderText('Describe your seeds...'), description);
    fireEvent.press(getByText('Save Changes'));

    await waitFor(() => {
      expect(mockUpdateDemoSeed).toHaveBeenCalledWith(
        'seed-1',
        expect.objectContaining({ description })
      );
    });
  });
});
