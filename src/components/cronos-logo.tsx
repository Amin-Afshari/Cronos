import { cn } from "@/lib/utils";

interface CronosLogoProps {
  size?: number;
  className?: string;
  priority?: boolean;
}

/** Brand mark, masked from the SVG so it inherits the current text colour. */
export function CronosLogo({ size = 48, className }: CronosLogoProps) {
  return (
    <span
      role="img"
      aria-label="Cronos"
      className={cn("inline-block shrink-0 bg-current select-none", className)}
      style={{
        width: size,
        height: size,
        WebkitMaskImage: "url(/cronos-logo.svg)",
        maskImage: "url(/cronos-logo.svg)",
        WebkitMaskSize: "contain",
        maskSize: "contain",
        WebkitMaskRepeat: "no-repeat",
        maskRepeat: "no-repeat",
        WebkitMaskPosition: "center",
        maskPosition: "center",
      }}
    />
  );
}
