import Link from "next/link";

export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      prefetch={href === "/" ? undefined : false}
      className="text-muted-foreground hover:bg-muted hover:text-foreground rounded-lg px-2.5 py-1.5 transition-colors"
    >
      {children}
    </Link>
  );
}
