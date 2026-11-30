import Link from "next/link";
import { ShieldCheck } from "lucide-react";

import { cn } from "@/lib/cn";

/** The product mark: used in every shell so the identity is consistent. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-700 shadow-sm shadow-brand-700/40",
        className,
      )}
    >
      <ShieldCheck className="h-[18px] w-[18px] text-white" strokeWidth={2.25} />
    </span>
  );
}

export function BrandLink({
  href = "/",
  name = "FastAuth",
  onClick,
  className,
}: {
  href?: string;
  name?: string;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <Link href={href} onClick={onClick} className={cn("flex items-center gap-2.5", className)}>
      <BrandMark />
      <span className="text-[15px] font-semibold tracking-tight">{name}</span>
    </Link>
  );
}
