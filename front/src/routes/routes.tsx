import React from "react";
import { Route, Routes } from "react-router-dom";

import { ROUTES } from "./index";

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {ROUTES.map((route) => {
        const Guard = route.guard;
        const Layout = route.layout;
        const Component = route.component;

        return (
          <Route
            key={route.path}
            path={route.path}
            element={
              <Guard>
                <Layout>
                  <Component />
                </Layout>
              </Guard>
            }
          />
        );
      })}
    </Routes>
  );
};
