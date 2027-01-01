import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SeedCard } from '../index';
import { SmartImage } from '@/components/SmartImage';
import SeedImageCarousel from '@/components/SeedImageCarousel';
import type { Seed } from '@/types/database';

jest.mock('@/components/SmartImage', () => ({
  SmartImage: jest.fn(() => null),
}));

jest.mock('@/components/SeedImageCarousel', () => ({
  __esModule: true,
  default: jest.fn(() => null),
}));

const seed: Seed = {
  id: 'seed-1',
  user_id: 'user-1',
  seed_name: 'Brandywine',
  type: 'vegetable',
  quantity: 2,
  seed_images: [],
  source: 'Seed swap',
  description: 'A long description available on the detail screen.',
};

describe('SeedCard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows a compact summary and opens the full details', () => {
    const onPress = jest.fn();
    const { getByRole, getByText, queryByText } = render(<SeedCard seed={seed} onPress={onPress} />);

    expect(queryByText(seed.description!)).toBeNull();
    expect(getByText('2 packages')).toBeTruthy();
    expect(getByText('View seed details')).toBeTruthy();
    expect(jest.mocked(SmartImage).mock.calls[0][0].uri).toContain('images.unsplash.com');
    fireEvent.press(getByRole('button', { name: 'View Brandywine details, vegetable, 2 packages' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('reserves the same card space for short and long names', () => {
    const short = render(<SeedCard seed={seed} onPress={jest.fn()} />);
    const longName = 'A very long seed name that needs more than two lines to display';
    const long = render(<SeedCard seed={{ ...seed, seed_name: longName }} onPress={jest.fn()} />);
    const shortButton = short.getByRole('button', { name: 'View Brandywine details, vegetable, 2 packages' });
    const longButton = long.getByRole('button', { name: `View ${longName} details, vegetable, 2 packages` });
    expect(shortButton.props.style).toEqual(longButton.props.style);
    expect(long.getByText(longName).props.numberOfLines).toBe(2);
  });

  it('opens uploaded photos without opening the details', () => {
    const onPress = jest.fn();
    const { getByRole } = render(
      <SeedCard
        seed={{ ...seed, seed_images: [{ type: 'url', url: 'https://example.com/seed.jpg' }] }}
        onPress={onPress}
      />
    );

    fireEvent.press(getByRole('button', { name: 'Open Brandywine image gallery' }));
    expect(jest.mocked(SeedImageCarousel).mock.calls.some(([props]) => props.visible)).toBe(true);
    expect(onPress).not.toHaveBeenCalled();
  });
});
