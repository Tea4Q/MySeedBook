import React, { useState } from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { SupplierInput } from '../index';
import type { Supplier } from '@/types/database';

const mockSelect = jest.fn();
const mockSuppliers: Supplier[] = [
  {
    id: 'existing', supplier_name: 'Garden Shop', is_active: true,
    created_at: '', updated_at: '', user_id: 'user-1',
  },
  {
    id: 'other', supplier_name: 'Seed House', is_active: true,
    created_at: '', updated_at: '', user_id: 'user-1',
  },
];

jest.mock('@/lib/auth', () => ({ useAuth: () => ({ isGuest: false }) }));
jest.mock('@/utils/guestDataManager', () => ({ guestDataManager: { getAllSuppliers: async () => [] } }));
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ order: async () => ({ data: mockSuppliers, error: null }) }) }),
    }),
  },
}));
jest.mock('@/components/AddSupplierForm', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { Text, Pressable } = jest.requireActual<typeof import('react-native')>('react-native');
  return function MockAddSupplierForm({ initialSupplierName, onSuccess }: {
    initialSupplierName: string;
    onSuccess: (supplier: Supplier) => void;
  }) {
    return React.createElement(
      Pressable,
      { onPress: () => onSuccess({ ...mockSuppliers[0], id: 'new', supplier_name: initialSupplierName }) },
      React.createElement(Text, null, `Save ${initialSupplierName}`)
    );
  };
});

function Picker({ initial }: { initial?: Supplier }) {
  const [selected, setSelected] = useState<Supplier | null>(initial ?? null);
  return (
    <SupplierInput
      selectedSupplier={selected}
      onSelect={(supplier) => {
        mockSelect(supplier);
        setSelected(supplier);
      }}
    />
  );
}

beforeEach(() => {
  jest.clearAllMocks();
});

it('selects an existing supplier after searching', async () => {
  const { getByPlaceholderText, findByText } = render(<Picker />);
  fireEvent.changeText(getByPlaceholderText('Type supplier name...'), 'Garden');
  fireEvent.press(await findByText('Garden Shop'));
  expect(mockSelect).toHaveBeenLastCalledWith(mockSuppliers[0]);
  expect(getByPlaceholderText('Type supplier name...').props.value).toBe('Garden Shop');
});

it('opens the add form for an unmatched name and selects the saved supplier', async () => {
  const { getByPlaceholderText, findByText } = render(<Picker />);
  fireEvent.changeText(getByPlaceholderText('Type supplier name...'), 'New Supplier');
  fireEvent.press(await findByText('Add "New Supplier" as new supplier'));
  fireEvent.press(await findByText('Save New Supplier'));
  await waitFor(() => expect(mockSelect).toHaveBeenLastCalledWith(
    expect.objectContaining({ id: 'new', supplier_name: 'New Supplier' })
  ));
});

it('clears the previous selection without erasing newly typed text', async () => {
  const { getByPlaceholderText, findByText } = render(<Picker initial={mockSuppliers[0]} />);
  const input = getByPlaceholderText('Type supplier name...');
  fireEvent.changeText(input, 'Seed');
  expect(mockSelect).toHaveBeenCalledWith(null);
  expect(getByPlaceholderText('Type supplier name...').props.value).toBe('Seed');
  fireEvent.press(await findByText('Seed House'));
  expect(mockSelect).toHaveBeenLastCalledWith(mockSuppliers[1]);
});
