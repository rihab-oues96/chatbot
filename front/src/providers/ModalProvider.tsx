import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Modal } from "../components/Common/Modal";
import { ModalContext, type ModalContextValue, type ModalOptions } from "../context/modalContext";

export const ModalProvider = ({ children }: { children: ReactNode }) => {
  const [modal, setModal] = useState<ModalOptions | null>(null);

  const openModal = useCallback<ModalContextValue['openModal']>((nextModal) => {
    setModal(nextModal as ModalOptions);
  }, []);

  const closeModal = useCallback(() => {
    setModal(null);
  }, []);

  const value = useMemo(
    () => ({
      isOpen: Boolean(modal),
      modal,
      openModal,
      closeModal,
    }),
    [modal, openModal, closeModal],
  );

  return (
    <ModalContext.Provider value={value}>
      {children}

      <Modal
        open={Boolean(modal)}
        slug={modal?.slug ?? null}
        data={modal?.data ?? null}
        onClose={closeModal}
      />
    </ModalContext.Provider>
  );
};
