"""Tamper-evident structured audit logging for FraudNet AI.

Records the four required security and compliance event categories:
1. ``upload`` — CSV upload metadata, SHA-256 digest, accepted/rejected row counts.
2. ``blocked_request`` — Rejected files, auth failures, rate limits, graph budget blocks,
   prompt-injection attempts, and blocked AI override attempts.
3. ``integrity_failure`` — SHA-256 mismatches or modified uploaded files.
4. ``investigation_action`` — Analyst/investigator review actions (view, escalate,
   dismiss false positive, add note, export).

Each record is hash-chained (``prev_hash`` -> ``entry_hash``) in append-only JSONL
so any modification or deletion of historical audit entries is detectable.
"""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
import hashlib
import hmac
import json
from pathlib import Path
import re
from threading import Lock
from typing import Any, Mapping
import uuid


_CONTROL_CHAR_RE = re.compile(r"[\x00-\x1f\x7f]")
_SENSITIVE_KEY_TOKENS = ("token", "secret", "password", "api_key", "authorization", "key")


class AuditEventType(str, Enum):
    """Supported audit event categories."""

    UPLOAD = "upload"
    BLOCKED_REQUEST = "blocked_request"
    INTEGRITY_FAILURE = "integrity_failure"
    INVESTIGATION_ACTION = "investigation_action"


class AuditTamperError(ValueError):
    """Raised when hash-chain verification detects altered or corrupted audit logs."""


def _sanitize_scalar(value: Any, max_len: int = 500) -> Any:
    """Strip control characters to prevent log injection and bound string length."""
    if isinstance(value, str):
        cleaned = _CONTROL_CHAR_RE.sub(" ", value).strip()
        if len(cleaned) > max_len:
            return cleaned[:max_len] + "...[truncated]"
        return cleaned
    if isinstance(value, dict):
        return _redact_and_sanitize_dict(value)
    if isinstance(value, (list, tuple)):
        return [_sanitize_scalar(v, max_len=max_len) for v in list(value)[:100]]
    return value


def _redact_and_sanitize_dict(data: Mapping[str, Any]) -> dict[str, Any]:
    """Redact potential secret keys and sanitize all log values."""
    out: dict[str, Any] = {}
    for k, v in data.items():
        key_str = _CONTROL_CHAR_RE.sub("", str(k)).strip()
        key_lower = key_str.lower()
        if any(tok in key_lower for tok in _SENSITIVE_KEY_TOKENS):
            out[key_str] = "[REDACTED]"
        else:
            out[key_str] = _sanitize_scalar(v)
    return out


