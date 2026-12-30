import { ADMIN_SECTIONS } from "@/lib/adminSections";

const STILL = "(min-width: 1024px), (prefers-reduced-motion: reduce)";

interface PageLocation {
  pathname: string;
  search: unknown;
}

const PAGES: ReadonlyArray<readonly string[]> = [
  ["/classrooms", "/join", "/dialogue"],
  ["/report"],
  ["/chat"],
  ["/t/"],
  ["/topics"],
];
const TEACHING = 3;

function searchValue(search: unknown, key: "view" | "tab"): unknown {
  if (typeof search !== "object" || search === null) return undefined;
  if (key === "view") return "view" in search ? search.view : undefined;
  return "tab" in search ? search.tab : undefined;
}

function rank({ pathname, search }: PageLocation): number | null {
  if (pathname.startsWith("/admin")) {
    const tab = searchValue(search, "tab") ?? "overview";
    return PAGES.length + ADMIN_SECTIONS.findIndex((section) => section.tab === tab);
  }
  if (pathname === "/classrooms" && searchValue(search, "view") === "teaching") return TEACHING;
  const page = PAGES.findIndex((prefixes) => prefixes.some((prefix) => pathname.startsWith(prefix)));
  return page < 0 ? null : page;
}

export function panTypes(from: PageLocation | undefined, to: PageLocation): string[] | false {
  const start = from ? rank(from) : null;
  const end = rank(to);
  if (start === null || end === null || start === end) return false;
  if (window.matchMedia?.(STILL).matches) return false;
  return [end > start ? "pan-forward" : "pan-back"];
}

export const PAGE_PAN = {
  types: ({ fromLocation, toLocation }: { fromLocation?: PageLocation; toLocation: PageLocation }) =>
    panTypes(fromLocation, toLocation),
};
