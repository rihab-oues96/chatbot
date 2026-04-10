import React, { useEffect } from 'react';
import type { DeleteChatModalData, ModalDataMap, ModalSlug } from '../../context/modalContext';
import { DeleteChatModal } from './DeleteChatModal';
import { ProfileModal } from './ProfileModal';

interface ModalProps {
  open: boolean;
  slug: ModalSlug | null;
  data: ModalDataMap[ModalSlug] | null;
  onClose: () => void;
}

export const Modal: React.FC<ModalProps> = ({ open, slug, data, onClose }) => {
  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open || !slug || !data) {
    return null;
  }

  const renderContent = (modalSlug: ModalSlug) => {
    switch (modalSlug) {
      case 'delete-chat':
        return <DeleteChatModal data={data as DeleteChatModalData} onClose={onClose} />;
      case 'user-profile':
        return <ProfileModal onClose={onClose} />;
      default:
        return null;
    }
  };

  const getTitle = (modalSlug: ModalSlug): string => {
    switch (modalSlug) {
      case 'delete-chat':
        return (data as DeleteChatModalData).title || 'Delete';
      case 'user-profile':
        return 'User Profile';
      default:
        return 'Modal';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4 py-6 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        aria-describedby="modal-description"
      >
        <h2 id="modal-title" className="text-xl font-semibold text-slate-900">{getTitle(slug)}</h2>
        {renderContent(slug)}
      </div>
    </div>
  );
};