def _compute_entry_hash(payload_without_entry_hash: Mapping[str, Any]) -> str:
    canonical = json.dumps(payload_without_entry_hash, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


class AuditLogger:
    """Thread-safe, hash-chained JSONL + in-memory security audit logger."""

    GENESIS_HASH = "0" * 64

    def __init__(self, log_path: str | Path | None = None) -> None:
        self.log_path = Path(log_path) if log_path is not None else None
        self._lock = Lock()
        self._events: list[dict[str, Any]] = []
        self._last_hash: str = self.GENESIS_HASH

        if self.log_path is not None:
            self.log_path.parent.mkdir(parents=True, exist_ok=True)
            if self.log_path.exists():
                self._load_existing()

    def _load_existing(self) -> None:
        assert self.log_path is not None
        lines = self.log_path.read_text(encoding="utf-8").splitlines()
        for line in lines:
            if not line.strip():
                continue
            entry = json.loads(line)
            self._events.append(entry)
            self._last_hash = str(entry.get("entry_hash", self.GENESIS_HASH))

    def log_event(
        self,
        event_type: AuditEventType | str,
        *,
        actor: str = "system",
        outcome: str = "recorded",
        details: Mapping[str, Any] | None = None,
    ) -> dict[str, Any]:
        """Append a sanitized, hash-chained audit record."""
        ev_type = (
            event_type.value if isinstance(event_type, AuditEventType) else str(event_type).strip()
        )
        if ev_type not in {e.value for e in AuditEventType}:
            raise ValueError(f"Unsupported audit event_type: {ev_type!r}")

        with self._lock:
            core_payload = {
                "event_id": str(uuid.uuid4()),
                "timestamp_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ"),
                "event_type": ev_type,
                "actor": _sanitize_scalar(str(actor), max_len=120),
                "outcome": _sanitize_scalar(str(outcome), max_len=80),
                "details": _redact_and_sanitize_dict(details or {}),
                "prev_hash": self._last_hash,
            }
            entry_hash = _compute_entry_hash(core_payload)
            entry = dict(core_payload)
            entry["entry_hash"] = entry_hash

            if self.log_path is not None:
                with self.log_path.open("a", encoding="utf-8") as fh:
                    fh.write(json.dumps(entry, sort_keys=True) + "\n")

            self._events.append(entry)
            self._last_hash = entry_hash
            return dict(entry)

    def record_upload(
        self,
        *,
        upload_id: str,
        filename: str,
        sha256: str,
        byte_size: int,
        accepted_rows: int,
        rejected_rows: int,
        actor: str = "api_client",
        status: str = "accepted",
    ) -> dict[str, Any]:
        """Record a CSV ingestion upload event."""
        return self.log_event(
            AuditEventType.UPLOAD,
            actor=actor,
            outcome=status,
            details={
                "upload_id": upload_id,
                "filename": filename,
                "sha256": sha256,
                "byte_size": int(byte_size),
                "accepted_rows": int(accepted_rows),
                "rejected_rows": int(rejected_rows),
            },
        )

    def record_blocked_request(
        self,
        *,
        stage: str,
        reason: str,
        actor: str = "api_client",
        details: Mapping[str, Any] | None = None,
    ) -> dict[str, Any]:
        """Record a blocked request (oversized, invalid file, auth, rate limit, injection)."""
        payload = {"stage": stage, "reason": reason}
        if details:
            payload.update(dict(details))
        return self.log_event(
            AuditEventType.BLOCKED_REQUEST,
            actor=actor,
            outcome="blocked",
            details=payload,
        )

    def record_integrity_failure(
        self,
        *,
        upload_id: str,
        filename: str,
        expected_sha256: str,
        actual_sha256: str,
        reason: str = "sha256_mismatch",
        actor: str = "integrity_verifier",
    ) -> dict[str, Any]:
        """Record a SHA-256 tamper or integrity verification failure."""
        return self.log_event(
            AuditEventType.INTEGRITY_FAILURE,
            actor=actor,
            outcome="integrity_failure",
            details={
                "upload_id": upload_id,
                "filename": filename,
                "expected_sha256": expected_sha256,
                "actual_sha256": actual_sha256,
                "reason": reason,
            },
        )

    def record_investigation_action(
        self,
        *,
        actor: str,
        target_type: str,
        target_id: str,
        action: str,
        risk_band: str | None = None,
        note: str = "",
        supporting_transaction_ids: list[str] | None = None,
    ) -> dict[str, Any]:
        """Record an investigator workflow action (view, escalate, dismiss, note, export)."""
        allowed_actions = {
            "viewed",
            "escalated",
            "dismissed_false_positive",
            "note_added",
            "exported",
            "detection_run",
        }
        action_norm = str(action).strip().lower()
        if action_norm not in allowed_actions:
            raise ValueError(
                f"Invalid investigation action {action!r}; expected one of {sorted(allowed_actions)}"
            )
        return self.log_event(
            AuditEventType.INVESTIGATION_ACTION,
            actor=actor,
            outcome=action_norm,
            details={
                "target_type": target_type,
                "target_id": target_id,
                "action": action_norm,
                "risk_band": risk_band,
                "note": note,
                "supporting_transaction_ids": list(supporting_transaction_ids or [])[:50],
            },
        )

    def query_events(
        self,
        *,
        event_type: AuditEventType | str | None = None,
        limit: int = 100,
    ) -> list[dict[str, Any]]:
        """Return recent audit events filtered optionally by event_type."""
        target_type = (
            event_type.value if isinstance(event_type, AuditEventType) else event_type
        )
        with self._lock:
            rows = (
                [e for e in self._events if e["event_type"] == target_type]
                if target_type is not None
                else list(self._events)
            )
            return [dict(r) for r in rows[-max(1, int(limit)) :]]

    def verify_chain(self) -> bool:
        """Verify cryptographic hash-chain integrity across all audit entries."""
        with self._lock:
            if self.log_path is not None and self.log_path.exists():
                entries = [
                    json.loads(line)
                    for line in self.log_path.read_text(encoding="utf-8").splitlines()
                    if line.strip()
                ]
            else:
                entries = list(self._events)

            expected_prev = self.GENESIS_HASH
            for idx, entry in enumerate(entries):
                actual_prev = str(entry.get("prev_hash", ""))
                if not hmac.compare_digest(actual_prev, expected_prev):
                    raise AuditTamperError(
                        f"Audit chain broken at index {idx}: prev_hash mismatch."
                    )
                core = {k: v for k, v in entry.items() if k != "entry_hash"}
                expected_hash = _compute_entry_hash(core)
                actual_hash = str(entry.get("entry_hash", ""))
                if not hmac.compare_digest(actual_hash, expected_hash):
                    raise AuditTamperError(
                        f"Audit entry tampered at index {idx}: entry_hash mismatch."
                    )
                expected_prev = actual_hash
            return True
