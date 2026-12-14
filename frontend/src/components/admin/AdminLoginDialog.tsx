import { useState, type FormEvent } from 'react';

import appIcon from '@/assets/app-icon.png';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { getErrorMessage } from '@/lib/errors';
import { useAuthStore } from '@/store/authStore';

interface AdminLoginDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AdminLoginDialog({
  open,
  onOpenChange,
}: AdminLoginDialogProps) {
  const login = useAuthStore(s => s.login);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(username, password);
      setPassword('');
      onOpenChange(false);
    } catch (err) {
      setError(getErrorMessage(err, 'Login failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <div className="mb-4 flex items-center gap-2.5">
          <img
            src={appIcon}
            alt="Aether Voice"
            className="h-7 w-7 rounded-lg object-cover"
          />
          <DialogTitle>Admin Sign In</DialogTitle>
        </div>

        <form onSubmit={e => void handleSubmit(e)} className="grid gap-3">
          <Input
            value={username}
            onChange={e => setUsername(e.target.value)}
            placeholder="Username"
            autoComplete="username"
            required
          />
          <Input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Password"
            autoComplete="current-password"
            required
          />
          {error && <AlertBanner message={error} />}
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign In as Admin'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
