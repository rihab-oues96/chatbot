import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AdminModal, Badge, Card, Field, Notice, fieldClass } from '../../components/Admin/ui';
import { Button } from '../../components/Common';
import { KNOWLEDGE_ACCEPT_ATTRIBUTE, isAllowedKnowledgeFile } from '../../config/attachments';
import { useAdminData } from '../../hooks/useAdminData';
import { useNotification } from '../../hooks/useNotification';
import { useTranslation } from '../../hooks/useTranslation';
import type { TranslationKey } from '../../i18n/translations';
import { adminService } from '../../services/adminService';
import type { KnowledgeFile, KnowledgeFileStatus } from '../../types';
import { fill, formatDateTime, formatNumber, formatSize } from '../../utils/adminFormat';

const MAX_FILES_PER_UPLOAD = 10;
const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;
const POLL_INTERVAL_MS = 3000;

const STATUS_LABELS: Record<KnowledgeFileStatus, TranslationKey> = {
  queued: 'adminStatusQueued',
  processing: 'adminStatusProcessing',
  indexed: 'adminStatusIndexed',
  failed: 'adminStatusFailed',
};

const STATUS_TONES = { queued: 'neutral', processing: 'warning', indexed: 'good', failed: 'bad' } as const;

const SOURCE_LABELS: Record<KnowledgeFile['sourceType'], TranslationKey> = {
  file: 'kbSourceFile',
  url: 'kbSourceUrl',
  text: 'kbSourceText',
};

const isPending = (file: KnowledgeFile) => file.status === 'queued' || file.status === 'processing';

type Dialog =
  | { kind: 'text' }
  | { kind: 'url' }
  | { kind: 'preview'; file: KnowledgeFile; text: string | null; truncated: boolean; totalChars: number }
  | { kind: 'category'; file: KnowledgeFile };

