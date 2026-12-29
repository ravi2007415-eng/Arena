import { Suspense } from "react";
import { PlayerProfile } from "@/components/arena/People";

export default function Page() {
  return <Suspense><PlayerProfile /></Suspense>;
}
