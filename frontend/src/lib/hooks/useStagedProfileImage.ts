'use client';

import { useEffect, useState } from 'react';

type Draft = { file: File; previewUrl: string };

export function useStagedProfileImage(
  token: string | undefined,
  locale: string,
  onSaved: (profilePic: string) => void,
) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => () => {
    if (draft) URL.revokeObjectURL(draft.previewUrl);
  }, [draft]);

  const selectImage = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setDraft({ file, previewUrl: URL.createObjectURL(file) });
  };

  const saveImage = async () => {
    if (!draft || !token || saving) return;
    setSaving(true);
    try {
      const body = new FormData();
      body.append('image', draft.file);
      const uploadResponse = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/upload?type=profile`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body,
      });
      const uploadData = await uploadResponse.json() as { url?: unknown; message?: string };
      if (!uploadResponse.ok || typeof uploadData.url !== 'string') {
        throw new Error(uploadData.message || 'Image upload failed');
      }

      const profileResponse = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/users/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ profilePic: uploadData.url }),
      });
      const profileData = await profileResponse.json() as { profilePic?: unknown; message?: string };
      if (!profileResponse.ok || typeof profileData.profilePic !== 'string') {
        throw new Error(profileData.message || 'Profile update failed');
      }

      onSaved(profileData.profilePic);
      setDraft(null);
    } catch (error) {
      console.error(error);
      alert(locale === 'km' ? 'បរាជ័យក្នុងការរក្សាទុករូបភាពប្រវត្តិរូប' : 'Failed to save profile picture');
    } finally {
      setSaving(false);
    }
  };

  return { previewUrl: draft?.previewUrl, saving, selectImage, saveImage };
}
