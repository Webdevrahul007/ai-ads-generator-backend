import { useEffect, useState } from 'react';
import { Download, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useAdCrexStore } from '../../../hooks/useAdCrexStore';
import { getMediaAspectClass, getVideoModalMaxWidthClass } from '../../../utils';
import { MediaImage } from '../MediaImage';
import { ModalShell } from '../ModalShell';

export function VideoPreviewModal() {
  const {
    videoPreview,
    setVideoPreview,
    toggleSaveToLibrary,
    isSavedInLibrary,
    showToast,
  } = useAdCrexStore();
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(18);

  useEffect(() => {
    if (!videoPreview) return;
    setPlaying(true);
    setProgress(12);
  }, [videoPreview]);

  useEffect(() => {
    if (!videoPreview || !playing) return;
    const interval = window.setInterval(() => {
      setProgress((prev) => (prev >= 100 ? 0 : prev + 5));
    }, 500);
    return () => window.clearInterval(interval);
  }, [videoPreview, playing]);

  if (!videoPreview) return null;

  const saved = isSavedInLibrary(videoPreview.id);

  return (
    <ModalShell
      open={Boolean(videoPreview)}
      onClose={() => setVideoPreview(null)}
      title={videoPreview.title}
      subtitle={`${videoPreview.brand} · ${videoPreview.ratio} · ${videoPreview.duration}`}
      maxWidthClass={getVideoModalMaxWidthClass(videoPreview.ratio)}
    >
      <div
        data-testid="video-preview-modal-frame"
        data-ratio={videoPreview.ratio}
        className={`relative w-full rounded-lg overflow-hidden bg-light-primary ${getMediaAspectClass(
          videoPreview.ratio,
        )}`}
      >
        <MediaImage
          src={videoPreview.image}
          alt={videoPreview.title}
          className={`absolute inset-0 w-full h-full object-cover ${
            videoPreview.ratio === '16:9' ? 'object-[50%_22%]' : 'object-top'
          }`}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25 flex flex-col justify-between p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-pastel-yellow px-2.5 py-1 font-body text-label-sm text-light-on-surface tabular-nums">
                {videoPreview.ratio}
              </span>
              <span className="rounded-full bg-light-surface-card px-2.5 py-1 font-body text-label-sm text-light-on-surface tabular-nums">
                {videoPreview.duration}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Unmute preview' : 'Mute preview'}
              className="w-8 h-8 rounded-full bg-light-surface-card/90 text-light-on-surface flex items-center justify-center"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          <div className="flex flex-col gap-3">
            <div className="self-center rounded-md bg-black/80 px-3.5 py-2 text-center max-w-[90%]">
              <p className="font-headline text-body-sm text-[#FFE27A]">
                “{videoPreview.captionPreview}”
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? 'Pause preview' : 'Play preview'}
                className="w-9 h-9 rounded-full bg-light-surface-card text-light-on-surface flex items-center justify-center shrink-0"
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
              </button>
              <div className="flex-1 h-1.5 rounded-full bg-white/30 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#FFE27A]"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <span className="font-body text-label-sm text-white tabular-nums">
                {videoPreview.duration}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col min-[400px]:flex-row items-stretch min-[400px]:items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() => {
            const nowSaved = toggleSaveToLibrary({
              id: videoPreview.id,
              type: 'video',
              title: videoPreview.title,
              brand: videoPreview.brand,
              channel: 'AI Video Studio',
              ratio: videoPreview.ratio,
              badgeLabel: `Video ${videoPreview.ratio}`,
              status: 'Ready',
              ageLabel: 'Just now',
              duration: videoPreview.duration,
              image: videoPreview.image,
              promptOrScript: videoPreview.captionPreview,
              createdAt: new Date().toISOString(),
            });
            showToast(nowSaved ? 'Saved to My Library' : 'Removed from My Library');
          }}
          className={`flex-1 rounded-full border border-light-outline-variant px-4 py-2.5 font-body text-label-md transition-colors ${
            saved
              ? 'bg-pastel-mint text-success'
              : 'bg-light-surface-container text-light-on-surface hover:bg-pastel-yellow'
          }`}
        >
          {saved ? 'Saved in Library' : 'Save to Library'}
        </button>
        <button
          type="button"
          onClick={() => {
            showToast(`Export queued: ${videoPreview.title} (${videoPreview.ratio} MP4)`);
            setVideoPreview(null);
          }}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-light-primary text-light-on-primary px-4 py-2.5 font-body text-label-md"
        >
          <Download className="w-4 h-4" />
          <span>Export MP4</span>
        </button>
      </div>
    </ModalShell>
  );
}
