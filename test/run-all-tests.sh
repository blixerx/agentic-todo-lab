#!/bin/bash

# Run all tests for the agentic-todos project
# This script runs unit tests and integration tests for all versions

set -e  # Exit on error

echo "=========================================="
echo "Running All Tests for Agentic Todo Lab"
echo "=========================================="
echo ""

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Track results
FAILED_TESTS=()
PASSED_TESTS=()

# Function to run a test and track results
run_test() {
    local test_name=$1
    local test_command=$2
    
    echo "=========================================="
    echo "Running: $test_name"
    echo "=========================================="
    
    if eval "$test_command"; then
        echo -e "${GREEN}✓ $test_name PASSED${NC}"
        PASSED_TESTS+=("$test_name")
    else
        echo -e "${RED}✗ $test_name FAILED${NC}"
        FAILED_TESTS+=("$test_name")
    fi
    echo ""
}

# Run shared package tests
run_test "Shared Packages Tests" "pnpm test"

# Run v1 tests
run_test "V1 Manual Agent Tests" "pnpm test:v1"

# Run v2 tests
run_test "V2 LangChain Agent Tests" "pnpm test:v2"

# Run v3 tests
run_test "V3 LangGraph Agent Tests" "pnpm test:v3"

# Run v4 tests
run_test "V4 LangGraph Planner Agent Tests" "pnpm test:v4"

# Print summary
echo "=========================================="
echo "Test Summary"
echo "=========================================="
echo ""

if [ ${#PASSED_TESTS[@]} -gt 0 ]; then
    echo -e "${GREEN}Passed Tests (${#PASSED_TESTS[@]}):${NC}"
    for test in "${PASSED_TESTS[@]}"; do
        echo -e "  ${GREEN}✓${NC} $test"
    done
    echo ""
fi

if [ ${#FAILED_TESTS[@]} -gt 0 ]; then
    echo -e "${RED}Failed Tests (${#FAILED_TESTS[@]}):${NC}"
    for test in "${FAILED_TESTS[@]}"; do
        echo -e "  ${RED}✗${NC} $test"
    done
    echo ""
    exit 1
else
    echo -e "${GREEN}All tests passed!${NC}"
    exit 0
fi
