const THEME_SCRIPT_HASH = "sha256-SGUfWZwtoah07VUA6N+gSfHhw7gFX6F5is3q7Kk9mQg=";

const CSP_DIRECTIVES = {
  "default-src": "'self'",
  "script-src": `'self' '${THEME_SCRIPT_HASH}' 'wasm-unsafe-eval' blob:`,
  "style-src": "'self' 'unsafe-inline'",
  "img-src": "'self' data:",
  "font-src": "'self' data:",
  "connect-src": "'self' blob:",
  "worker-src": "'self' blob:",
  "object-src": "'none'",
  "base-uri": "'self'",
  "frame-ancestors": "'none'",
} as const;

type CspDirectives = Record<keyof typeof CSP_DIRECTIVES, string>;

function serializeCsp(directives: CspDirectives): string {
  return Object.entries(directives)
    .map(([name, value]) => `${name} ${value}`)
    .join("; ");
}

function securityHeadersOf(csp: string): {
  "Content-Security-Policy": string;
  "X-Content-Type-Options": string;
  "Referrer-Policy": string;
} {
  return {
    "Content-Security-Policy": csp,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
  };
}

export const SECURITY_HEADERS = securityHeadersOf(serializeCsp(CSP_DIRECTIVES));

export const LOCAL_DEV_SECURITY_HEADERS = securityHeadersOf(
  serializeCsp({
    ...CSP_DIRECTIVES,
    "script-src": CSP_DIRECTIVES["script-src"].replace(`'${THEME_SCRIPT_HASH}'`, "'unsafe-inline'"),
  }),
);
