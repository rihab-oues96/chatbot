import React, { useState, useEffect } from 'react';
import type { UserProfile } from '../../services/profileService';
import { profileService } from '../../services/profileService';
import { ProfileForm } from './ProfileForm';
import { Button } from './Button';
import { useAuth } from '../../hooks/useAuth';
import { useNotification } from '../../hooks/useNotification';
import { useTranslation } from '../../hooks/useTranslation';
 
interface ProfileModalProps {
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ onClose }) => {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const { updateUser } = useAuth();
  const { showSuccess, showError } = useNotification();
  const { t } = useTranslation();

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const userProfile = await profileService.getProfile();
        setProfile(userProfile);
        updateUser(userProfile);
      } catch (err) {
        const message = err instanceof Error ? err.message : t('errLoadProfile');
        setError(message);
        showError(message);
      } finally {
        setIsLoading(false);
      }
    };

    loadProfile();
  }, [updateUser, showError, t]);

  const handleSaveProfile = async (updatedData: { email: string; username: string; profileImage?: string }) => {
    setIsSaving(true);
    setError(null);

    try {
      const updated = await profileService.updateProfile(updatedData);
      setProfile(updated);
      updateUser(updated);
      showSuccess(t('notifProfileUpdated'));
      setIsEditing(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : t('errUpdateProfile');
      setError(message);
      showError(message);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-slate-600">{t('profileLoading')}</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="py-12 text-center">
        <p className="text-red-600">{error || t('errLoadProfile')}</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md space-y-4">
      {error && <p className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}

      {isEditing ? (
        <ProfileForm 
          profile={profile} 
          onSubmit={handleSaveProfile} 
          onCancel={() => setIsEditing(false)}
          isLoading={isSaving}
        />
      ) : (
        <div className="space-y-4">
          {/* Profile Display */}
          <div className="space-y-4">
            <div className="flex flex-col items-center gap-4">
              <div className="h-24 w-24 rounded-full bg-slate-200 overflow-hidden flex items-center justify-center">
                {profile.profileImage ? (
                  <img src={profile.profileImage} alt="Profile" className="h-full w-full object-cover" />
                ) : (
                  <div className="text-4xl">👤</div>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">{t('profileUsername')}</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{profile.username}</p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">{t('profileEmail')}</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{profile.email}</p>
              </div>
            </div>
          </div>

          {/* Buttons */}
          <div className="flex gap-3 pt-4">
            <Button
              onClick={onClose}
              variant="secondary"
              fullWidth
            >
              {t('commonClose')}
            </Button>
            <Button
              onClick={() => setIsEditing(true)}
              fullWidth
            >
              {t('profileEdit')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
