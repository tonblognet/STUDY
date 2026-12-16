import Image from "next/image";
import Link from "next/link";
import { campusBySlug } from "@/lib/more-campuses";

export function CampusPreview({ slug }: { slug: string }) {
  const campus = campusBySlug.get(slug);
  if (!campus) return null;
  return (
    <Link
      className="university-view"
      prefetch={false}
      href={`/universities/${slug}`}
    >
      <Image
        fill
        src={`/campus/${campus.id}.jpg`}
        sizes="(max-width:767px) 100vw, 320px"
        alt={`${campus.title}. ${campus.caption}`}
      />
    </Link>
  );
}
