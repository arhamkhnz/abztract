import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { GeneratorValues } from "../_lib/dial-config";
import { createShareUrl, readGeneratorQuery } from "../_lib/url-state";

export function useGenerator() {
  const query = useSearchParams().toString();
  const lastQuery = useRef<string | null>(null);
  const [values, setValues] = useState<GeneratorValues | null>(null);

  useEffect(() => {
    // Navigation restores a complete snapshot. Only explicit editor actions derive new geometry.
    if (lastQuery.current === query) return;
    lastQuery.current = query;
    setValues(readGeneratorQuery(new URLSearchParams(query)));
  }, [query]);

  useEffect(() => {
    if (!values) return;

    const timeout = window.setTimeout(() => {
      if (new URLSearchParams(window.location.search).toString() !== query) return;
      const url = createShareUrl(window.location.href, values);
      const nextQuery = url.searchParams.toString();
      if (nextQuery === query) return;
      lastQuery.current = nextQuery;
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }, 180);

    return () => window.clearTimeout(timeout);
  }, [query, values]);

  return { values, setValues };
}
