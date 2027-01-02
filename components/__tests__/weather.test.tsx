import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import WeatherScreen from '@/app/(tabs)/weather';
import { WeatherForecastCard } from '@/components/Weather/WeatherForecastCard';
import type { WeatherForecast } from '@/types/weather';

const mockCheckFeature = jest.fn(() => false);

jest.mock('@/lib/theme', () => ({
  useTheme: () => ({ colors: new Proxy({}, { get: () => '#000000' }) }),
}));
jest.mock('@/hooks/usePremiumFeature', () => ({
  usePremiumFeature: () => ({ checkFeature: mockCheckFeature }),
}));
jest.mock('@/lib/globalSubscriptionManager', () => ({
  useGlobalSubscription: () => ({ isLoading: false, isPremium: false }),
}));
jest.mock('@/components/PremiumModal', () => () => null);
jest.mock('@/components/Weather/MeteoconsFinal', () => ({ WeatherMeteocon: () => null }));
jest.mock('@/lib/services/weatherService', () => ({
  weatherService: { getCurrentWeather: jest.fn(), getForecast: jest.fn() },
}));
jest.mock('@/lib/services/locationService', () => ({ locationService: {} }));

const pad = (value: number) => String(value).padStart(2, '0');
const localDate = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const forecast = [0, 1, 2, 3, 4].map((offset) => ({
  date: localDate(offset),
  temp: { min: 40, max: 60 },
  condition: { icon: '01d', description: 'clear sky' },
  humidity: 50,
  wind: { speed: 5 },
})) as WeatherForecast[];

const layout = (width: number) => ({ nativeEvent: { layout: { width } } });

it('labels forecast days using local calendar dates', () => {
  const { getByText } = render(<WeatherForecastCard forecast={forecast} />);
  expect(getByText('5-Day Forecast')).toBeTruthy();
  expect(getByText('Today')).toBeTruthy();
  expect(getByText('Tomorrow')).toBeTruthy();
});

it('uses one row only when every day fits the card', () => {
  const { getByTestId, queryByTestId } = render(<WeatherForecastCard forecast={forecast} />);

  fireEvent(getByTestId('forecast-layout'), 'layout', layout(288));
  expect(getByTestId('forecast-scroll')).toBeTruthy();

  fireEvent(getByTestId('forecast-layout'), 'layout', layout(800));
  expect(getByTestId('forecast-grid')).toBeTruthy();
  expect(queryByTestId('forecast-scroll')).toBeNull();
});

it('keeps weather behind the premium gate', () => {
  const { getByText } = render(<WeatherScreen />);
  expect(mockCheckFeature).toHaveBeenCalledWith('weather_integration');
  expect(getByText('View Garden Plans')).toBeTruthy();
  expect(
    jest.requireMock('@/lib/services/weatherService').weatherService.getCurrentWeather
  ).not.toHaveBeenCalled();
});
