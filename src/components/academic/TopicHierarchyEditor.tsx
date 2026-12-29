import { useMemo, useState, type FormEvent } from 'react';
import {
  buildTopicTree,
  type CreateTopicInput,
  type Subject,
  type Syllabus,
  type Topic,
  type TopicTreeNode,
} from '@paperpilot/shared';
import { ChevronDown, ChevronRight, FolderTree, Plus, Trash2 } from 'lucide-react';
import { Alert, Badge, Button, EmptyState, Input, Textarea } from '../ui';

export interface TopicHierarchyEditorProps {
  subject: Subject;
  syllabus: Syllabus;
  topics: Topic[];
  onAddTopic: (input: CreateTopicInput) => Promise<unknown>;
  onDeleteTopic: (topicId: string) => Promise<void>;
  readOnly?: boolean;
}

export function TopicHierarchyEditor({
  subject,
  syllabus,
  topics,
  onAddTopic,
  onDeleteTopic,
  readOnly = false,
}: TopicHierarchyEditorProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [parentTopicId, setParentTopicId] = useState<string | null>(null);
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const syllabusTopics = useMemo(
    () =>
      topics.filter((topic) => topic.syllabusId === syllabus.id && topic.subjectId === subject.id),
    [topics, syllabus.id, subject.id],
  );

  const tree = useMemo(() => buildTopicTree(syllabusTopics), [syllabusTopics]);

  const selectedParent = parentTopicId
    ? (syllabusTopics.find((t) => t.id === parentTopicId) ?? null)
    : null;

  const toggleCollapse = (id: string) => {
    setCollapsedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Enter a topic title before adding.');
      return;
    }

    setBusy(true);
    try {
      await onAddTopic({
        subjectId: subject.id,
        syllabusId: syllabus.id,
        parentTopicId: selectedParent ? selectedParent.id : null,
        title: trimmed,
        description: description.trim() || undefined,
        displayOrder: syllabusTopics.length + 1,
        isSampleData: syllabus.isSampleData,
      });
      setTitle('');
      setDescription('');
      setParentTopicId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save topic.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (topicId: string) => {
    setError(null);
    setBusy(true);
    try {
      await onDeleteTopic(topicId);
      if (parentTopicId === topicId) {
        setParentTopicId(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove topic.');
    } finally {
      setBusy(false);
    }
  };

  const renderNode = (node: TopicTreeNode, level: number) => {
    const hasChildren = node.children.length > 0;
    const isCollapsed = Boolean(collapsedIds[node.topic.id]);
    const canNestFurther = node.topic.depth < 5;

    return (
      <li key={node.topic.id}>
        <div
          style={{ paddingLeft: `${level * 20 + 12}px` }}
          className="flex items-start justify-between gap-3 border-b border-[var(--pp-border)] py-2.5 pr-3 hover:bg-[var(--pp-surface-elevated)]/60"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2">
            {hasChildren ? (
              <button
                type="button"
                onClick={() => toggleCollapse(node.topic.id)}
                aria-label={isCollapsed ? 'Expand subtopics' : 'Collapse subtopics'}
                className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--pp-text-muted)] hover:text-[var(--pp-text-primary)]"
              >
                {isCollapsed ? (
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            ) : (
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--pp-border)]" />
            )}

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-[var(--pp-text-primary)]">
                  {node.topic.title}
                </span>
                {node.topic.isSampleData && <Badge variant="warning">Example</Badge>}
                {hasChildren && (
                  <span className="text-xs text-[var(--pp-text-muted)] tabular-nums">
                    · {node.children.length} {node.children.length === 1 ? 'subtopic' : 'subtopics'}
                  </span>
                )}
              </div>
              {node.topic.description && (
                <p className="mt-0.5 text-xs text-[var(--pp-text-secondary)]">
                  {node.topic.description}
                </p>
              )}
            </div>
          </div>

          {!readOnly && (
            <div className="flex shrink-0 items-center gap-1">
              {canNestFurther && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setParentTopicId(node.topic.id)}
                  disabled={busy}
                >
                  Add subtopic
                </Button>
              )}
              <button
                type="button"
                aria-label={`Remove ${node.topic.title}`}
                onClick={() => void handleDelete(node.topic.id)}
                disabled={busy}
                className="flex h-8 w-8 items-center justify-center rounded-[var(--pp-radius-md)] text-[var(--pp-text-muted)] hover:bg-[var(--pp-danger)]/15 hover:text-[var(--pp-danger)]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {hasChildren && !isCollapsed && (
          <ul>{node.children.map((child) => renderNode(child, level + 1))}</ul>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-4">
      {error && <Alert variant="danger" title="Topic error" description={error} />}

      {!readOnly && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-[var(--pp-radius-lg)] border border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-[var(--pp-text-primary)]">
              {selectedParent
                ? `Adding child subtopic under "${selectedParent.title}"`
                : `Add top-level topic to ${syllabus.syllabusCode} (${syllabus.syllabusVersion})`}
            </p>
            {selectedParent && (
              <button
                type="button"
                onClick={() => setParentTopicId(null)}
                className="text-xs font-medium text-[var(--pp-accent)] hover:underline"
              >
                Switch to root topic
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Input
              label="Topic title"
              placeholder={selectedParent ? 'e.g. Subtopic 1.1' : 'e.g. Unit 1: Core Concepts'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={busy}
              maxLength={160}
            />
            <Textarea
              label="Description (optional)"
              placeholder="Optional scope notes or sub-objectives..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={busy}
              rows={2}
              maxLength={500}
            />
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="secondary"
              size="sm"
              loading={busy}
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              {selectedParent ? 'Add child subtopic' : 'Add topic'}
            </Button>
          </div>
        </form>
      )}

      {tree.length === 0 ? (
        <EmptyState
          icon={<FolderTree className="h-5 w-5" />}
          title="No topics recorded for this syllabus yet"
          description="Add parent units and child subtopics above, or import an authorised syllabus metadata bundle."
        />
      ) : (
        <div className="overflow-hidden rounded-[var(--pp-radius-lg)] border border-[var(--pp-border)] bg-[var(--pp-surface)]">
          <ul>{tree.map((rootNode) => renderNode(rootNode, 0))}</ul>
        </div>
      )}
    </div>
  );
}
