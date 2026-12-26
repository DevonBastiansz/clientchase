import Image from "next/image";
import Link from "next/link";

export function BrandLogo({
  href = "/",
  variant = "nav",
}: {
  href?: string;
  variant?: "nav" | "stacked";
}) {
  const stacked = variant === "stacked";
  const lightSrc = stacked ? "/brand/logo.png" : "/brand/logo-nav.png";
  const darkSrc = stacked ? "/brand/logo-dark.png" : "/brand/logo-nav-dark.png";
  const width = stacked ? 168 : 176;
  const height = stacked ? 104 : 36;

  return (
    <Link href={href} className="inline-flex items-center" aria-label="ClientChase home">
      <Image
        src={lightSrc}
        alt="ClientChase"
        width={width}
        height={height}
        priority
        className={`brand-logo-light ${stacked ? "h-[104px] w-auto" : "h-9 w-auto"}`}
      />
      <Image
        src={darkSrc}
        alt=""
        width={width}
        height={height}
        aria-hidden="true"
        className={`brand-logo-dark ${stacked ? "h-[104px] w-auto" : "h-9 w-auto"}`}
      />
    </Link>
  );
}
