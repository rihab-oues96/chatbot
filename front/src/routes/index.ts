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

export interface IRouteItem {
  exact: boolean;
  path: string;
  component: ElementType;
  guard: ElementType;
  layout: ElementType;
}

export const ROUTES: IRouteItem[] = [
  {
    exact: true,
    path: "*",
    component: NotFound,
    guard: AuthGuard,
    layout: GuestLayout,
  },
  {
    exact: true,
    path: "/",
    component: ChatPage,
    guard: AuthGuard,
    layout: MainLayout,
  },
  {
    exact: true,
    path: "/login",
    component: LoginPage,
    guard: GuestGuard,
    layout: GuestLayout,
  },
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
