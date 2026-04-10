import { createContext } from "react";

export type ModalSlug = "delete-chat" | "user-profile";

export interface DeleteChatModalData {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => Promise<void> | void;
}

export interface UserProfileData {
  initialView?: "details" | "edit";
}

export interface ModalDataMap {
  "delete-chat": DeleteChatModalData;
  "user-profile": UserProfileData;
}

export type ModalOptions = {
  [K in ModalSlug]: {
    slug: K;
    data: ModalDataMap[K];
  };
}[ModalSlug];

export interface ModalContextValue {
  isOpen: boolean;
  modal: ModalOptions | null;
  openModal: <T extends ModalSlug>(modal: {
    slug: T;
    data: ModalDataMap[T];
  }) => void;
  closeModal: () => void;
}

export const ModalContext = createContext<ModalContextValue | undefined>(
  undefined,
);
