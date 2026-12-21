import {
  Activity,
  CircleDot,
  Flame,
  Footprints,
  Goal,
  Shield,
  Target,
  Timer,
  Trophy,
  Volleyball,
  Wind,
} from "lucide-react";
import type { SportId } from "@/lib/arena-types";

export function SportGlyph({
  sport,
  className = "h-4 w-4",
}: {
  sport: SportId | string;
  className?: string;
}) {
  const id = sport.toLowerCase() as SportId;
  switch (id) {
    case "volleyball": return <Volleyball className={className} aria-hidden="true" />;
    case "cricket": return <Target className={className} aria-hidden="true" />;
    case "football": return <Goal className={className} aria-hidden="true" />;
    case "kabaddi": return <Flame className={className} aria-hidden="true" />;
    case "athletics": return <Timer className={className} aria-hidden="true" />;
    case "basketball": return <CircleDot className={className} aria-hidden="true" />;
    case "hockey": return <Shield className={className} aria-hidden="true" />;
    case "tennis": return <Activity className={className} aria-hidden="true" />;
    case "badminton": return <Wind className={className} aria-hidden="true" />;
    case "running": return <Footprints className={className} aria-hidden="true" />;
    default: return <Trophy className={className} aria-hidden="true" />;
  }
}

export function LoadingSkeleton({ count = 1 }: { count?: number }) {
  return (
    <div className="mx-auto w-full max-w-[470px] space-y-5 px-3 py-5" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="animate-pulse border-b border-[var(--border)] pb-5">
          <div className="mb-3 flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-[var(--surface-elevated)]" />
            <div className="space-y-2">
              <div className="h-3 w-28 rounded bg-[var(--surface-elevated)]" />
              <div className="h-2.5 w-20 rounded bg-[var(--surface-elevated)]" />
            </div>
          </div>
          <div className="aspect-[4/5] w-full bg-[var(--surface-elevated)]" />
        </div>
      ))}
    </div>
  );
}
