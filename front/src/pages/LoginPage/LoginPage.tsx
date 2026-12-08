import React, { useState } from "react";
import { useFormik } from "formik";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth.ts";
import { useTranslation } from "../../hooks/useTranslation.ts";
import { APP_PATHS } from "../../routes/paths";
import { loginSchema } from "../../types/authSchemas";
import { IS_ADMIN_APP } from "../../config/appTarget";

const LoginPage: React.FC = () => {
  const [localError, setLocalError] = useState("");

  const { login, loading, error: authError, clearError } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();


  const {
    values,
    handleSubmit,
    handleChange,
    handleBlur,
    errors,
    isSubmitting,
    touched
  } = useFormik({
    initialValues: {
      email: "",
      password: "",
    },
    validationSchema: loginSchema,
    onSubmit: async (values) => {
      setLocalError("");

      try {
        await login(values.email, values.password);
        navigate(IS_ADMIN_APP ? APP_PATHS.ROOT : APP_PATHS.CHAT, { replace: true });
      } catch (submitError) {
        const message =
          submitError instanceof Error
            ? submitError.message
            : "An error occurred";
        setLocalError(message);
      }
    },
  });

  const displayError = localError || authError || "";

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (displayError) {
      setLocalError("");
      clearError();
    }

    handleChange(event);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,#0f172a,#164e63_45%,#0f172a)] px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-white/20 bg-white/95 p-6 shadow-2xl backdrop-blur md:p-8">
        <h1 className="text-center text-3xl font-bold tracking-tight text-slate-900">
          {t(IS_ADMIN_APP ? 'adminBackofficeTitle' : 'authWelcomeBack')}
        </h1>
        
        <p className="mt-2 text-center text-sm text-slate-500">
          {t(IS_ADMIN_APP ? 'adminSignInHint' : 'authSignInHint')}
        </p>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          {displayError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
            >
              {displayError}
            </div>
          )}

          <div className="space-y-2">
            <label
              htmlFor="email"
              className="block text-sm font-semibold text-slate-700"
            >
              {t('authEmail')}
            </label>
            <input
              id="email"
              type="email"
              value={values.email}
              onChange={handleInputChange}
              onBlur={handleBlur}
              required
              disabled={loading}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/30 disabled:cursor-not-allowed disabled:bg-slate-100"
            />
            {touched.email && errors.email && (
              <p className="text-xs font-medium text-rose-600">
                {errors.email}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label
              htmlFor="password"
              className="block text-sm font-semibold text-slate-700"
            >
              {t('authPassword')}
            </label>
            <input
              id="password"
              type="password"
              value={values.password}
              onChange={handleInputChange}
              onBlur={handleBlur}
              required
              disabled={loading}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/30 disabled:cursor-not-allowed disabled:bg-slate-100"
            />
            {touched.password && errors.password && (
              <p className="text-xs font-medium text-rose-600">
                {errors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || isSubmitting}
            className="w-full rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {loading || isSubmitting ? t('commonLoading') : t('authLogin')}
          </button>
        </form>

        {!IS_ADMIN_APP && (
          <div className="mt-5 text-center text-sm text-slate-600">
            {t('authNoAccount')} {" "}
            <Link
              to={APP_PATHS.REGISTER}
              className="font-semibold text-cyan-700 underline underline-offset-2 hover:text-cyan-800"
            >
              {t('authSignUp')}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export default LoginPage;
