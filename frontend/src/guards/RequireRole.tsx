import type { ReactNode } from 'react';

import { useAuthStore } from '../store/authStore';
import type { Role } from '../types/api';

interface RequireRoleProps {
  role: Role | Role[];
  fallback?: ReactNode;
  children: ReactNode;
}

export function RequireRole({
  role,
  fallback = null,
  children,
}: RequireRoleProps) {
  const principal = useAuthStore(s => s.principal);
  const isLoading = useAuthStore(s => s.isLoading);
  if (isLoading) return null;
  const allowed = Array.isArray(role) ? role : [role];
  if (!principal || !allowed.includes(principal.role)) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}
