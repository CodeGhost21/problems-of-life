#!/bin/bash
# Installs gVisor's runsc as a Docker runtime on a GitHub-hosted Ubuntu runner, so answers run in a
# user-space kernel instead of directly on the host's (verify.yml, docs/answer-protocol.md 4.2).
# Fails loudly: the verify job must not fall back to plain containers without saying so.
#
# One release is pinned, and its download is checked against the sums written here, never against a sum
# fetched from the same place. Since 2026-08-31 a release is one tarball for each architecture: runsc, the
# containerd shim, and gvisor-bin/, which runsc needs next to itself (gvisor.dev/docs/user_guide/install).
# To move to a newer release:
#   1. List the releases: curl -s 'https://storage.googleapis.com/gvisor?prefix=releases/release/2026&delimiter=/'
#      Take the newest point release, YYYYMMDD.N: the plain YYYYMMDD folder is rewritten by each one.
#   2. Copy the sums from .../releases/release/<release>/{x86_64,aarch64}/gvisor.tar.zstd.sha512 below.
#   3. Set RELEASE, and run verify.yml once by hand to see it pass.
set -euo pipefail
RELEASE=20261207.4
case "$(uname -m)" in
  x86_64) arch=x86_64 sum=f28c69c5312596b0fcb828158cb95476b58178b0062372f0c0ac3081bb2597316d2341ff2659fcc2c01f89c4d9dfde2e667ca8624af903c25f79fcb8bd2c4bf8 ;;
  aarch64) arch=aarch64 sum=f614efefc88fae5f1cf120dc1889df470b2b703a33adc2a5846d29a41d9b6ead39fe56791250b133fb5a9bcda1749d3f22dfd82d91c11b0cd3d10bb7fd26b984 ;;
  *) echo "gVisor: no pinned build for $(uname -m)." >&2; exit 1 ;;
esac
dir=$(mktemp -d)
cd "$dir"
curl -fsSL --retry 3 -o gvisor.tar.zstd "https://storage.googleapis.com/gvisor/releases/release/$RELEASE/$arch/gvisor.tar.zstd"
echo "$sum  gvisor.tar.zstd" | sha512sum --check --strict -
sudo tar --zstd -xf gvisor.tar.zstd --no-same-owner -C /usr/local/bin
for f in runsc containerd-shim-runsc-v1; do
  [ -x "/usr/local/bin/$f" ] || { echo "gVisor: the $RELEASE tarball has no $f." >&2; exit 1; }
done
sudo /usr/local/bin/runsc install
sudo systemctl restart docker
docker info --format '{{json .Runtimes}}' | grep -q runsc
echo "gVisor $(runsc --version | head -1) is ready"
