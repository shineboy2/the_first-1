#!/bin/bash
set -e

# =============================================================================
# Build and Export Docker Images for Production
#
# Usage:
#   bash scripts/build_and_export_images.sh [OPTIONS]
#
# Options:
#   --all            Build and export everything (default if no flag given)
#   --req-backend    Request Network backend (API/Worker/Beat/Flower)
#   --req-admin      Request Network admin panel
#   --resp-backend   Response Network backend (API/Worker/Beat/Flower)
#   --resp-admin     Response Network admin panel
#   --no-cache       Force rebuild without Docker cache
#
# Examples:
#   bash scripts/build_and_export_images.sh --resp-admin
#   bash scripts/build_and_export_images.sh --req-admin --resp-admin
#   bash scripts/build_and_export_images.sh --all --no-cache
# =============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

OUTPUT_DIR="$PROJECT_ROOT/exports/docker_images"
mkdir -p "$OUTPUT_DIR"

# ---- Parse arguments ----
BUILD_REQ_BACKEND=false
BUILD_REQ_ADMIN=false
BUILD_RESP_BACKEND=false
BUILD_RESP_ADMIN=false
NO_CACHE=""

if [ $# -eq 0 ]; then
    # No args → build everything
    BUILD_REQ_BACKEND=true
    BUILD_REQ_ADMIN=true
    BUILD_RESP_BACKEND=true
    BUILD_RESP_ADMIN=true
fi

for arg in "$@"; do
    case $arg in
        --all)          BUILD_REQ_BACKEND=true; BUILD_REQ_ADMIN=true; BUILD_RESP_BACKEND=true; BUILD_RESP_ADMIN=true ;;
        --req-backend)  BUILD_REQ_BACKEND=true ;;
        --req-admin)    BUILD_REQ_ADMIN=true ;;
        --resp-backend) BUILD_RESP_BACKEND=true ;;
        --resp-admin)   BUILD_RESP_ADMIN=true ;;
        --no-cache)     NO_CACHE="--no-cache" ;;
        --help|-h)
            sed -n '/^# Usage/,/^# ===/p' "$0" | head -n -1
            exit 0
            ;;
        *)
            echo "❌ Unknown option: $arg"
            echo "   Run with --help to see usage."
            exit 1
            ;;
    esac
done

echo "============================================================"
echo "🚀 Building and Exporting Docker Images"
echo "============================================================"
echo "Project root: $PROJECT_ROOT"
echo "Export dir  : $OUTPUT_DIR"
echo ""
echo "Selected targets:"
[ "$BUILD_REQ_BACKEND"  = true ] && echo "  ✔ Request Network  — Backend"
[ "$BUILD_REQ_ADMIN"    = true ] && echo "  ✔ Request Network  — Admin Panel"
[ "$BUILD_RESP_BACKEND" = true ] && echo "  ✔ Response Network — Backend"
[ "$BUILD_RESP_ADMIN"   = true ] && echo "  ✔ Response Network — Admin Panel"
echo ""

# ---- Build & Export helper ----
build_and_export() {
    local LABEL="$1"         # human-readable name
    local COMPOSE_DIR="$2"   # directory containing docker-compose.yml
    local SERVICE="$3"       # docker compose service name to build
    local IMAGE="$4"         # image name:tag produced by that service
    local OUT_FILE="$5"      # output tar.gz filename (without path)

    echo "------------------------------------------------------------"
    echo "📦 Building: $LABEL"
    cd "$COMPOSE_DIR"
    docker compose -f docker-compose.yml build $NO_CACHE "$SERVICE"
    cd "$PROJECT_ROOT"

    echo "💾 Exporting: $LABEL → $OUT_FILE"
    docker save "$IMAGE" -o "$OUTPUT_DIR/$OUT_FILE.tar"
    gzip -f "$OUTPUT_DIR/$OUT_FILE.tar"
    echo "✅ Done: $OUTPUT_DIR/$OUT_FILE.tar.gz"
    echo ""
}

# ---- Run selected builds ----
[ "$BUILD_REQ_BACKEND"  = true ] && build_and_export \
    "Request Network Backend" \
    "$PROJECT_ROOT/request-network" \
    "api" \
    "request-network:latest" \
    "request-network-backend"

[ "$BUILD_REQ_ADMIN"    = true ] && build_and_export \
    "Request Network Admin Panel" \
    "$PROJECT_ROOT/request-network" \
    "admin-panel" \
    "request-network-admin-panel:latest" \
    "request-network-admin"

[ "$BUILD_RESP_BACKEND" = true ] && build_and_export \
    "Response Network Backend" \
    "$PROJECT_ROOT/response-network" \
    "api" \
    "response-network:latest" \
    "response-network-backend"

[ "$BUILD_RESP_ADMIN"   = true ] && build_and_export \
    "Response Network Admin Panel" \
    "$PROJECT_ROOT/response-network" \
    "admin-panel" \
    "response-network-admin-panel:latest" \
    "response-network-admin"

echo "============================================================"
echo "🎉 All selected images exported to: $OUTPUT_DIR"
echo ""
echo "To load on production server:"
echo "  docker load -i <file.tar.gz>"
echo "============================================================"

