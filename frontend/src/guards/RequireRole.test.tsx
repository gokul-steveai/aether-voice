import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { RequireRole } from '@/guards/RequireRole';
import { useAuthStore } from '@/store/authStore';

describe('RequireRole', () => {
  beforeEach(() => {
    useAuthStore.setState({ principal: null, isLoading: false });
  });

  it('renders fallback when user lacks required role', () => {
    useAuthStore.setState({
      principal: { id: 'guest_1', role: 'guest' },
      isLoading: false,
    });
    render(
      <RequireRole role="admin" fallback={<div>Denied</div>}>
        <div>Admin Console</div>
      </RequireRole>
    );
    expect(screen.getByText('Denied')).toBeInTheDocument();
    expect(screen.queryByText('Admin Console')).not.toBeInTheDocument();
  });

  it('renders children when user has required role', () => {
    useAuthStore.setState({
      principal: { id: 'admin', role: 'admin' },
      isLoading: false,
    });
    render(
      <RequireRole role="admin" fallback={<div>Denied</div>}>
        <div>Admin Console</div>
      </RequireRole>
    );
    expect(screen.getByText('Admin Console')).toBeInTheDocument();
  });
});
