import React from 'react';
import { Platform, Pressable, Text } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { GlobalSubscriptionProvider, useGlobalSubscription } from '@/lib/globalSubscriptionManager';

const mockInvoke = jest.fn();
const mockGetSession = jest.fn();

jest.mock('@/lib/globalRevenueCat', () => ({
  globalRevenueCat: { initialize: async () => {} },
}));
jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getSession: () => mockGetSession() },
    functions: { invoke: () => mockInvoke() },
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: null, error: null }) }) }) }),
  },
}));

function AccessProbe() {
  const { isLoading, subscriptionVerificationError, tier, refresh } = useGlobalSubscription();
  return (
    <>
      <Text>{isLoading ? 'checking' : subscriptionVerificationError ? 'verification failed' : tier}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Retry access" onPress={() => void refresh()}>
        <Text>Retry access</Text>
      </Pressable>
    </>
  );
}

let platform: ReturnType<typeof jest.replaceProperty>;
let documentDescriptor: PropertyDescriptor | undefined;
let originalAddListener: typeof window.addEventListener;
let originalRemoveListener: typeof window.removeEventListener;

beforeEach(() => {
  jest.clearAllMocks();
  platform = jest.replaceProperty(Platform, 'OS', 'web');
  documentDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { addEventListener: jest.fn(), removeEventListener: jest.fn(), visibilityState: 'visible' },
  });
  originalAddListener = window.addEventListener;
  originalRemoveListener = window.removeEventListener;
  window.addEventListener = jest.fn();
  window.removeEventListener = jest.fn();
  mockGetSession.mockResolvedValue({ data: { session: {} }, error: null });
});

afterEach(() => {
  if (documentDescriptor) Object.defineProperty(globalThis, 'document', documentDescriptor);
  else Reflect.deleteProperty(globalThis, 'document');
  window.addEventListener = originalAddListener;
  window.removeEventListener = originalRemoveListener;
  platform.restore();
});

it('reports failed verification and clears the error after a successful retry', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  mockInvoke.mockResolvedValueOnce({ data: null, error: new Error('Offline') });
  mockInvoke.mockResolvedValueOnce({ data: { tier: 'essential', isPremium: true }, error: null });
  const { findByText, getByRole } = render(
    <GlobalSubscriptionProvider userId="user-1"><AccessProbe /></GlobalSubscriptionProvider>
  );
  expect(await findByText('verification failed')).toBeTruthy();
  fireEvent.press(getByRole('button', { name: 'Retry access' }));
  expect(await findByText('essential')).toBeTruthy();
  log.mockRestore();
});

it('ignores a previous user’s late subscription response', async () => {
  let resolveFirst: (value: { data: { tier: string; isPremium: boolean }; error: null }) => void = () => {};
  mockInvoke.mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }));
  mockInvoke.mockResolvedValueOnce({ data: { tier: 'essential', isPremium: true }, error: null });
  const { rerender, findByText, queryByText } = render(
    <GlobalSubscriptionProvider userId="user-1"><AccessProbe /></GlobalSubscriptionProvider>
  );
  await waitFor(() => expect(mockInvoke).toHaveBeenCalledTimes(1));
  rerender(<GlobalSubscriptionProvider userId="user-2"><AccessProbe /></GlobalSubscriptionProvider>);
  expect(await findByText('essential')).toBeTruthy();
  await act(async () => {
    resolveFirst({ data: { tier: 'voice', isPremium: true }, error: null });
  });
  expect(queryByText('voice')).toBeNull();
  expect(await findByText('essential')).toBeTruthy();
});
