import { Sparkles } from 'lucide-react';
import { useAdCrexStore } from '../../../hooks/useAdCrexStore';
import { ModalShell } from '../ModalShell';

export function LegalModal() {
  const { legalModal, setLegalModal } = useAdCrexStore();
  if (!legalModal) return null;

  const isPrivacy = legalModal === 'privacy';
  return (
    <ModalShell
      open={Boolean(legalModal)}
      onClose={() => setLegalModal(null)}
      title={isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
      subtitle="AdCrex Creative Studio · Effective 2026"
    >
      <div className="flex flex-col gap-3 font-body text-body-sm text-light-on-surface-variant">
        {isPrivacy ? (
          <>
            <p>
              AdCrex stores your saved creative drafts, brand kits, and studio preferences locally in
              your workspace so your scripts and variations stay ready between sessions.
            </p>
            <p>
              Uploaded voiceovers, reference clips, and product photos are used strictly to generate
              the ad creatives you request and are never shared with third-party advertisers.
            </p>
          </>
        ) : (
          <>
            <p>
              You retain full commercial rights to export and run all generated UGC videos, static
              image ads, and video reels across Meta, TikTok, YouTube, and Google Ads.
            </p>
            <p>
              AI actors in the Avatar Library are licensed for commercial paid-social usage under
              your active AdCrex workspace plan.
            </p>
          </>
        )}
      </div>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setLegalModal(null)}
          className="inline-flex items-center gap-1.5 rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-body text-label-md"
        >
          <Sparkles className="w-4 h-4" />
          <span>Got it</span>
        </button>
      </div>
    </ModalShell>
  );
}
