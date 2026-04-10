import { useFormik } from "formik";
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth.ts";
import { useTranslation } from "../../hooks/useTranslation.ts";
import { APP_PATHS } from "../../routes/paths";
import { registerSchema } from "../../types/authSchemas";

const RegisterPage: React.FC = () => {
  const [localError, setLocalError] = useState("");

  const { signup, loading } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const formik = useFormik({
    initialValues: {
      username: "",
      email: "",
      password: "",
    },
    validationSchema: registerSchema,
    onSubmit: async (values) => {
      setLocalError("");

      try {
        await signup(values.email, values.username, values.password);
        navigate(APP_PATHS.ROOT, { replace: true });
      } catch (submitError) {
        const message =
          submitError instanceof Error
            ? submitError.message
            : "An error occurred";
        setLocalError(message);
      }
    },
  });

  const displayError = localError;

  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,#0f172a,#164e63_45%,#0f172a)] px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-white/20 bg-white/95 p-6 shadow-2xl backdrop-blur md:p-8">
        <h1 className="text-center text-3xl font-bold tracking-tight text-slate-900">
          {t('authCreateAccount')}
        </h1>
        <p className="mt-2 text-center text-sm text-slate-500">
          {t('authRegisterHint')}
        </p>

        <form onSubmit={formik.handleSubmit} className="mt-7 space-y-4">
          {displayError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {displayError}
            </div>
          )}

          <div className="space-y-2">
            <label
              htmlFor="username"
              className="block text-sm font-semibold text-slate-700"
            >
              {t('authUsername')}
            </label>
            <input
              id="username"
              type="text"
              value={formik.values.username}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              required
              disabled={loading}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/30 disabled:cursor-not-allowed disabled:bg-slate-100"
            />
            {formik.touched.username && formik.errors.username && (
              <p className="text-xs font-medium text-rose-600">
                {formik.errors.username}
              </p>
            )}
          </div>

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
              value={formik.values.email}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              required
              disabled={loading}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/30 disabled:cursor-not-allowed disabled:bg-slate-100"
            />
            {formik.touched.email && formik.errors.email && (
              <p className="text-xs font-medium text-rose-600">
                {formik.errors.email}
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
              value={formik.values.password}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              required
              disabled={loading}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/30 disabled:cursor-not-allowed disabled:bg-slate-100"
            />
            {formik.touched.password && formik.errors.password && (
              <p className="text-xs font-medium text-rose-600">
                {formik.errors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || formik.isSubmitting}
            className="w-full rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {loading || formik.isSubmitting ? t('commonLoading') : t('authSignUp')}
          </button>
        </form>

        <div className="mt-5 text-center text-sm text-slate-600">
          {t('authAlreadyAccount')} {" "}
          <Link
            to={APP_PATHS.LOGIN}
            className="font-semibold text-cyan-700 underline underline-offset-2 hover:text-cyan-800"
          >
            {t('authLogIn')}
          </Link>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
