import React, { useState } from 'react';
import { TextInput } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { ExpandableSection } from '../ExpandableSection';

function ExampleSection() {
  const [value, setValue] = useState('');
  return (
    <ExpandableSection title="Optional details">
      <TextInput placeholder="Notes" value={value} onChangeText={setValue} />
    </ExpandableSection>
  );
}

describe('ExpandableSection', () => {
  it('announces its state and retains input when collapsed', () => {
    const { getByRole, getByPlaceholderText } = render(<ExampleSection />);
    const toggle = () => getByRole('button', { name: 'Optional details' });

    expect(toggle().props.accessibilityState.expanded).toBe(false);
    fireEvent.press(toggle());
    fireEvent.changeText(getByPlaceholderText('Notes'), 'Keep moist');
    fireEvent.press(toggle());
    expect(toggle().props.accessibilityState.expanded).toBe(false);
    fireEvent.press(toggle());
    expect(getByPlaceholderText('Notes').props.value).toBe('Keep moist');
  });
});
