# Project TODO (roadmap)

Status legend:
- [ ] not started
- [x] completed
- [-] deferred / reconsider later

Keep this file focused on *actionable* next steps. When a task is finished, move it to the Completed section (do NOT delete so we preserve historical context). If a task migrates into README (public roadmap) ensure no duplication lingers here.

---
## ✅ Completed (recent)
- [x] Fix duplicate version segment in message paths
- [x] Add regression test ensuring a single version segment
- [x] Enrich `HTTPError` with Graph error details (message/type/code/subcode/fbtrace_id)
- [x] Implement `diagnoseWhatsAppPathError` helper (code 2500 path hints)
- [x] Add troubleshooting section & local install/import guidance to README
- [x] Implement rate limit header parsing & retry/backoff integration
- [x] Media upload & download (binary + id-based send)
- [x] Webhook signature verify + dispatcher (on/off/once/*)
- [x] Coverage gating script & CI matrix

---
## 🟢 NOW (high-priority next up)
- [ ] Create streamlined architecture diagram (replace older Mermaid attempt)
- [ ] Prune duplicated / outdated roadmap bullets in README
- [ ] Add example: webhook server (Express or Fastify) with verification + dispatcher
- [ ] Add example: media upload + send + download round trip
- [ ] Add example: diagnostics usage when encountering Graph code 2500
- [ ] Generate API reference (Typedoc or tsx script) & link from README

---
## ✉️ Messaging Enhancements
- [ ] Template message sending (components: header/body/buttons)
- [ ] Interactive messages: quick reply buttons
- [ ] Interactive messages: list messages
- [ ] Product & product list messages (if in scope)
- [ ] Location sharing send API
- [ ] Contacts & reactions send APIs
- [ ] Convenience wrapper for replying to a specific message ID (context)

---
## 📥 Inbound Webhook Parsing
- [ ] Add parsing for interactive reply payloads
- [ ] Add parsing for location & contacts inbound types
- [ ] Add parsing for reactions & system status events
- [ ] Provide discriminated union types for all inbound messages
- [ ] Add guard tests for new inbound event variants
- [ ] Middleware helpers (Express, Fastify, Hono) for signature verify + body parse

---
## 🛠 Diagnostics & Error Experience
- [ ] Consolidated `diagnoseError` that wraps `HTTPError` + heuristics (extensible registry)
- [ ] Automatic suggestion when unknown path components appear in Graph errors (surface hint in error message)
- [ ] Enrich rate limit errors with bucket + reset epoch if present
- [ ] Distinguish network vs timeout vs abort with more specific subclasses / codes

---
## 🔄 Reliability & Resilience
- [ ] Pluggable fetch adapter (Node default / undici / Cloudflare / edge)
- [ ] Circuit breaker or adaptive backoff after consecutive 5xx responses
- [ ] Idempotency key support (caller-supplied header for safe retries)
- [ ] Optional jitter strategy selection (full, equal, decorrelated)
- [ ] Abortable streaming media download with progress callbacks

---
## ⚡ Performance
- [ ] Stream media download to file descriptor (avoid buffering whole payload)
- [ ] (Optional) in-memory LRU cache for recently downloaded media metadata

---
## 🧪 Testing & Quality
- [ ] Integration test harness (opt-in via env) hitting real Graph sandbox
- [ ] Fuzz / property tests for type guards (e.g. inbound payload variants)
- [ ] Snapshot tests for error formatting / diagnostic output
- [ ] Increase coverage thresholds after new features land
- [ ] Test pluggable fetch adapters (mock & real scenario)

---
## 🧰 Tooling & Developer Experience
- [ ] Add Type-level API surface tests (tsd or expect-type) to lock exported types
- [ ] Add pre-commit hooks (lint, typecheck, tests for changed files)
- [ ] Biome config: document rationale & how to extend rules
- [ ] Add script to verify export map consistency (ESM/CJS/types)
- [ ] `npm pack` artifact inspection script (assert no stray sources, only dist + license/readme)

---
## 📦 Release & Distribution
- [ ] Add semantic-release or Changesets workflow (auto version + CHANGELOG)
- [ ] NPM provenance / supply chain attestations (if supported in environment)
- [ ] Pre-publish size audit (fail if bundle unexpectedly grows beyond threshold)

---
## 🔐 Security
- [ ] Constant-time compare audit for signature verification (confirm non-short-circuit)
- [ ] Threat model doc for webhook endpoint (replay, timing, body tampering)
- [ ] Optional body size limit & early rejection in signature middleware
- [ ] Avoid logging secrets / tokens (audit logger pattern)

---
## 📚 Documentation
- [ ] Expand troubleshooting with additional common WhatsApp error codes (e.g. 131000 / 131030)
- [ ] FAQ section (rate limits, environment setup, business vs phone number ID)
- [ ] Add table mapping error classes to HTTP statuses & recoverability guidance
- [ ] Provide migration notes section (future breaking changes planning template)

---
## ❓ Open Questions / Design Decisions Pending
- [ ] Support multi phone-number (multi-sender) usage through a single client vs multiple instances?
- [ ] Should template & interactive message APIs be separate modules or part of MessagesModule?
- [ ] Provide optional runtime validation against WhatsApp Cloud schema via JSON schema / Zod?
- [ ] Should we attempt automatic differentiation of business vs phone number ID on init? (Extra network call trade-off)

---
## 🧹 Technical Debt
- [ ] Consolidate path construction utilities (single source for versioned base URL + phone path)
- [ ] Revisit error classification fallback (currently coarse in some network edge cases)
- [ ] Normalize internal logging / debug traces behind a verbosity flag
- [ ] Replace ad-hoc type guard patterns with a shared assertion utilities file

---
## � Nice to Have / Stretch
- [ ] CLI helper (send test message, validate webhook signature locally)
- [ ] Rate limit adaptive smoothing (token bucket local model)
- [ ] Built-in mock server (simulate Graph responses for offline dev)
- [ ] Telemetry hooks (timings, retry counts) pluggable interface

---
## Maintenance Notes
When adding new tasks:
1. Prefer precise, testable phrasing ("Add X" vs "Improve X").
2. Group tasks—avoid single giant mixed bucket.
3. If a task spans categories, list primary here and cross-link in README only if user-facing.

When removing tasks:
- Move to Completed (with [x]) unless intentionally abandoned (mark with [-] and rationale).

---
## Review Cadence
- Quick triage: every PR touching public API should scan NOW + Messaging + Diagnostics
- Monthly: groom backlog (promote aging tasks or close stale)
- Pre-release: ensure Release & Security sections have no unchecked critical items.
