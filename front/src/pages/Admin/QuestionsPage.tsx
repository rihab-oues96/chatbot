import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, Notice, Pagination } from '../../components/Admin/ui';
import { Button } from '../../components/Common';
import { useAdminData } from '../../hooks/useAdminData';
import { useNotification } from '../../hooks/useNotification';
import { useTranslation } from '../../hooks/useTranslation';
import { ADMIN_PATHS } from '../../routes/paths';
import { adminService } from '../../services/adminService';
import { formatDateTime } from '../../utils/adminFormat';

const QuestionsPage: React.FC = () => {
  const { t, language } = useTranslation();
  const { showError } = useNotification();
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { data, loading, reload } = useAdminData(() => adminService.listQuestions(page), [page], t('adminErrLoad'));

  const handleReviewed = async (id: string) => {
    setBusyId(id);
    try {
      await adminService.markQuestionReviewed(id);
      await reload({ silent: true });
    } catch (error) {
      showError(error instanceof Error ? error.message : t('adminErrSave'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <p className="text-sm text-slate-600">{t('qHintUnanswered')}</p>

      <Card title={data ? `${t('qTabUnanswered')} (${data.total})` : undefined}>
        {!data ? (
          <Notice>{loading ? t('commonLoading') : t('adminErrLoad')}</Notice>
        ) : data.items.length === 0 ? (
          <Notice>{t('qEmpty')}</Notice>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.items.map((item) => (
              <li key={item.id} className="space-y-2 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span dir="ltr">{item.userEmail || '-'}</span>
                  <span>{formatDateTime(item.createdAt, language)}</span>
                </div>
                <p className="break-words text-sm font-semibold text-slate-900" dir="auto">{item.question || '-'}</p>
                <p className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700" dir="auto">
                  {item.answer}
                </p>
                {item.sources.length > 0 && (
                  <p className="text-xs text-slate-500" dir="auto">
                    {t('chatSources')}: {item.sources.map((source) => source.fileName).join(', ')}
                  </p>
                )}
                <div className="flex flex-wrap justify-end gap-2">
                  <Link
                    to={`${ADMIN_PATHS.CONVERSATIONS}?chat=${item.chatId}`}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    {t('qOpenConversation')}
                  </Link>
                  <Button size="sm" disabled={busyId === item.id} onClick={() => void handleReviewed(item.id)}>
                    {t('qMarkReviewed')}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {data && <Pagination page={data.page} limit={data.limit} total={data.total} onChange={setPage} />}
      </Card>
    </>
  );
};

export default QuestionsPage;
