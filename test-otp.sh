#!/bin/bash

# WhatsApp OTP Testing Script for Lastminute Bakery
# Quick test for OTP endpoints

echo "🧪 WhatsApp OTP Testing Script"
echo "=============================="
echo ""

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# Check if server is running
echo -n "Checking if server is running... "
if ! curl -s http://localhost:3000/ > /dev/null 2>&1; then
  echo -e "${RED}✗ FAILED${NC}"
  echo "Please start the server: npm run dev"
  exit 1
fi
echo -e "${GREEN}✓ OK${NC}"
echo ""

# Test 1: Request OTP
echo -e "${BLUE}Test 1: Request OTP${NC}"
echo "POST http://localhost:3000/api/auth/otp/request"
echo "Body: {\"phoneNumber\":\"919876543210\"}"
echo ""

RESPONSE=$(curl -s -X POST http://localhost:3000/api/auth/otp/request \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber":"919876543210"}')

echo "Response:"
echo "$RESPONSE" | jq .
echo ""

# Extract OTP code
OTP_CODE=$(echo "$RESPONSE" | jq -r '.code // empty')

if [ -z "$OTP_CODE" ]; then
  echo -e "${RED}✗ Failed to get OTP code${NC}"
  echo "Response: $RESPONSE"
  exit 1
fi

echo -e "${GREEN}✓ OTP Generated: $OTP_CODE${NC}"
echo ""

# Test 2: Verify OTP
echo -e "${BLUE}Test 2: Verify OTP${NC}"
echo "POST http://localhost:3000/api/auth/otp/verify"
echo "Body: {\"phoneNumber\":\"919876543210\",\"otp\":\"$OTP_CODE\"}"
echo ""

VERIFY_RESPONSE=$(curl -s -X POST http://localhost:3000/api/auth/otp/verify \
  -H "Content-Type: application/json" \
  -d "{\"phoneNumber\":\"919876543210\",\"otp\":\"$OTP_CODE\"}")

echo "Response:"
echo "$VERIFY_RESPONSE" | jq .
echo ""

VERIFY_SUCCESS=$(echo "$VERIFY_RESPONSE" | jq -r '.success // false')

if [ "$VERIFY_SUCCESS" = "true" ]; then
  echo -e "${GREEN}✓ OTP Verified Successfully${NC}"
else
  echo -e "${RED}✗ OTP Verification Failed${NC}"
  exit 1
fi

echo ""
echo "=============================="
echo -e "${GREEN}🎉 All tests passed!${NC}"
echo ""
echo "Quick test results:"
echo "✅ OTP Request: OK"
echo "✅ OTP Verify: OK"
echo ""
echo "Next steps:"
echo "1. Check OTP_QUICK_REFERENCE.md for more tests"
echo "2. Test rate limiting (try 2nd request within 60 seconds)"
echo "3. Test wrong OTP (should fail)"
echo ""
