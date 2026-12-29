#!/bin/sh
# Any agent, any language, Zapier/Make "Webhook" step: one POST after each run.
curl -X POST "$SELF_URL/api/report" \
  -H "Authorization: Bearer $SELF_AGENT_KEY" -H "Content-Type: application/json" \
  -d '{"status":"ok","text":"published 1 article, indexed 3 pages"}'
