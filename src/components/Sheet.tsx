import { AnimatePresence, motion } from 'framer-motion';
import type { ReactNode } from 'react';

/** Bottom sheet used for swap picker, plate calculator, forms. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  return (
    <AnimatePresence>
      {open ? (
        <>
          <motion.div
            className="fixed inset-0 bg-black/60 z-40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className="fixed bottom-0 left-0 right-0 z-50 bg-raised border-t border-edge rounded-t-2xl max-h-[85vh] flex flex-col"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'tween', duration: 0.22, ease: 'easeOut' }}
          >
            <div className="flex items-center justify-between px-4 pt-4 pb-2 shrink-0">
              <h2 className="font-display font-semibold text-xl uppercase tracking-wide">{title}</h2>
              <button onClick={onClose} className="btn-ghost" aria-label="inchide">
                ✕
              </button>
            </div>
            <div className="overflow-y-auto px-4 pb-[calc(16px+var(--safe-bottom))]">{children}</div>
          </motion.div>
        </>
      ) : null}
    </AnimatePresence>
  );
}
