import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { addDays, addMonths, endOfMonth, format, startOfMonth } from 'date-fns';
import { AuthSessionMissingError } from '@supabase/supabase-js';
import CalendarScreen from '@/app/(tabs)/calendar';

const mockGetUser = jest.fn();
const mockGetEvents = jest.fn();
const mockGetAllEvents = jest.fn();
const mockInsertEvent = jest.fn();

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({}),
  router: { setParams: jest.fn() },
}));
jest.mock('@react-native-community/datetimepicker', () => () => null);
jest.mock('@/components/Weather/AnimatedWeatherIcon', () => ({ CalendarWeatherIcon: () => null }));
jest.mock('@/components/Weather/WeatherDetailModal', () => ({ WeatherDetailModal: () => null }));
jest.mock('@/lib/services/calendarWeatherService', () => ({
  calendarWeatherService: { getWeatherForDate: jest.fn() },
}));
jest.mock('@/hooks/usePremiumFeature', () => ({
  usePremiumFeature: () => ({ checkFeature: () => false }),
}));
jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getUser: () => mockGetUser() },
    from: (table: string) => table === 'seeds' ? ({
      select: () => ({ is: () => ({ eq: () => ({ order: async () => ({ data: [], error: null }) }) }) }),
    }) : ({
      select: () => ({
        eq: () => ({
          gte: () => ({ lte: (end: string) => mockGetEvents(end) }),
          then: (resolve: (value: unknown) => void, reject: (error: unknown) => void) => mockGetAllEvents().then(resolve, reject),
        }),
      }),
      insert: (event: unknown) => mockInsertEvent(event),
    }),
  },
}));

const today = new Date();
const eventAt = (name: string, date: Date) => ({
  id: name,
  event_date: date.toISOString(),
  seed_name: name,
  category: 'sow',
});

beforeEach(() => {
  jest.clearAllMocks();
  mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
  mockGetEvents.mockResolvedValue({ data: [], error: null });
  mockGetAllEvents.mockResolvedValue({ data: [], error: null });
  mockInsertEvent.mockImplementation(() => ({
    select: async () => ({ data: [], error: null }),
    then: (resolve: (value: unknown) => void) => resolve({ data: [], error: null }),
  }));
});

it('lists upcoming starts in the displayed month in date order and opens the selected day', async () => {
  const earlier = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 9);
  const later = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 10);
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1, 12);
  const nextMonth = startOfMonth(addMonths(today, 1));
  mockGetEvents.mockResolvedValue({
    data: [
      eventAt('Later Seed', later),
      eventAt('Earlier Seed', earlier),
      eventAt('Past Seed', yesterday),
      eventAt('Next Month Seed', nextMonth),
    ],
    error: null,
  });
  const { findByRole, getByText, queryByText, getAllByText, toJSON } = render(<CalendarScreen />);
  const earlierButton = await findByRole('button', { name: `Sowing: Earlier Seed, ${format(earlier, 'MMMM d, yyyy')}` });
  expect(getByText(`Starting ${format(startOfMonth(today), 'MMM d, yyyy')} – ${format(endOfMonth(today), 'MMM d, yyyy')}; today onwards`)).toBeTruthy();
  expect(queryByText('Past Seed')).toBeNull();
  expect(queryByText('Next Month Seed')).toBeNull();
  const rendered = JSON.stringify(toJSON());
  expect(rendered.indexOf('Earlier Seed')).toBeLessThan(rendered.indexOf('Later Seed'));

  fireEvent.press(earlierButton);
  expect(getByText('SELECTED DAY')).toBeTruthy();
  expect(getByText(format(earlier, 'EEEE, MMMM d, yyyy'))).toBeTruthy();
  expect(getAllByText('Earlier Seed')).toHaveLength(2);
});

it('keeps the newest month when an older request finishes late', async () => {
  let resolveFirst: (value: { data: ReturnType<typeof eventAt>[]; error: null }) => void = () => {};
  mockGetEvents.mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }));
  const nextMonth = startOfMonth(addMonths(today, 1));
  const nextEvent = eventAt('New Month Seed', nextMonth);
  mockGetEvents.mockResolvedValueOnce({ data: [nextEvent], error: null });
  const { getByRole, findByRole, queryByText, getByText } = render(<CalendarScreen />);
  await waitFor(() => expect(mockGetEvents).toHaveBeenCalledTimes(1));
  fireEvent.press(getByRole('button', { name: 'Next month' }));
  await findByRole('button', { name: `Sowing: New Month Seed, ${format(nextMonth, 'MMMM d, yyyy')}` });

  await act(async () => {
    resolveFirst({ data: [eventAt('Stale Seed', nextMonth)], error: null });
  });
  expect(queryByText('Stale Seed')).toBeNull();
  expect(getByText('New Month Seed')).toBeTruthy();
});

it('explains when a selected day is beyond the loaded event range', async () => {
  const { findByText, getByRole } = render(<CalendarScreen />);
  await findByText('No upcoming events starting in this month.');
  let displayedMonth = today;
  while (endOfMonth(displayedMonth).getDay() === 6) {
    fireEvent.press(getByRole('button', { name: 'Next month' }));
    displayedMonth = addMonths(displayedMonth, 1);
    await findByText(format(displayedMonth, 'MMMM yyyy'));
    await findByText('No upcoming events starting in this month.');
  }
  const outsideDay = addDays(endOfMonth(displayedMonth), 1);
  fireEvent.press(getByRole('button', { name: format(outsideDay, 'EEEE, MMMM d, yyyy') }));
  expect(await findByText('Events for this date are outside the loaded range. Switch to its month to load them.')).toBeTruthy();
});

it('preserves sowing event creation and refreshes the upcoming list', async () => {
  mockGetAllEvents.mockResolvedValue({ data: [eventAt('Added Seed', today)], error: null });
  const { findByText, getByRole, getByPlaceholderText, getByText, findByRole } = render(<CalendarScreen />);
  await findByText('No upcoming events starting in this month.');
  fireEvent.press(getByRole('button', { name: 'Add event' }));
  fireEvent.changeText(getByPlaceholderText('Search seed inventory…'), 'Added Seed');
  fireEvent.press(getByText('Save Event'));

  await findByRole('button', { name: `Sowing: Added Seed, ${format(today, 'MMMM d, yyyy')}` });
  expect(mockInsertEvent).toHaveBeenCalledTimes(3);
  expect(mockInsertEvent).toHaveBeenNthCalledWith(1, expect.objectContaining({
    seed_name: 'Added Seed', category: 'sow', user_id: 'user-1',
  }));
  expect(mockInsertEvent).toHaveBeenNthCalledWith(2, expect.objectContaining({ category: 'germination' }));
  expect(mockInsertEvent).toHaveBeenNthCalledWith(3, expect.objectContaining({ category: 'harvest' }));
});

it('does not present an empty event list as loaded when signed out', async () => {
  mockGetUser.mockResolvedValue({ data: { user: null }, error: new AuthSessionMissingError() });
  const { findByText, queryByText } = render(<CalendarScreen />);
  expect(await findByText('Sign in to see upcoming events.')).toBeTruthy();
  expect(queryByText('No upcoming events starting in this month.')).toBeNull();
});

it('shows load errors instead of claiming there are no events', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  mockGetEvents.mockResolvedValue({ data: null, error: new Error('Offline') });
  const { findByText, queryByText } = render(<CalendarScreen />);
  expect(await findByText('Events could not be loaded.')).toBeTruthy();
  expect(queryByText('No upcoming events starting in this month.')).toBeNull();
  log.mockRestore();
});
