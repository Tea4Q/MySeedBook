import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import AuthScreen from '@/app/auth';

const mockSignIn = jest.fn().mockResolvedValue(undefined);
const mockSignUp = jest.fn().mockResolvedValue(undefined);

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({
    signIn: mockSignIn,
    signUp: mockSignUp,
    signInAsGuest: jest.fn(),
    resendConfirmation: jest.fn(),
  }),
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: () => null }));
jest.mock('expo-blur', () => ({
  BlurView: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('lucide-react-native', () => ({
  Mail: () => null,
  Lock: () => null,
  User: () => null,
  Eye: () => null,
  EyeOff: () => null,
  Leaf: () => null,
}));

describe('AuthScreen keyboard submit', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('signs in from the password field', async () => {
    const screen = render(<AuthScreen />);
    fireEvent.changeText(screen.getByPlaceholderText('Email address'), 'a@example.com');
    fireEvent.changeText(screen.getByPlaceholderText('Password'), 'secret123');

    await act(async () => {
      fireEvent(screen.getByPlaceholderText('Password'), 'submitEditing');
    });

    expect(mockSignIn).toHaveBeenCalledWith('a@example.com', 'secret123');
  });

  it('creates the account from the confirm password field', async () => {
    const screen = render(<AuthScreen />);
    fireEvent.press(screen.getByText('Sign Up'));
    fireEvent.changeText(screen.getByPlaceholderText('Email address'), 'b@example.com');
    fireEvent.changeText(screen.getByPlaceholderText('Password'), 'secret123');
    fireEvent.changeText(screen.getByPlaceholderText('Confirm password'), 'secret123');

    await act(async () => {
      fireEvent(screen.getByPlaceholderText('Confirm password'), 'submitEditing');
    });

    expect(mockSignUp).toHaveBeenCalledWith('b@example.com', 'secret123');
  });
});
