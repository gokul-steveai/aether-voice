import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { IndexedSourcesCard } from '@/components/admin/IndexedSourcesCard';
import { ErrorBoundary } from '@/components/ui/error-boundary';

describe('IndexedSourcesCard', () => {
  it('requires confirmation before deleting a document', () => {
    const onDelete = vi.fn();

    render(
      <IndexedSourcesCard
        documents={[
          {
            source: 'guide.pdf',
            file_type: 'pdf',
            chunks: 5,
            url: null,
          },
        ]}
        loading={false}
        busy={false}
        deletingSource={null}
        onRefresh={vi.fn()}
        onDelete={onDelete}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Delete guide.pdf' }));
    expect(onDelete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(onDelete).toHaveBeenCalledWith('guide.pdf');
  });
});

describe('ErrorBoundary', () => {
  it('renders fallback UI when a child throws and recovers on reset', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    let shouldThrow = true;

    function MaybeThrow() {
      if (shouldThrow) throw new Error('Boom');
      return <div>Recovered</div>;
    }

    render(
      <ErrorBoundary fallbackTitle="Widget crashed">
        <MaybeThrow />
      </ErrorBoundary>
    );

    expect(screen.getByText('Widget crashed')).toBeInTheDocument();
    expect(screen.getByText('Boom')).toBeInTheDocument();

    shouldThrow = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText('Recovered')).toBeInTheDocument();
    consoleSpy.mockRestore();
  });
});
