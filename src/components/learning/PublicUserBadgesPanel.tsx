import React, { useEffect, useId, useRef, useState } from 'react';
import { Typography } from '../ui';
import type { PublicUserBadge } from '../../utils/cohort';
import { formatCohortWeeklyBadgeLabel } from '../../utils/cohort';
import { fetchPublicUserBadges } from '../../utils/cohortApi';
import { useModalDialog } from '../../hooks/useModalDialog';
import { JST_TIME_ZONE } from '@/utils/flightTime';

interface PublicUserBadgesPanelProps {
  userId: string;
  displayName: string;
  onClose: () => void;
}

function badgeLabel(type: string, metadata: Record<string, unknown> | null | undefined): string {
  return formatCohortWeeklyBadgeLabel(type, metadata);
}

export const PublicUserBadgesPanel: React.FC<PublicUserBadgesPanelProps> = ({
  userId,
  displayName,
  onClose,
}) => {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [badges, setBadges] = useState<PublicUserBadge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useModalDialog({ open: true, onClose, containerRef: dialogRef });

  useEffect(() => {
    let cancelled = false;
    void fetchPublicUserBadges(userId).then(({ badges: data, error: err }) => {
      if (cancelled) return;
      setLoading(false);
      if (err) {
        setError(err.message);
        return;
      }
      setBadges(data);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center overscroll-contain bg-black/60 p-4">
      <div
        ref={dialogRef}
        className="max-w-md w-full overscroll-contain rounded-xl border border-brand-primary/30 bg-[var(--panel)] p-6 shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <Typography variant="h3" color="brand" className="text-lg font-bold mb-1" id={titleId}>
          {displayName} のバッジ
        </Typography>
        <Typography variant="body-sm" color="muted" className="mb-4">
          週次 MVP / TOP3 バッジ（opt-in 公開）
        </Typography>

        {loading && <Typography variant="body-sm" color="muted">読み込み中...</Typography>}
        {error && <Typography variant="body-sm" className="text-red-400">{error}</Typography>}
        {!loading && !error && badges.length === 0 && (
          <Typography variant="body-sm" color="muted">公開中のバッジはありません。</Typography>
        )}
        <ul className="space-y-2 mb-6">
          {badges.map((b) => (
            <li
              key={b.achievement_type}
              className="rounded-lg border border-brand-primary/20 px-3 py-2 text-sm"
            >
              {badgeLabel(b.achievement_type, b.metadata)}
              {b.achieved_at && (
                <span className="ml-2 text-xs text-[var(--text-muted)]">
                  {new Date(b.achieved_at).toLocaleDateString('ja-JP', { timeZone: JST_TIME_ZONE })}
                </span>
              )}
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={onClose}
          className="text-sm text-[color:var(--hud-primary)] underline"
        >
          閉じる
        </button>
      </div>
    </div>
  );
};