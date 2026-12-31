"use client";

import { useRouter } from "next/navigation";
import { useContext, useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { FilterActions } from "@/components/filter-form";
import { Icon } from "@/components/icon";
import {
  exactLocation,
  locationChoices,
  locationKey,
} from "@/lib/catalog/locations";
import { collegeSuggestionHref } from "@/lib/colleges/navigation";
import type { Suggestion } from "@/lib/catalog/suggestions";

type Places = {
  cities: string[];
  regions: string[];
  city: string;
  region: string;
};

type Props = {
  scope?: "programs" | "universities" | "colleges";
  defaultValue?: string;
  label?: string;
  placeholder?: string;
};

type Option = Suggestion | ReturnType<typeof locationChoices>[number];

export function LocationInput(props: Places) {
  return (
    <CatalogInput
      places={props}
      label="Город или регион"
      placeholder="Город или регион"
      defaultValue={props.city || props.region}
    />
  );
}

export function CatalogInput({
  scope = "programs",
  defaultValue = "",
  label = "Программа, код направления или вуз",
  placeholder = "Направление или вуз",
  places,
}: Props & { places?: Places }) {
  const router = useRouter();
  const filters = useContext(FilterActions);
  const pausedSearch = useRef(false);
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const [suggestions, setSuggestions] = useState<{
    term: string;
    items: Suggestion[];
  }>();
  const value = draft ?? defaultValue;
  const term = value.trim();
  const remote = !places && open && term.length >= 2 && term.length <= 120;
  if (draft === defaultValue || (!open && draft?.trim() === defaultValue))
    setDraft(null);

  function close() {
    setOpen(false);
    setHighlight(-1);
  }

  useEffect(() => {
    function restore() {
      pausedSearch.current = false;
      setDraft(null);
      close();
    }
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  useEffect(() => {
    if (!remote) return;
    const request = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: term, scope });
        const response = await fetch(`/api/catalog/suggest?${params}`, {
          signal: request.signal,
        });
        if (!response.ok) return;
        const items: Suggestion[] = await response.json();
        if (!request.signal.aborted) setSuggestions({ term, items });
      } catch {
        // A slow or unavailable suggestion service must not block form search.
      }
    }, 140);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [term, scope, remote]);

  const options = places
    ? locationChoices(term, places.cities, places.regions)
    : suggestions?.term === term
      ? suggestions.items
      : [];
  const expanded = open && options.length > 0;
  const region =
    places &&
    (places.regions.some((name) => locationKey(name) === locationKey(term)) ||
      (!places.city && term === places.region));
  const name = places ? (region ? "region" : "city") : "q";

  function apply(text: string | null) {
    // Both GET forms and FilterForm read the new value and field name synchronously.
    pausedSearch.current = false;
    flushSync(() => {
      setDraft(text);
      close();
    });
    if (places && filters) filters.submit();
    else input.current?.form?.requestSubmit();
  }

  function finishPlace(cancel = false) {
    const exact =
      !cancel && draft !== null && places
        ? exactLocation(term, places.cities, places.regions)
        : undefined;
    // Discard incomplete prefixes. A pending text query still needs to run
    // against the previous location if the user cancelled the edit.
    if (exact || pausedSearch.current) apply(exact ?? null);
    else {
      close();
      setDraft(null);
    }
  }

  function choose(item: Option) {
    if ("slug" in item) {
      filters?.cancelSearch();
      close();
      const form = input.current?.form;
      router.push(
        item.kind === "Колледж"
          ? collegeSuggestionHref(item, form ? new FormData(form) : undefined)
          : "/universities/" + encodeURIComponent(item.slug),
      );
    } else apply(item.kind === "Направление" ? item.query : item.label);
  }

  return (
    <div className={places ? "discovery discovery--place" : "discovery"}>
      {places && <Icon name="pin" />}
      {places?.city && places.region && draft === null && (
        <input type="hidden" name="region" value={places.region} />
      )}
      <input
        ref={input}
        type="text"
        role="combobox"
        className="search__input"
        name={name}
        inputMode="search"
        value={value}
        maxLength={scope === "colleges" ? 160 : 120}
        placeholder={placeholder}
        aria-label={label}
        aria-expanded={expanded}
        aria-controls={expanded ? listId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={
          expanded && options[highlight] ? `${listId}-${highlight}` : undefined
        }
        autoComplete="off"
        enterKeyHint="search"
        onFocus={() => setOpen(true)}
        onBlur={() => {
          if (places && open) finishPlace();
          else close();
        }}
        onChange={(event) => {
          const text = event.currentTarget.value;
          if (places) {
            event.stopPropagation();
            if (!text) return apply("");
            if (filters?.cancelSearch()) pausedSearch.current = true;
          }
          setDraft(text);
          setOpen(true);
          setHighlight(-1);
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Escape") {
            if (expanded) event.preventDefault();
            if (places) finishPlace(true);
            else close();
          } else if (event.key === "Enter") {
            const option =
              options[highlight] ??
              (places && expanded ? options[0] : undefined);
            if (expanded && option) {
              event.preventDefault();
              choose(option);
            } else if (places && open) {
              event.preventDefault();
              finishPlace();
            } else close();
          } else if (
            options.length &&
            (event.key === "ArrowDown" || event.key === "ArrowUp")
          ) {
            event.preventDefault();
            const next =
              event.key === "ArrowDown"
                ? (highlight + 1) % options.length
                : highlight <= 0
                  ? options.length - 1
                  : highlight - 1;
            setOpen(true);
            setHighlight(next);
            document
              .getElementById(`${listId}-${next}`)
              ?.scrollIntoView({ block: "nearest" });
          }
        }}
      />
      {value && (
        <button
          type="button"
          className="discovery__clear"
          aria-label={places ? "Убрать место" : "Очистить запрос"}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            input.current?.focus();
            if (places || filters) apply("");
            else setDraft("");
          }}
        >
          <Icon name="close" />
        </button>
      )}
      {expanded && (
        <ul
          className="discovery__list"
          role="listbox"
          id={listId}
          aria-label={label}
        >
          {options.map((item, index) => (
            <li
              className="discovery__option"
              id={`${listId}-${index}`}
              role="option"
              aria-selected={highlight === index}
              key={`${item.kind}-${"slug" in item ? item.slug : item.kind === "Направление" ? item.query : item.label}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(item)}
            >
              <span>{item.label}</span>
              <span className="discovery__detail">
                {item.kind}
                {"detail" in item && item.detail ? ` · ${item.detail}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
