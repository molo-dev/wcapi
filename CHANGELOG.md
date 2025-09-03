# Changelog

## 0.1.0 (2025-09-02)

### Added
- Core WhatsApp Cloud API client with retry, timeout, rate limit handling.
- Messages module (text, image/document by media ID).
- Media module (upload multipart, download metadata+binary).
- Webhook utilities: challenge verification, HMAC signature validation, event parsing, dispatcher.
- Error hierarchy + type guard utilities.
- Runtime validation guards for outbound payloads & webhook events.
- Comprehensive test coverage for messaging, media, retry/timeout, rate limit parsing, webhook positive & negative cases, error guards.

### Internal
- Modular architecture prepared for future message types & validation enhancements.

### Pending
- Advanced message types (templates, interactive, etc.).
- Additional guard refinement & extended event model.
