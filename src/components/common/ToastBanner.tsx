import { AnimatePresence, motion } from 'framer-motion';

interface ToastBannerProps {
  message: string | null;
  positionClass?: string;
}

export function ToastBanner({
  message,
  positionClass = 'bottom-5',
}: ToastBannerProps) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.18 }}
          role="status"
          aria-live="polite"
          className={`fixed left-4 right-4 sm:left-auto sm:right-5 max-w-[calc(100vw-2rem)] sm:max-w-md z-[80] inline-flex items-center gap-2.5 rounded-full bg-light-primary text-light-on-primary px-5 py-3 shadow-lg font-body text-label-md ${positionClass}`}
        >
          <span className="w-2 h-2 rounded-full bg-pastel-yellow" />
          <span>{message}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
