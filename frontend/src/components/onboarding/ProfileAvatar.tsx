import React, { useRef, useState } from 'react';
import { Camera, RotateCcw, Trash2, User } from 'lucide-react';
import { ASSET_IMAGES } from '@/src/data/mockData';
import { Button } from '@/src/components/ui/Button';

export interface ProfileAvatarProps {
  avatarUrl: string | null;
  fullName: string;
  onChangeAvatar: (nextUrl: string | null) => void;
}

export const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  avatarUrl,
  fullName,
  onChangeAvatar,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const initials = fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setUploadError('Format foto harus JPG, PNG, atau WEBP.');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setUploadError('Ukuran foto maksimal 2 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImgFailed(false);
        onChangeAvatar(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pb-6 border-b border-[#E2E8F0]">
      <div className="relative shrink-0">
        <div className="w-20 h-20 rounded-2xl overflow-hidden border border-[#DBEAFE] bg-[#EFF6FF] flex items-center justify-center">
          {avatarUrl && !imgFailed ? (
            <img
              src={avatarUrl}
              alt={`Foto profil ${fullName || 'pengguna'}`}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : initials ? (
            <span className="font-display text-xl font-bold text-[#1E3A8A]">
              {initials}
            </span>
          ) : (
            <User className="w-8 h-8 text-[#2563EB]" aria-hidden="true" />
          )}
        </div>
      </div>

      <div className="flex-1 space-y-2 min-w-0">
        <div>
          <p className="text-sm font-semibold text-[#0F172A]">Foto Profil</p>
          <p className="text-xs text-[#64748B]">
            Format JPG, PNG, atau WEBP dengan ukuran maksimal 2 MB.
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          className="sr-only"
          aria-label="Unggah foto profil"
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            leftIcon={<Camera className="w-4 h-4" />}
            onClick={() => inputRef.current?.click()}
          >
            Unggah Foto
          </Button>

          {avatarUrl !== ASSET_IMAGES.avatarPresetOwner && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={() => {
                setImgFailed(false);
                setUploadError(null);
                onChangeAvatar(ASSET_IMAGES.avatarPresetOwner);
              }}
            >
              Gunakan Preset
            </Button>
          )}

          {avatarUrl && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={<Trash2 className="w-3.5 h-3.5" />}
              onClick={() => {
                setUploadError(null);
                onChangeAvatar(null);
              }}
            >
              Hapus
            </Button>
          )}
        </div>

        {uploadError && (
          <p role="alert" className="text-xs font-medium text-[#DC2626]">
            {uploadError}
          </p>
        )}
      </div>
    </div>
  );
};
