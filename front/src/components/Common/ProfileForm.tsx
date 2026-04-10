import React, { useState } from 'react';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import type { UserProfile } from '../../services/profileService';
import { Button } from './Button';
import { Input } from './Input';
import { useTranslation } from '../../hooks/useTranslation';

interface ProfileFormProps {
  profile: UserProfile;
  onSubmit: (data: { email: string; username: string; profileImage?: string }) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

const profileValidationSchema = Yup.object().shape({
  username: Yup.string().required('Username is required').min(2, 'Username must be at least 2 characters'),
  email: Yup.string().email('Enter a valid email address').required('Email is required'),
  profileImage: Yup.string().optional(),
});

export const ProfileForm: React.FC<ProfileFormProps> = ({ profile, onSubmit, onCancel, isLoading = false }) => {
  const { t } = useTranslation();
  const [previewImage, setPreviewImage] = useState<string | undefined>(profile.profileImage);

  const formik = useFormik({
    initialValues: {
      username: profile.username,
      email: profile.email,
      profileImage: profile.profileImage || '',
    },
    validationSchema: profileValidationSchema,
    onSubmit: async (values) => {
      await onSubmit({
        username: values.username,
        email: values.email,
        profileImage: values.profileImage || undefined,
      });
    },
  });

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        formik.setFieldValue('profileImage', base64);
        setPreviewImage(base64);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <form onSubmit={formik.handleSubmit} className="space-y-6">
      {/* Profile Image */}
      <div className="flex flex-col items-center gap-4">
        <div className="relative h-24 w-24 rounded-full bg-slate-200 overflow-hidden flex items-center justify-center">
          {previewImage ? (
            <img src={previewImage} alt="Profile" className="h-full w-full object-cover" />
          ) : (
            <div className="text-4xl text-slate-400">👤</div>
          )}
        </div>
        <label className="cursor-pointer rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 transition">
          {t('profileChangeImage')}
          <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
        </label>
      </div>

      {/* Username */}
      <Input
        type="text"
        name="username"
        label={t('profileUsername')}
        value={formik.values.username}
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        disabled={isLoading}
        error={formik.touched.username ? formik.errors.username : undefined}
      />

      {/* Email */}
      <Input
        type="email"
        name="email"
        label={t('profileEmail')}
        value={formik.values.email}
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        disabled={isLoading}
        error={formik.touched.email ? formik.errors.email : undefined}
      />

      {/* Buttons */}
      <div className="flex gap-3 pt-4">
        <Button
          type="button"
          onClick={onCancel}
          disabled={isLoading}
          variant="secondary"
          fullWidth
        >
          {t('commonCancel')}
        </Button>
        <Button
          type="submit"
          disabled={isLoading}
          fullWidth
        >
          {isLoading ? t('profileSaving') : t('profileSaveChanges')}
        </Button>
      </div>
    </form>
  );
};
