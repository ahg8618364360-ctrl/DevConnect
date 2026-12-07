import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProtectedRoute, PublicOnlyRoute } from '../components/RouteGuards';
import * as api from '../lib/api';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { useAppStore } from '../store/useAppStore';
import { mockAuthUser } from './fixtures';
import { createTestQueryClient, TestProviders } from './TestProviders';

vi.mock('../lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/api')>();
  return {
    ...actual,
    fetchCurrentUser: vi.fn(),
    loginUser: vi.fn(),
    registerUser: vi.fn(),
  };
});

describe('Authentication Forms & Route Guards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAppStore.setState({ rememberMe: true, authNotice: null });
  });

  it('validates login inputs, toggles password visibility, and submits credentials', async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchCurrentUser).mockResolvedValue(null);
    vi.mocked(api.loginUser).mockResolvedValue(mockAuthUser);

    const queryClient = createTestQueryClient();
    render(
      <TestProviders queryClient={queryClient} initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<div>Dashboard Landing</div>} />
        </Routes>
      </TestProviders>,
    );

    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Email is required. Enter your account email.')).toBeInTheDocument();

    const passwordInput = screen.getByLabelText('Password');
    expect(passwordInput).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    await user.type(screen.getByLabelText('Email address'), 'adarsh@devconnect.local');
    await user.type(passwordInput, 'StrongPassword123!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(vi.mocked(api.loginUser).mock.calls[0]?.[0]).toEqual({
        email: 'adarsh@devconnect.local',
        password: 'StrongPassword123!',
        rememberMe: true,
      });
    });
    expect(await screen.findByText('Dashboard Landing')).toBeInTheDocument();
  });

  it('displays API errors cleanly on failed login', async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchCurrentUser).mockResolvedValue(null);
    vi.mocked(api.loginUser).mockRejectedValue(
      new api.ApiClientError(401, 'INVALID_CREDENTIALS', 'Invalid email or password'),
    );

    render(
      <TestProviders initialEntries={['/login']}>
        <LoginPage />
      </TestProviders>,
    );

    await user.type(screen.getByLabelText('Email address'), 'adarsh@devconnect.local');
    await user.type(screen.getByLabelText('Password'), 'WrongPassword99!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('validates registration form and registers valid users', async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchCurrentUser).mockResolvedValue(null);
    vi.mocked(api.registerUser).mockResolvedValue(mockAuthUser);

    render(
      <TestProviders initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/" element={<div>Registered Home</div>} />
        </Routes>
      </TestProviders>,
    );

    await user.type(screen.getByLabelText('Full name'), 'Adarsh Gowda');
    await user.type(screen.getByLabelText('Username'), 'adarsh_dev');
    await user.type(screen.getByLabelText('Email address'), 'adarsh@devconnect.local');
    await user.type(screen.getByLabelText('Password', { exact: true }), 'StrongPassword123!');
    await user.type(screen.getByLabelText('Confirm password'), 'Mismatch123!');
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument();
    expect(api.registerUser).not.toHaveBeenCalled();

    const confirmInput = screen.getByLabelText('Confirm password');
    await user.clear(confirmInput);
    await user.type(confirmInput, 'StrongPassword123!');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => {
      expect(vi.mocked(api.registerUser).mock.calls[0]?.[0]).toEqual({
        name: 'Adarsh Gowda',
        username: 'adarsh_dev',
        email: 'adarsh@devconnect.local',
        password: 'StrongPassword123!',
      });
    });
    expect(await screen.findByText('Registered Home')).toBeInTheDocument();
  });

  it('enforces ProtectedRoute and PublicOnlyRoute redirects', async () => {
    vi.mocked(api.fetchCurrentUser).mockResolvedValueOnce(null);

    render(
      <TestProviders initialEntries={['/secret']}>
        <Routes>
          <Route
            path="/secret"
            element={
              <ProtectedRoute>
                <div>Private Area</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div>Login Destination</div>} />
        </Routes>
      </TestProviders>,
    );

    expect(await screen.findByText('Login Destination')).toBeInTheDocument();

    vi.mocked(api.fetchCurrentUser).mockResolvedValueOnce(mockAuthUser);
    render(
      <TestProviders initialEntries={['/login']}>
        <Routes>
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <div>Guest Only Login</div>
              </PublicOnlyRoute>
            }
          />
          <Route path="/" element={<div>Authenticated Dashboard</div>} />
        </Routes>
      </TestProviders>,
    );

    expect(await screen.findByText('Authenticated Dashboard')).toBeInTheDocument();
  });
});
