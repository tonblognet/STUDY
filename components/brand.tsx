import Link from "next/link";

export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Поступай — на главную">
      <span className="brand__word">Поступай</span>
    </Link>
  );
}
