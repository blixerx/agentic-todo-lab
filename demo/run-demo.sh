#!/bin/bash

# Demo runner script for Agentic Todo Lab
# Usage: ./demo/run-demo.sh [v1|v2|v3|v4|all]

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Get the script directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_ROOT="$( cd "$SCRIPT_DIR/.." && pwd )"

cd "$PROJECT_ROOT"

# Function to run a demo
run_demo() {
  local version=$1
  echo -e "${BLUE}Running demo for ${version}...${NC}"
  node "demo/demo-${version}.js"
}

# Parse arguments
VERSION=${1:-"v1"}

case $VERSION in
  v1)
    run_demo "v1"
    ;;
  v2)
    run_demo "v2"
    ;;
  v3)
    run_demo "v3"
    ;;
  v4)
    run_demo "v4"
    ;;
  all)
    echo -e "${YELLOW}Running all demos...${NC}\n"
    run_demo "v1"
    echo -e "\n${YELLOW}Press Enter to continue to V2...${NC}"
    read
    run_demo "v2"
    echo -e "\n${YELLOW}Press Enter to continue to V3...${NC}"
    read
    run_demo "v3"
    echo -e "\n${YELLOW}Press Enter to continue to V4...${NC}"
    read
    run_demo "v4"
    echo -e "\n${GREEN}All demos complete!${NC}"
    ;;
  *)
    echo -e "${RED}Invalid version: $VERSION${NC}"
    echo "Usage: ./demo/run-demo.sh [v1|v2|v3|v4|all]"
    exit 1
    ;;
esac
