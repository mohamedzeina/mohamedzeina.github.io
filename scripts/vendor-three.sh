#!/bin/sh
# Rebuild js/vendor/three-<version>.min.js: only the Three.js parts js/flight3d.js
# imports, in one file. Needed only to change version or add an import, so the
# site itself still has no build step:
#   sh scripts/vendor-three.sh
set -e
VERSION=0.188.0
root=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"
npm init -y >/dev/null
npm install --silent --no-audit --no-fund "three@$VERSION" esbuild@0.28.2
cat > entry.js <<'JS'
export {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Vector3, Vector4, Group, Mesh,
  BufferGeometry, BufferAttribute, BoxGeometry, CylinderGeometry, SphereGeometry, CircleGeometry, TorusGeometry,
  ShaderMaterial, MeshStandardMaterial, MeshBasicMaterial, LineBasicMaterial, LineSegments,
  HemisphereLight, DirectionalLight, DoubleSide,
} from 'three';
export { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
JS
npx esbuild entry.js --bundle --minify --format=esm --legal-comments=inline \
  --banner:js="/* Three.js $VERSION, MIT License, Copyright 2010-2026 Three.js Authors. Built by scripts/vendor-three.sh */" \
  --outfile=three.js --log-level=warning
mkdir -p "$root/js/vendor"
rm -f "$root"/js/vendor/three-*.min.js
cp three.js "$root/js/vendor/three-$VERSION.min.js"
