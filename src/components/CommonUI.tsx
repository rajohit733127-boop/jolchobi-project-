import React, {useEffect, useState} from 'react';
import {AlertTriangle, CheckCircle2, Info, X} from 'lucide-react';
import {useApp} from '../context/AppContext';

export const ToastBanner: React.FC = () => {
  const {toast, dismissToast} = useApp();
  if (!toast) return null;

  const toneClasses =
    toast.tone === 'error'
      ? 'bg-[#FEF2F2] dark:bg-[#3A1717] border-[#FCA5A5] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FECACA]'
      : toast.tone === 'info'
        ? 'bg-[#F0F9FF] dark:bg-[#0C2D42] border-[#BAE6FD] dark:border-[#075985] text-[#075985] dark:text-[#BAE6FD]'
        : 'bg-[#F0FDF4] dark:bg-[#123020] border-[#BBF7D0] dark:border-[#166534] text-[#14532D] dark:text-[#BBF7D0]';

  const Icon = toast.tone === 'error' ? AlertTriangle : toast.tone === 'info' ? Info : CheckCircle2;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto z-50 md:max-w-md flex items-center gap-3 rounded-2xl border backdrop-blur-xl px-4 py-3 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.2)] transition-all duration-200 ${toneClasses}`}
    >
      <Icon className="w-5 h-5 shrink-0" />
      <p className="text-sm font-medium flex-1">{toast.text}</p>
      <button
        type="button"
        onClick={dismissToast}
        aria-label="Dismiss"
        className="p-1 rounded-full opacity-70 hover:opacity-100 cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel,
  destructive = true,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-[26px] bg-white/96 dark:bg-[#121E18]/96 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.1] p-6 shadow-2xl">
        <h3 className="font-display text-lg font-semibold text-[#102B1D] dark:text-[#F4F8F5]">
          {title}
        </h3>
        <p className="mt-2 text-sm text-[#51665B] dark:text-[#9CB1A6] leading-relaxed">{body}</p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] text-sm font-medium text-[#1B2A22] dark:text-[#F6F2E7] hover:bg-[#F6F0DF] dark:hover:bg-[#1D2C26] transition-colors cursor-pointer whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap ${
              destructive
                ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                : 'bg-[#0284C7] hover:bg-[#0369A1]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

interface PhotoBlobImageProps {
  blob: Blob;
  alt: string;
  className?: string;
}

export const PhotoBlobImage: React.FC<PhotoBlobImageProps> = ({blob, alt, className = ''}) => {
  const [url, setUrl] = useState<string>('');

  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);

  if (!url) {
    return <div className={`bg-[#F6F0DF] dark:bg-[#1D2C26] ${className}`} />;
  }

  return <img src={url} alt={alt} loading="lazy" decoding="async" className={className} />;
};
