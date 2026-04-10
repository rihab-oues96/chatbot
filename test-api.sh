#!/bin/bash

# Create test account
EMAIL="test$(date +%s)@test.com"
USERNAME="testuser$(date +%s)"

echo "📝 Creating test account: $EMAIL"

SIGNUP=$(curl -s -X POST http://localhost:5000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"username\":\"$USERNAME\",\"password\":\"TestPass123!\"}")

echo "Signup response: $SIGNUP" | head -c 300
echo ""

TOKEN=$(echo $SIGNUP | grep -o '"token":"[^"]*' | cut -d'"' -f4)
USERID=$(echo $SIGNUP | grep -o '"_id":"[^"]*' | cut -d'"' -f4)

if [ -z "$TOKEN" ]; then
  echo "❌ Failed to get token"
  echo "Full response: $SIGNUP"
  exit 1
fi

echo "✅ Token received"

# Create chat
echo -e "\n📝 Creating test chat..."
CHAT=$(curl -s -X POST http://localhost:5000/api/chats \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"title":"Test Chat"}')

echo "Chat response: $(echo $CHAT | head -c 200)"

CHATID=$(echo $CHAT | grep -o '"_id":"[^"]*' | head -1 | cut -d'"' -f4)

if [ -z "$CHATID" ]; then
  echo "❌ Failed to get chat ID"
  echo "Full response: $CHAT"
  exit 1
fi

echo "✅ Chat ID: $CHATID"

# Send message
echo -e "\n📝 Sending test message..."
MSG=$(curl -s -X POST http://localhost:5000/api/messages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{\"chatId\":\"$CHATID\",\"content\":\"Hello, can you tell me about yourself?\"}")

echo "Message response:"
echo "$MSG" | head -c 1000
