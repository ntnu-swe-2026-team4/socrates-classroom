set -eu

: "${PW_BROWSER:?PW_BROWSER is required}"
: "${PW_DEPS_CACHE_DIR:?PW_DEPS_CACHE_DIR is required}"

apt_archives_dir="${PW_APT_ARCHIVES_DIR:-/var/cache/apt/archives}"
browser_cache_hit="${PW_BROWSER_CACHE_HIT:-false}"
deps_cache_hit="${PW_DEPS_CACHE_HIT:-false}"

shopt -s nullglob
cached_debs=("$PW_DEPS_CACHE_DIR"/*.deb)
shopt -u nullglob

if [ "$deps_cache_hit" = "true" ] && [ "${#cached_debs[@]}" -gt 0 ]; then
  echo "Installing ${#cached_debs[@]} cached Playwright system packages with dpkg"
  if sudo dpkg --auto-deconfigure --unpack "${cached_debs[@]}" && sudo dpkg --configure -a; then
    if [ "$browser_cache_hit" != "true" ]; then
      pnpm exec playwright install "$PW_BROWSER"
    fi
    exit 0
  fi
  echo "Cached Playwright system packages failed to install; falling back to install-deps" >&2
  browser_cache_hit=true
  sudo apt-get update
  sudo apt-get install -y --fix-broken
fi

sudo rm -f /etc/apt/apt.conf.d/docker-clean
sudo find "$apt_archives_dir" -maxdepth 1 -name '*.deb' -delete

if [ "$browser_cache_hit" = "true" ]; then
  pnpm exec playwright install-deps "$PW_BROWSER"
else
  pnpm exec playwright install --with-deps "$PW_BROWSER"
fi

mkdir -p "$PW_DEPS_CACHE_DIR"
find "$PW_DEPS_CACHE_DIR" -maxdepth 1 -name '*.deb' -delete
shopt -s nullglob
apt_debs=("$apt_archives_dir"/*.deb)
shopt -u nullglob

echo "Caching ${#apt_debs[@]} Playwright system packages in $PW_DEPS_CACHE_DIR"
if [ "${#apt_debs[@]}" -gt 0 ]; then
  cp "${apt_debs[@]}" "$PW_DEPS_CACHE_DIR/" || sudo cp "${apt_debs[@]}" "$PW_DEPS_CACHE_DIR/"
fi
