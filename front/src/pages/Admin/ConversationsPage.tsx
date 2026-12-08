import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AdminModal, Badge, Card, Notice, Pagination, fieldClass } from '../../components/Admin/ui';
import { Button } from '../../components/Common';
import { useAdminData } from '../../hooks/useAdminData';
import { useNotification } from '../../hooks/useNotification';
import { useTranslation } from '../../hooks/useTranslation';
import { adminService } from '../../services/adminService';
import type { AdminTranscript } from '../../types';
import { formatDateTime, formatDuration } from '../../utils/adminFormat';

const ConversationsPage: React.FC = () => {
  const { t, language } = useTranslation();
  const { showError } = useNotification();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<AdminTranscript | null>(null);
  const { data, loading } = useAdminData(() => adminService.listChats(search, page), [search, page], t('adminErrLoad'));

  const openTranscript = useCallback(async (chatId: string) => {
    setOpeningId(chatId);
    try {
      setTranscript(await adminService.getTranscript(chatId));
    } catch (error) {
      showError(error instanceof Error ? error.message : t('adminErrLoad'));
    } finally {
      setOpeningId(null);
    }
  }, [showError, t]);

  // Deep link from the questions page: /conversations?chat=<id>
  const linkedChatId = searchParams.get('chat');
  useEffect(() => {
    if (linkedChatId) {
      setSearchParams({}, { replace: true });
      void openTranscript(linkedChatId);
    }
  }, [linkedChatId, openTranscript, setSearchParams]);

  return (
    <>
      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{t('convPrivacyNote')}</p>

      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setSearch(searchInput.trim());
        }}
      >
        <input
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder={t('convSearchPlaceholder')}
          aria-label={t('convSearchPlaceholder')}
          dir="auto"
          className={fieldClass}
        />
        <Button type="submit" variant="secondary" className="shrink-0">{t('adminSearch')}</Button>
      </form>

      <Card title={data ? `${t('navConversations')} (${data.total})` : undefined}>
        {!data ? (
          <Notice>{loading ? t('commonLoading') : t('adminErrLoad')}</Notice>
        ) : data.items.length === 0 ? (
          <Notice>{t('adminNoResults')}</Notice>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-start text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2 text-start font-semibold">{t('convColTitle')}</th>
                  <th className="px-4 py-2 text-start font-semibold">{t('convColUser')}</th>
                  <th className="px-4 py-2 text-start font-semibold">{t('convColMessages')}</th>
                  <th className="px-4 py-2 text-start font-semibold">{t('convColUpdated')}</th>
                  <th className="px-4 py-2 text-end font-semibold">{t('adminColActions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((chat) => (
                  <tr key={chat.id}>
                    <td className="max-w-xs truncate px-4 py-3 font-medium text-slate-800" title={chat.title}><bdi>{chat.title}</bdi></td>
                    <td className="px-4 py-3 text-slate-600" dir="ltr">{chat.userEmail || '-'}</td>
                    <td className="px-4 py-3 text-slate-600">{chat.messageCount}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDateTime(chat.updatedAt, language)}</td>
                    <td className="px-4 py-3 text-end">
                      <Button variant="secondary" size="sm" disabled={openingId === chat.id} onClick={() => void openTranscript(chat.id)}>
                        {t('convView')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination page={data.page} limit={data.limit} total={data.total} onChange={setPage} />}
      </Card>

      {transcript && (
        <AdminModal title={transcript.chat.title} onClose={() => setTranscript(null)} wide>
          <p className="mb-3 text-xs text-slate-500">
            <span dir="ltr">{transcript.chat.userEmail || '-'}</span> · {formatDateTime(transcript.chat.createdAt, language)}
          </p>
          {transcript.messages.length === 0 ? (
            <p className="text-sm text-slate-500">{t('adminNoResults')}</p>
          ) : (
            <ul className="space-y-3">
              {transcript.messages.map((message) => {
                const isUser = message.role === 'user';
                return (
                  <li key={message.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                        isUser ? 'bg-cyan-600 text-white' : 'border border-slate-200 bg-slate-50 text-slate-800'
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words" dir="auto">{message.content}</p>
                      {message.attachmentName && (
                        <p className={`mt-1 text-xs ${isUser ? 'text-white/80' : 'text-slate-500'}`} dir="auto">
                          {t('convAttachment')}: {message.attachmentName}
                        </p>
                      )}
                      {!isUser && message.sources.length > 0 && (
                        <p className="mt-1 text-xs text-slate-500" dir="auto">
                          {t('chatSources')}: {message.sources.map((source) => source.fileName).join(', ')}
                        </p>
                      )}
                      <div className={`mt-1 flex flex-wrap items-center gap-2 text-[11px] ${isUser ? 'text-white/75' : 'text-slate-500'}`}>
                        <span>{formatDateTime(message.createdAt, language)}</span>
                        {!isUser && message.meta?.responseTimeMs !== undefined && <span>{formatDuration(message.meta.responseTimeMs)}</span>}
                        {message.meta?.noContext && <Badge tone="warning">{t('convNoContext')}</Badge>}
                        {message.meta?.failed && <Badge tone="bad">{t('adminStatusFailed')}</Badge>}
                        {message.feedback && (
                          <Badge tone={message.feedback === 'up' ? 'good' : 'bad'}>
                            {t(message.feedback === 'up' ? 'chatFeedbackUp' : 'chatFeedbackDown')}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </AdminModal>
      )}
    </>
  );
};

export default ConversationsPage;
