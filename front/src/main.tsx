import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { AuthProvider } from "./providers/AuthProvider.tsx";
import { ModalProvider } from "./providers/ModalProvider.tsx";
import { NotificationProvider } from "./providers/NotificationProvider.tsx";
import { TranslationProvider } from "./providers/TranslationProvider.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <TranslationProvider>
      <NotificationProvider>
        <AuthProvider>
          <ModalProvider>
            <App />
          </ModalProvider>
        </AuthProvider>
      </NotificationProvider>
    </TranslationProvider>
  </StrictMode>,
);
