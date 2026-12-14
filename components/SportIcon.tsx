import {
  Circle,
  CircleDot,
  Footprints,
  LayoutGrid,
  Shield,
  Target,
  Trophy,
  Volleyball,
} from "lucide-react";
import type { SportType } from "@/lib/types";

export function SportIcon({
  sport,
  className = "h-4 w-4",
}: {
  sport: SportType | "All";
  className?: string;
}) {
  switch (sport) {
    case "All":
      return <LayoutGrid className={className} strokeWidth={2.2} />;
    case "Volleyball":
      return <Volleyball className={className} strokeWidth={2.2} />;
    case "Cricket":
      return <Target className={className} strokeWidth={2.2} />;
    case "Football":
      return <CircleDot className={className} strokeWidth={2.2} />;
    case "Kabaddi":
      return <Shield className={className} strokeWidth={2.2} />;
    case "Athletics":
      return <Footprints className={className} strokeWidth={2.2} />;
    case "Basketball":
      return <Circle className={className} strokeWidth={2.2} />;
    case "Other":
    default:
      return <Trophy className={className} strokeWidth={2.2} />;
  }
}
