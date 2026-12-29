import { useState } from 'react';
import {
  createResourceCollectionInputSchema,
  type ResourceCollection,
  type ResourceCollectionItem,
} from '@paperpilot/shared';
import { FolderPlus, Trash2 } from 'lucide-react';
import { Alert, Button, Dialog, Input } from '../../components/ui';

export interface CollectionsManagerDialogProps {
  open: boolean;
  onClose: () => void;
  collections: ResourceCollection[];
  collectionItems: ResourceCollectionItem[];
  onCreateCollection: (input: { name: string; description?: string }) => Promise<unknown>;
  onDeleteCollection: (collectionId: string) => Promise<void>;
}

export function CollectionsManagerDialog({
  open,
  onClose,
  collections,
  collectionItems,
  onCreateCollection,
  onDeleteCollection,
}: CollectionsManagerDialogProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const countByCollectionId = new Map<string, number>();
  for (const item of collectionItems) {
    countByCollectionId.set(
      item.collectionId,
      (countByCollectionId.get(item.collectionId) ?? 0) + 1,
    );
  }

  const handleCreate = async () => {
    setError(null);
    const parsed = createResourceCollectionInputSchema.safeParse({
      name: name.trim(),
      description: description.trim() || undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter a valid collection name.');
      return;
    }

    setBusy(true);
    try {
      await onCreateCollection(parsed.data);
      setName('');
      setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create collection.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (collectionId: string) => {
    setError(null);
    setBusy(true);
    try {
      await onDeleteCollection(collectionId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete collection.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Personal Collections"
      description="Organise past papers and notes into private study collections visible only to your account."
      footer={
        <Button type="button" variant="secondary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="space-y-4">
        {error && <Alert variant="danger" title="Collection error" description={error} />}

        <div className="space-y-2.5 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-bg)] p-3">
          <Input
            label="New collection name"
            placeholder="e.g. Mock Week 1 Papers"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={busy}
          />
          <Input
            label="Short description (optional)"
            placeholder="e.g. Timed paper 2 and 4 drills"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={busy}
          />
          <div className="flex justify-end">
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={busy}
              leftIcon={<FolderPlus className="h-3.5 w-3.5" />}
              onClick={() => void handleCreate()}
            >
              Create collection
            </Button>
          </div>
        </div>

        <div className="divide-y divide-[var(--pp-border)] overflow-hidden rounded-[var(--pp-radius-md)] border border-[var(--pp-border)]">
          {collections.length === 0 ? (
            <p className="px-4 py-4 text-xs text-[var(--pp-text-muted)]">
              No personal collections yet. Create one above to group resources by exam sprint or
              topic.
            </p>
          ) : (
            collections.map((col) => {
              const count = countByCollectionId.get(col.id) ?? 0;
              return (
                <div key={col.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--pp-text-primary)]">
                      {col.name}
                    </p>
                    <p className="truncate text-xs text-[var(--pp-text-muted)] tabular-nums">
                      {count} {count === 1 ? 'resource' : 'resources'}
                      {col.description ? ` · ${col.description}` : ''}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    aria-label={`Delete ${col.name}`}
                    onClick={() => void handleDelete(col.id)}
                  >
                    <Trash2 className="h-4 w-4 text-[var(--pp-danger)]" />
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </Dialog>
  );
}
