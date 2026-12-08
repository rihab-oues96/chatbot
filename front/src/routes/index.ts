import type { ElementType } from "react";
import { MainLayout } from "../layouts/MainLayout";
import { ChatPage } from "../pages/ChatPage";
import ChatDetailsPage from "../pages/ChatDetailsPage/ChatDetailsPage";
import { LoginPage } from "../pages/LoginPage";
import { NotFound } from "../pages/NotFound";
import { RegisterPage } from "../pages/RegisterPage";
import { AuthGuard } from "../guards/AuthGuard";
import { GuestGuard } from "../guards/GuestGuard";
import { GuestLayout } from "../layouts/GuestLayout";
import KnowledgePage from "../pages/Admin/KnowledgePage";
import QuestionsPage from "../pages/Admin/QuestionsPage";
import ConversationsPage from "../pages/Admin/ConversationsPage";
import { ADMIN_PATHS } from "./paths";
import { AdminGuard } from "../guards/AdminGuard";
import { AdminLayout } from "../layouts/AdminLayout";
import { IS_ADMIN_APP } from "../config/appTarget";

export interface IRouteItem {
  exact: boolean;
  path: string;
  component: ElementType;
  guard: ElementType;
  layout: ElementType;
}

const notFoundRoute: IRouteItem = {
  exact: true,
  path: "*",
  component: NotFound,
  guard: AuthGuard,
  layout: GuestLayout,
};

const loginRoute: IRouteItem = {
  exact: true,
  path: "/login",
  component: LoginPage,
  guard: GuestGuard,
  layout: GuestLayout,
};

const USER_ROUTES: IRouteItem[] = [
  notFoundRoute,
  {
    exact: true,
    path: "/",
    component: ChatPage,
    guard: AuthGuard,
    layout: MainLayout,
  },
  loginRoute,
  {
    exact: true,
    path: "/register",
    component: RegisterPage,
    guard: GuestGuard,
    layout: GuestLayout,
  },
  {
    exact: true,
    path: "/chat/:id",
    component: ChatDetailsPage,
    guard: AuthGuard,
    layout: MainLayout,
  },
];

// The admin site: its own login plus three pages (documents, unanswered
// questions, conversations), nothing from the chat app.
const ADMIN_ROUTES: IRouteItem[] = [
  { ...notFoundRoute, guard: AdminGuard },
  loginRoute,
  ...(
    [
      [ADMIN_PATHS.KNOWLEDGE, KnowledgePage],
      [ADMIN_PATHS.QUESTIONS, QuestionsPage],
      [ADMIN_PATHS.CONVERSATIONS, ConversationsPage],
    ] as Array<[string, ElementType]>
  ).map(([path, component]) => ({
    exact: true,
    path,
    component,
    guard: AdminGuard,
    layout: AdminLayout,
  })),
];

export const ROUTES: IRouteItem[] = IS_ADMIN_APP ? ADMIN_ROUTES : USER_ROUTES;