const KnowledgePage: React.FC = () => {
  const { t, language } = useTranslation();
  const { showSuccess, showError } = useNotification();
  const { data, setData, loading, reload } = useAdminData(() => adminService.listFiles(), [], t('adminErrLoad'));
  const files = useMemo(() => data ?? [], [data]);

  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [busyFileId, setBusyFileId] = useState<string | null>(null);
  const [uploadCategory, setUploadCategory] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ title: '', content: '', url: '', category: '' });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const replaceTargetRef = useRef<KnowledgeFile | null>(null);

  // Extraction runs in the background on the server, so keep refreshing while
  // any file is still waiting or being processed.
  const hasPendingFiles = files.some(isPending);

  useEffect(() => {
    if (!hasPendingFiles) {
      return;
    }

    const timer = window.setInterval(() => {
      void reload({ silent: true });
    }, POLL_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [hasPendingFiles, reload]);

  const categories = useMemo(
    () => Array.from(new Set(files.map((file) => file.category).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    [files],
  );

  const visibleFiles = files.filter(
    (file) =>
      (!filterCategory || file.category === filterCategory) &&
      (!search.trim() || file.originalName.toLowerCase().includes(search.trim().toLowerCase())),
  );

  const upsert = (file: KnowledgeFile) =>
    setData((current) => {
      const list = current ?? [];
      return list.some((item) => item.id === file.id)
        ? list.map((item) => (item.id === file.id ? file : item))
        : [file, ...list];
    });

  const validate = (selected: File[]): boolean => {
    if (selected.length > MAX_FILES_PER_UPLOAD) {
      showError(t('adminErrTooMany'));
      return false;
    }
    if (!selected.every(isAllowedKnowledgeFile)) {
      showError(t('adminErrInvalidType'));
      return false;
    }
    if (selected.some((file) => file.size > MAX_FILE_SIZE_BYTES)) {
      showError(t('adminErrTooLarge'));
      return false;
    }
    return true;
  };

  const handleUpload = async (selected: File[]) => {
    if (!selected.length || uploading || !validate(selected)) {
      return;
    }

    setUploading(true);
    try {
      const created = await adminService.uploadFiles(selected, uploadCategory.trim() || undefined);
      setData((current) => [...created, ...(current ?? [])]);
      showSuccess(t('adminNotifUploaded'));
    } catch (error) {
      showError(error instanceof Error ? error.message : t('adminErrUpload'));
    } finally {
      setUploading(false);
    }
  };

  // Runs one per-file action, tracking which row is busy.
  const runOnFile = async (file: KnowledgeFile, action: () => Promise<void>, errorKey: TranslationKey) => {
    setBusyFileId(file.id);
    try {
      await action();
    } catch (error) {
      showError(error instanceof Error ? error.message : t(errorKey));
    } finally {
      setBusyFileId(null);
    }
  };

  const handleRetry = (file: KnowledgeFile) =>
    runOnFile(file, async () => {
      upsert(await adminService.reprocessFile(file.id));
      showSuccess(t('adminNotifRetry'));
    }, 'adminErrRetry');

  const handleToggle = (file: KnowledgeFile) =>
    runOnFile(file, async () => {
      upsert(await adminService.updateFile(file.id, { enabled: !file.enabled }));
    }, 'adminErrSave');

  const handleDelete = (file: KnowledgeFile) => {
    if (!window.confirm(`${t('adminDeleteConfirm')}\n\n${file.originalName}`)) {
      return;
    }

    void runOnFile(file, async () => {
      await adminService.deleteFile(file.id);
      setData((current) => (current ?? []).filter((item) => item.id !== file.id));
      showSuccess(t('adminNotifDeleted'));
    }, 'adminErrDelete');
  };

  const handlePreview = (file: KnowledgeFile) =>
    runOnFile(file, async () => {
      const result = await adminService.getFileText(file.id);
      setDialog({
        kind: 'preview',
        file,
        text: result.unavailable ? null : result.text,
        truncated: result.truncated,
        totalChars: result.totalChars,
      });
    }, 'adminErrLoad');

  const handleReplaceChosen = (event: React.ChangeEvent<HTMLInputElement>) => {
    const replacement = event.target.files?.[0];
    const target = replaceTargetRef.current;
    event.target.value = '';

    if (!replacement || !target || !validate([replacement])) {
      return;
    }

    void runOnFile(target, async () => {
      upsert(await adminService.replaceFile(target.id, replacement));
      showSuccess(t('kbNotifReplaced'));
    }, 'adminErrUpload');
  };

  const openDialog = (next: Dialog) => {
    setForm({ title: '', content: '', url: '', category: next.kind === 'category' ? next.file.category : uploadCategory });
    setDialog(next);
  };

  const handleDialogSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!dialog || submitting) {
      return;
    }

    setSubmitting(true);
    try {
      const category = form.category.trim();
      if (dialog.kind === 'text') {
        upsert(await adminService.addTextSource(form.title, form.content, category || undefined));
        showSuccess(t('kbNotifSourceAdded'));
      } else if (dialog.kind === 'url') {
        upsert(await adminService.addUrlSource(form.url, category || undefined));
        showSuccess(t('kbNotifSourceAdded'));
      } else if (dialog.kind === 'category') {
        upsert(await adminService.updateFile(dialog.file.id, { category }));
      }
      setDialog(null);
    } catch (error) {
      showError(error instanceof Error ? error.message : t('adminErrSave'));
    } finally {
      setSubmitting(false);
    }
  };

  const categoryField = (
    <Field label={t('kbCategory')} hint={t('kbCategoryHint')}>
      <input
        value={form.category}
        onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
        list="kb-categories"
        maxLength={60}
        dir="auto"
        className={fieldClass}
      />
    </Field>
  );

  return (
    <>
      <p className="text-sm text-slate-600">{t('adminSubtitle')}</p>

      <datalist id="kb-categories">
        {categories.map((category) => (
          <option key={category} value={category} />
        ))}
      </datalist>

      <div
        role="button"
        tabIndex={0}
        aria-disabled={uploading}
        onClick={() => !uploading && fileInputRef.current?.click()}
        onKeyDown={(event) => {
          if ((event.key === 'Enter' || event.key === ' ') && !uploading) {
            event.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          void handleUpload(Array.from(event.dataTransfer.files));
        }}
        className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition focus:outline-none focus:ring-2 focus:ring-cyan-500/30 ${
          isDragging ? 'border-cyan-500 bg-cyan-50' : 'border-slate-300 bg-white hover:border-cyan-400'
        } ${uploading ? 'cursor-wait opacity-70' : 'cursor-pointer'}`}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-8 w-8 text-cyan-600"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <path d="M17 8l-5-5-5 5" />
          <path d="M12 3v12" />
        </svg>
        <p className="text-sm font-semibold text-slate-800">{uploading ? t('adminUploading') : t('adminDropTitle')}</p>
        <p className="text-xs text-slate-500">{t('adminDropHint')}</p>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={KNOWLEDGE_ACCEPT_ATTRIBUTE}
          className="hidden"
          onChange={(event) => {
            const selected = Array.from(event.target.files ?? []);
            // Reset so choosing the same file again still fires a change event.
            event.target.value = '';
            void handleUpload(selected);
          }}
        />
      </div>
      <input ref={replaceInputRef} type="file" accept={KNOWLEDGE_ACCEPT_ATTRIBUTE} className="hidden" onChange={handleReplaceChosen} />

      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-[12rem] flex-1 space-y-1">
          <span className="block text-xs font-medium text-slate-600">{t('kbUploadCategory')}</span>
          <input
            value={uploadCategory}
            onChange={(event) => setUploadCategory(event.target.value)}
            list="kb-categories"
            maxLength={60}
            dir="auto"
            placeholder={t('kbCategoryPlaceholder')}
            className={fieldClass}
          />
        </label>
        <Button variant="secondary" onClick={() => openDialog({ kind: 'text' })}>{t('kbAddText')}</Button>
        <Button variant="secondary" onClick={() => openDialog({ kind: 'url' })}>{t('kbAddUrl')}</Button>
      </div>

      <Card
        title={`${t('adminFilesTitle')} (${formatNumber(visibleFiles.length, language)})`}
        actions={
          <>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('adminSearch')}
              aria-label={t('adminSearch')}
              className={`${fieldClass} !w-40 !py-1.5`}
            />
            <select
              value={filterCategory}
              onChange={(event) => setFilterCategory(event.target.value)}
              aria-label={t('kbCategory')}
              className={`${fieldClass} !w-auto !py-1.5`}
            >
              <option value="">{t('kbAllCategories')}</option>
              {categories.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
            <Button variant="secondary" size="sm" onClick={() => void reload()}>{t('adminRefresh')}</Button>
          </>
        }
      >
        {loading && !data ? (
          <Notice>{t('commonLoading')}</Notice>
        ) : files.length === 0 ? (
          <Notice>{t('adminEmpty')}</Notice>
        ) : visibleFiles.length === 0 ? (
          <Notice>{t('adminNoResults')}</Notice>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-start text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2 text-start font-semibold">{t('adminColName')}</th>
                  <th className="px-4 py-2 text-start font-semibold">{t('kbCategory')}</th>
                  <th className="px-4 py-2 text-start font-semibold">{t('adminColStatus')}</th>
                  <th className="px-4 py-2 text-start font-semibold">{t('kbColUsed')}</th>
                  <th className="px-4 py-2 text-start font-semibold">{t('adminColUploaded')}</th>
                  <th className="px-4 py-2 text-end font-semibold">{t('adminColActions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleFiles.map((file) => {
                  const busy = busyFileId === file.id;
                  return (
                    <tr key={file.id} className={`align-top ${file.enabled ? '' : 'bg-slate-50'}`}>
                      <td className="max-w-xs px-4 py-3">
                        <p className="truncate font-medium text-slate-800" title={file.originalName}>
                          <bdi>{file.originalName}</bdi>
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {t(SOURCE_LABELS[file.sourceType])} · {formatSize(file.size)}
                          {file.version > 1 ? ` · ${fill(t('kbVersion'), { version: file.version })}` : ''}
                        </p>
                        {file.sourceUrl && (
                          <a href={file.sourceUrl} target="_blank" rel="noreferrer" className="mt-0.5 block truncate text-xs text-cyan-700 underline" dir="ltr">
                            {file.sourceUrl}
                          </a>
                        )}
                        {file.status === 'failed' && file.errorMessage && (
                          <p className="mt-1 break-words text-xs text-rose-600" dir="auto">{file.errorMessage}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => openDialog({ kind: 'category', file })}
                          className="rounded-md px-1.5 py-0.5 text-start text-slate-700 underline decoration-dotted underline-offset-2 hover:bg-slate-100"
                          title={t('kbEditCategory')}
                          dir="auto"
                        >
                          {file.category || t('kbNoCategory')}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge tone={STATUS_TONES[file.status]}>{t(STATUS_LABELS[file.status])}</Badge>
                        {file.status === 'indexed' && (
                          <p className="mt-1 text-xs text-slate-500">{fill(t('kbChunks'), { count: file.chunkCount })}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={file.enabled}
                          aria-label={t('kbColUsed')}
                          title={file.enabled ? t('kbEnabledHint') : t('kbDisabledHint')}
                          disabled={busy}
                          onClick={() => void handleToggle(file)}
                          className={`relative h-6 w-11 rounded-full transition focus:outline-none focus:ring-2 focus:ring-cyan-500/30 disabled:opacity-50 ${
                            file.enabled ? 'bg-cyan-600' : 'bg-slate-300'
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                              file.enabled ? 'start-[1.375rem]' : 'start-0.5'
                            }`}
                          />
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDateTime(file.createdAt, language)}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Button variant="secondary" size="sm" disabled={busy || isPending(file)} onClick={() => void handlePreview(file)}>
                            {t('kbPreview')}
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={busy || isPending(file)}
                            onClick={() => {
                              replaceTargetRef.current = file;
                              replaceInputRef.current?.click();
                            }}
                          >
                            {t('kbReplace')}
                          </Button>
                          {file.status === 'failed' && (
                            <Button variant="secondary" size="sm" disabled={busy} onClick={() => void handleRetry(file)}>
                              {t('adminRetry')}
                            </Button>
                          )}
                          <Button variant="danger" size="sm" disabled={busy || isPending(file)} onClick={() => handleDelete(file)}>
                            {t('commonDelete')}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {dialog?.kind === 'preview' && (
        <AdminModal title={dialog.file.originalName} onClose={() => setDialog(null)} wide>
          {dialog.text === null ? (
            <p className="text-sm text-slate-600">{t('kbPreviewUnavailable')}</p>
          ) : (
            <>
              <p className="mb-2 text-xs text-slate-500">
                {fill(t(dialog.truncated ? 'kbPreviewTruncated' : 'kbPreviewChars'), {
                  count: formatNumber(dialog.totalChars, language),
                })}
              </p>
              <pre className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 font-sans text-sm text-slate-800" dir="auto">
                {dialog.text || t('kbPreviewEmpty')}
              </pre>
            </>
          )}
        </AdminModal>
      )}

      {dialog && dialog.kind !== 'preview' && (
        <AdminModal
          title={t(dialog.kind === 'text' ? 'kbAddText' : dialog.kind === 'url' ? 'kbAddUrl' : 'kbEditCategory')}
          onClose={() => setDialog(null)}
        >
          <form onSubmit={handleDialogSubmit} className="space-y-4">
            {dialog.kind === 'text' && (
              <>
                <Field label={t('kbTextTitle')}>
                  <input
                    required
                    autoFocus
                    maxLength={150}
                    value={form.title}
                    onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                    dir="auto"
                    className={fieldClass}
                  />
                </Field>
                <Field label={t('kbTextContent')} hint={t('kbTextContentHint')}>
                  <textarea
                    required
                    rows={8}
                    value={form.content}
                    onChange={(event) => setForm((current) => ({ ...current, content: event.target.value }))}
                    dir="auto"
                    className={fieldClass}
                  />
                </Field>
              </>
            )}
            {dialog.kind === 'url' && (
              <Field label={t('kbUrl')} hint={t('kbUrlHint')}>
                <input
                  required
                  autoFocus
                  type="url"
                  placeholder="https://"
                  value={form.url}
                  onChange={(event) => setForm((current) => ({ ...current, url: event.target.value }))}
                  dir="ltr"
                  className={fieldClass}
                />
              </Field>
            )}
            {categoryField}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDialog(null)}>{t('commonCancel')}</Button>
              <Button type="submit" disabled={submitting}>{submitting ? t('adminSaving') : t('adminSave')}</Button>
            </div>
          </form>
        </AdminModal>
      )}
    </>
  );
};

export default KnowledgePage;
