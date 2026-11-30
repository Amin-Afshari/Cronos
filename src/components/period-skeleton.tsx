import { ClockSpinner } from "@/components/clock-spinner";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * One loading screen for day / week / month / year. Every page renders the
 * dial hero in the same slot, so the skeleton mirrors that rhythm.
 */
export function PeriodSkeleton({ cards = 2 }: { cards?: number }) {
  return (
    <div className="flex flex-col gap-8 py-8" aria-busy="true">
      <div className="mb-11 flex flex-col items-center gap-10 px-7">
        <div className="chrono-dial chrono-dial--compact grid place-items-center">
          <ClockSpinner size={104} showLabel />
        </div>
        <Skeleton className="h-7 w-44 rounded-none" />
      </div>
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-10 w-72 max-w-full" />
        <Skeleton className="h-8 w-56" />
      </div>
      {Array.from({ length: cards }, (_, i) => (
        <Skeleton
          // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton, never reordered
          key={i}
          className="h-56"
        />
      ))}
    </div>
  );
}
