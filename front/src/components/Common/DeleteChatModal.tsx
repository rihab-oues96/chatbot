import React from 'react';
import type { DeleteChatModalData } from '../../context/modalContext';
import { Button } from './Button';
import { useTranslation } from '../../hooks/useTranslation';

interface DeleteChatModalProps {
  data: DeleteChatModalData;
  onClose: () => void;
}

export const DeleteChatModal: React.FC<DeleteChatModalProps> = ({ data, onClose }) => {
  const { t } = useTranslation();
  const handleConfirm = async () => {
    await data.onConfirm();
    onClose();
  };

  return (
    <>
      <p id="modal-description" className="mt-3 text-sm leading-6 text-slate-600">
        {data.description}
      </p>
      <div className="mt-6 flex items-center justify-end gap-3">
        <Button
          type="button"
          onClick={onClose}
          variant="secondary"
        >
          {data.cancelLabel ?? t('commonCancel')}
        </Button>
        <Button
          type="button"
          onClick={() => void handleConfirm()}
          variant="danger"
        >
          {data.confirmLabel ?? t('commonDelete')}
        </Button>
      </div>
    </>
  );
};
