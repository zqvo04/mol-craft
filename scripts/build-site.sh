#!/usr/bin/env bash
# 공개할 파일만 _site에 모은다. 문서·테스트·내부 자료가 서비스 주소로 나가지 않게 하는 목록이다.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf _site
mkdir _site
cp -r index.html about.html offline.html service-worker.js manifest.webmanifest icons src vendor _site/
