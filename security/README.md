# FraudNet AI — Security Modules

Reusable, unit-tested defense-in-depth Python modules covering upload hardening, tamper detection, API/graph resource guards, AI prompt-injection isolation, and audit logging.

> **Integration Note:** These modules are implemented and tested in Python under `security/` (and invoked by `risk_engine` for request budget validation). The Node.js Express routes in `backend/` currently use their own lightweight CSV validation; see [docs/contracts_for_team.md](../docs/contracts_for_team.md) for wiring snippets into a Python API or gateway layer.

## Folder Structure

```text
security/
├── __init__.py           # Public exports
├── api_graph_guard.py    # ResourceLimits, SlidingWindowRateLimiter, EndpointAccessGuard
├── audit.py              # Append-only SHA-256 hash-chained JSONL AuditLogger
├── ingestion_guard.py    # Hardened CSV checks, formula neutralization & SHA-256 IntegrityManifest
└── prompt_guard.py       # Untrusted text isolation (<untrusted_data>) & AI non-override lock
```

## Controls

| Module | Protects Against | Key Symbols |
| :--- | :--- | :--- |
| [ingestion_guard.py](ingestion_guard.py) | Oversized/malformed CSVs, path traversal, disguised binaries (`PK`, `%PDF`, `\x00`), non-UTF-8, CSV formula injection (`=`, `+`, `-`, `@`), post-upload tampering | `validate_and_ingest_csv`, `IngestionPolicy`, `sanitize_csv_cell`, `IntegrityManifest`, `verify_upload_integrity` |
| [api_graph_guard.py](api_graph_guard.py) | Unbounded graph traversals / DoS, request floods, unauthorized endpoint access | `ResourceLimits`, `validate_graph_limits`, `validate_detection_request`, `SlidingWindowRateLimiter`, `EndpointAccessGuard` |
| [prompt_guard.py](prompt_guard.py) | Prompt injection via free-text memo/description fields, AI altering authoritative scores | `inspect_and_sanitize_text`, `build_isolated_ai_context`, `enforce_ai_non_override`, `PromptInjectionGuard` |
| [audit.py](audit.py) | Unlogged actions, secret leakage in logs, silent log tampering | `AuditLogger`, `AuditEventType`, `AuditTamperError` (`verify_chain()`) |

## Testing & Docs

```powershell
python -m pytest tests/test_security_api_prompt_and_audit.py tests/test_security_ingestion_and_integrity.py
```

Full security design and integration examples: [docs/methodology.md](../docs/methodology.md) and [docs/contracts_for_team.md](../docs/contracts_for_team.md).
