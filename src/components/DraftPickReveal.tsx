import { motion, AnimatePresence } from "framer-motion";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { CheckCircle2 } from "lucide-react";

interface DraftPickRevealProps {
  open: boolean;
  playerName: string;
  captainName: string;
  captainColor: string;
  onClose: () => void;
}

export function DraftPickReveal({ open, playerName, captainName, captainColor, onClose }: DraftPickRevealProps) {
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-md border-none bg-transparent shadow-none [&>button]:hidden">
        <DialogTitle className="sr-only">Pick revealed</DialogTitle>
        <DialogDescription className="sr-only">{captainName} drafted {playerName}</DialogDescription>
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ scale: 0.5, opacity: 0, rotateY: 90 }}
              animate={{ scale: 1, opacity: 1, rotateY: 0 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: "spring", damping: 15, stiffness: 200 }}
              className="relative rounded-2xl border-2 bg-card p-8 text-center shadow-2xl overflow-hidden"
              style={{ borderColor: captainColor }}
            >
              {/* Background glow */}
              <div
                className="absolute inset-0 opacity-10"
                style={{ background: `radial-gradient(circle at center, ${captainColor}, transparent 70%)` }}
              />

              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.2, type: "spring", stiffness: 300 }}
                className="relative z-10"
              >
                <CheckCircle2 className="w-16 h-16 mx-auto mb-4" style={{ color: captainColor }} />
              </motion.div>

              <motion.p
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="relative z-10 text-sm font-medium text-muted-foreground mb-2"
              >
                <span className="inline-block w-3 h-3 rounded-full mr-2 align-middle" style={{ backgroundColor: captainColor }} />
                {captainName} drafted
              </motion.p>

              <motion.p
                initial={{ y: 30, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.5 }}
                className="relative z-10 text-3xl md:text-4xl font-bold"
                style={{ fontFamily: 'Space Grotesk, sans-serif' }}
              >
                {playerName}
              </motion.p>

              <motion.div
                initial={{ width: 0 }}
                animate={{ width: "100%" }}
                transition={{ delay: 0.7, duration: 1.0 }}
                className="h-1 rounded-full mt-6 mx-auto"
                style={{ backgroundColor: captainColor }}
                onAnimationComplete={onClose}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}
