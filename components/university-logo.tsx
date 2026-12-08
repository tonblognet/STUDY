"use client";

import { useCallback, useState } from "react";
import type { University } from "@/lib/data";

/** Логотип с сайта вуза; пока он не загрузился или его нет — две буквы названия. */
export function UniversityLogo({
  university,
  size = "md",
}: {
  university: Pick<University, "shortName" | "logoBackground" | "logoUrl">;
  size?: "sm" | "md" | "lg";
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // A cached image may finish before React hydrates and attaches onLoad.
  const imageRef = useCallback((node: HTMLImageElement | null) => {
    if (node?.complete && node.naturalWidth > 0) setLoaded(true);
  }, []);
  const letters = university.shortName.replace(/[^А-ЯA-Z]/g, "").slice(0, 2);
  const showImage = !failed && Boolean(university.logoUrl);

  return (
    <span
      className={`logo${size === "md" ? "" : ` logo--${size}`}`}
      style={
        showImage && loaded && university.logoBackground
          ? { backgroundColor: university.logoBackground }
          : undefined
      }
    >
      {(!loaded || !showImage) && (
        <span aria-hidden="true">
          {letters || university.shortName.slice(0, 2)}
        </span>
      )}
      {showImage && (
        // Official marks have different aspect ratios; a native img keeps
        // them intact without image transformations.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={imageRef}
          src={university.logoUrl}
          loading={size === "lg" ? "eager" : "lazy"}
          alt=""
          hidden={!loaded}
          onError={() => setFailed(true)}
          onLoad={() => setLoaded(true)}
        />
      )}
    </span>
  );
}
