import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { AppButton } from '../AppButton';

describe('AppButton', () => {
  it('provides a labeled button with a minimum touch target', () => {
    const onPress = jest.fn();
    const { getByRole } = render(<AppButton label="Save seed" onPress={onPress} />);
    const button = getByRole('button', { name: 'Save seed' });

    expect(StyleSheet.flatten(button.props.style).minHeight).toBeGreaterThanOrEqual(44);
    fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('announces loading and prevents interaction', () => {
    const onPress = jest.fn();
    const { getByRole } = render(<AppButton label="Save seed" onPress={onPress} loading />);
    const button = getByRole('button', { name: 'Save seed', disabled: true, busy: true });

    fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});
