"""Secure CSV ingestion and SHA-256 data-integrity verification.

Protects FraudNet AI against:
1. Oversized files, excessive rows/columns, and giant cells.
2. Unexpected file extensions, path traversal filenames, disguised binary files
   (magic-byte checks + strict UTF-8 decoding), and invalid MIME types.
3. Malformed CSV structure, missing canonical headers, non-ISO timestamps,
   non-numeric / non-positive / astronomical amounts, and CSV formula injection.
4. Post-upload tampering via SHA-256 digest computation and manifest comparison.
"""

from __future__ import annotations

import csv
from dataclasses import dataclass, field
from datetime import datetime, timezone
import hashlib
import hmac
import io
import json
import math
from pathlib import Path
import re
from typing import Any, Mapping
import uuid

import pandas as pd

from intelligence.contracts import (
    CANONICAL_TRANSACTION_COLUMNS,
    REQUIRED_TRANSACTION_COLUMNS,
    SchemaValidationError,
    UNTRUSTED_TEXT_COLUMNS,
    canonicalize_account_id,
    normalize_transactions,
)
from security.audit import AuditLogger
from security.prompt_guard import inspect_and_sanitize_text


_ALLOWED_MIME_TYPES: frozenset[str] = frozenset(
    {
        "text/csv",
        "application/csv",
        "text/plain",
        "application/vnd.ms-excel",
        "text/x-csv",
    }
)

_BINARY_MAGIC_PREFIXES: tuple[bytes, ...] = (
    b"PK\x03\x04",  # ZIP / XLSX / DOCX
    b"PK\x05\x06",
    b"%PDF-",       # PDF
    b"\x89PNG",     # PNG
    b"\xff\xd8\xff",  # JPEG
    b"GIF8",        # GIF
    b"MZ",          # PE/EXE
    b"\x7fELF",     # ELF binary
    b"\x1f\x8b",    # GZIP
)

_CONTROL_CHAR_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_CURRENCY_RE = re.compile(r"^[A-Z]{3,6}$")
_FORMULA_PREFIXES: tuple[str, ...] = ("=", "+", "-", "@", "\t", "\r")


class IngestionSecurityError(ValueError):
    """Raised when an upload fails file, size, format, or schema security checks."""


class DataIntegrityError(ValueError):
    """Raised when SHA-256 verification detects file modification or mismatch."""


@dataclass(frozen=True)
class IngestionPolicy:
    """Hard resource and validation bounds for CSV ingestion."""

    max_file_bytes: int = 10 * 1024 * 1024  # 10 MB
    max_rows: int = 100_000
    max_columns: int = 40
    max_cell_chars: int = 2_048
    max_single_amount: float = 1_000_000_000_000.0  # 1 trillion upper sanity bound
    allowed_extensions: tuple[str, ...] = (".csv",)
    allowed_mime_types: frozenset[str] = field(default_factory=lambda: _ALLOWED_MIME_TYPES)


def compute_sha256(data: bytes | str | Path) -> str:
    """Calculate SHA-256 hex digest of raw bytes, UTF-8 string, or a file path."""
    hasher = hashlib.sha256()
    if isinstance(data, Path):
        with data.open("rb") as fh:
            for chunk in iter(lambda: fh.read(65536), b""):
                hasher.update(chunk)
        return hasher.hexdigest()
    if isinstance(data, str):
        hasher.update(data.encode("utf-8"))
        return hasher.hexdigest()
    if isinstance(data, (bytes, bytearray, memoryview)):
        hasher.update(bytes(data))
        return hasher.hexdigest()
    raise TypeError(f"Unsupported type for SHA-256 hashing: {type(data).__name__}")


def compute_canonical_records_sha256(df: pd.DataFrame) -> str:
    """Compute SHA-256 digest over sorted canonical transaction rows."""
    if df.empty:
        return compute_sha256(b"EMPTY_CANONICAL_RECORDS")
    cols = [c for c in CANONICAL_TRANSACTION_COLUMNS if c in df.columns]
    norm = df[cols].copy()
    if "timestamp" in norm.columns:
        norm["timestamp"] = pd.to_datetime(norm["timestamp"], utc=True).dt.strftime(
            "%Y-%m-%dT%H:%M:%S.%fZ"
        )
    norm = norm.sort_values(["timestamp", "transaction_id"], kind="mergesort")
    payload = norm.to_json(orient="records", date_format="iso")
    return compute_sha256(payload.encode("utf-8"))


def sanitize_csv_cell(value: Any) -> str:
    """Neutralize spreadsheet formula injection (`=`, `+`, `-`, `@`) on CSV export."""
    text = "" if value is None else str(value)
    if text.startswith(_FORMULA_PREFIXES):
        return "'" + text
    return text


def _sanitize_filename(filename: str) -> str:
    raw = str(filename or "").strip()
    if not raw or "\x00" in raw:
        raise IngestionSecurityError("Invalid or empty upload filename.")
    if ".." in raw or "/" in raw or "\\" in raw:
        raise IngestionSecurityError(
            f"Unsafe filename rejected (path traversal not permitted): {raw!r}"
        )
    clean = Path(raw).name
    if not clean:
        raise IngestionSecurityError("Invalid upload filename.")
    return clean


class IntegrityManifest:
    """Tracks SHA-256 hashes of uploaded files and detects unauthorized changes."""

    def __init__(self, manifest_path: str | Path | None = None) -> None:
        self.manifest_path = Path(manifest_path) if manifest_path is not None else None
        self._records: dict[str, dict[str, Any]] = {}
        if self.manifest_path is not None:
            self.manifest_path.parent.mkdir(parents=True, exist_ok=True)
            if self.manifest_path.exists():
                data = json.loads(self.manifest_path.read_text(encoding="utf-8"))
                if isinstance(data, dict):
                    self._records = dict(data)

    def _persist(self) -> None:
        if self.manifest_path is not None:
            self.manifest_path.write_text(
                json.dumps(self._records, indent=2, sort_keys=True), encoding="utf-8"
            )

    def register(
        self,
        *,
        upload_id: str,
        filename: str,
        sha256: str,
        canonical_sha256: str,
        byte_size: int,
        row_count: int,
        file_path: str | Path | None = None,
    ) -> dict[str, Any]:
        rec = {
            "upload_id": str(upload_id),
            "filename": str(filename),
            "sha256": str(sha256),
            "canonical_sha256": str(canonical_sha256),
            "byte_size": int(byte_size),
            "row_count": int(row_count),
            "file_path": str(file_path) if file_path is not None else None,
            "registered_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        }
        self._records[str(upload_id)] = rec
        self._persist()
        return dict(rec)

    def get(self, upload_id: str) -> dict[str, Any] | None:
        rec = self._records.get(str(upload_id))
        return dict(rec) if rec is not None else None


def verify_upload_integrity(
    upload_id: str,
    target: bytes | str | Path,
    *,
    manifest: IntegrityManifest,
    audit_logger: AuditLogger | None = None,
    actor: str = "integrity_verifier",
) -> dict[str, Any]:
    """Verify current SHA-256 of bytes or stored file against recorded manifest."""
    rec = manifest.get(upload_id)
    if rec is None:
        raise DataIntegrityError(f"Unknown upload_id {upload_id!r} in integrity manifest.")

    actual_sha256 = compute_sha256(target)
    expected_sha256 = str(rec["sha256"])
    if not hmac.compare_digest(actual_sha256, expected_sha256):
        if audit_logger is not None:
            audit_logger.record_integrity_failure(
                upload_id=upload_id,
                filename=str(rec["filename"]),
                expected_sha256=expected_sha256,
                actual_sha256=actual_sha256,
                reason="file_modified_after_ingestion",
                actor=actor,
            )
        raise DataIntegrityError(
            f"Integrity check failed for upload {upload_id!r}: "
            f"expected SHA-256 {expected_sha256}, got {actual_sha256}."
        )

    return {
        "upload_id": upload_id,
        "filename": rec["filename"],
        "status": "verified",
        "tampered": False,
        "sha256": actual_sha256,
    }


def _block(
    audit_logger: AuditLogger | None,
    *,
    actor: str,
    reason: str,
    filename: str,
    extra: Mapping[str, Any] | None = None,
) -> None:
    if audit_logger is not None:
        details = {"filename": filename}
        if extra:
            details.update(dict(extra))
        audit_logger.record_blocked_request(
            stage="csv_ingestion",
            reason=reason,
            actor=actor,
            details=details,
        )


def validate_and_ingest_csv(
    raw_content: bytes | str,
    *,
    filename: str = "transactions.csv",
    content_type: str | None = None,
    expected_sha256: str | None = None,
    policy: IngestionPolicy | None = None,
    strict: bool = False,
    manifest: IntegrityManifest | None = None,
    audit_logger: AuditLogger | None = None,
    actor: str = "api_client",
    upload_id: str | None = None,
    fx_rates: Mapping[str, float] | None = None,
) -> dict[str, Any]:
    """Validate, hash, and parse an uploaded CSV into canonical transaction records.

    Hard rejections (always raise ``IngestionSecurityError`` or ``DataIntegrityError``
    and record audit log events):
    - Unsafe filename / path traversal / non-``.csv`` extension
    - Disallowed MIME content-type
    - Empty 0-byte payload or oversized byte length (``> max_file_bytes``)
    - Binary magic bytes, null bytes, or non-UTF-8 encoding
    - ``expected_sha256`` mismatch (logs ``integrity_failure``)
    - Missing required canonical headers or ``> max_columns`` / ``> max_rows``

    Row-level failures (invalid timestamp, missing field, non-positive or > max amount,
    duplicate transaction_id):
    - ``strict=True``: raises ``IngestionSecurityError`` and logs ``blocked_request``.
    - ``strict=False``: quarantines invalid rows in ``rejected_rows`` report and
      accepts valid rows cleanly without crashing.
    """
    pol = policy or IngestionPolicy()
    uid = upload_id or f"upl_{uuid.uuid4().hex[:12]}"

    try:
        safe_name = _sanitize_filename(filename)
    except IngestionSecurityError as exc:
        _block(audit_logger, actor=actor, reason="unsafe_filename", filename=str(filename))
        raise exc

    ext = Path(safe_name).suffix.lower()
    if ext not in pol.allowed_extensions:
        _block(
            audit_logger,
            actor=actor,
            reason="unexpected_file_extension",
            filename=safe_name,
            extra={"extension": ext},
        )
        raise IngestionSecurityError(
            f"Unexpected file extension {ext!r}; only {pol.allowed_extensions} allowed."
        )

    if content_type is not None:
        mime = str(content_type).split(";")[0].strip().lower()
        if mime and mime not in pol.allowed_mime_types:
            _block(
                audit_logger,
                actor=actor,
                reason="unexpected_content_type",
                filename=safe_name,
                extra={"content_type": mime},
            )
            raise IngestionSecurityError(
                f"Unexpected content type {mime!r}; expected CSV text payload."
            )

    raw_bytes = raw_content.encode("utf-8") if isinstance(raw_content, str) else bytes(raw_content)
    byte_size = len(raw_bytes)
    if byte_size == 0:
        _block(audit_logger, actor=actor, reason="empty_file_bytes", filename=safe_name)
        raise IngestionSecurityError("Uploaded file is 0 bytes (missing CSV headers).")

    if byte_size > pol.max_file_bytes:
        _block(
            audit_logger,
            actor=actor,
            reason="file_size_limit_exceeded",
            filename=safe_name,
            extra={"byte_size": byte_size, "max_file_bytes": pol.max_file_bytes},
        )
        raise IngestionSecurityError(
            f"Uploaded file ({byte_size} bytes) exceeds limit of {pol.max_file_bytes} bytes."
        )

    # Sniff binary/disguised files and null bytes before CSV decoding.
    if b"\x00" in raw_bytes or any(raw_bytes.startswith(sig) for sig in _BINARY_MAGIC_PREFIXES):
        _block(
            audit_logger,
            actor=actor,
            reason="binary_or_disguised_file_rejected",
            filename=safe_name,
        )
        raise IngestionSecurityError(
            "Binary or disguised non-CSV content detected; upload rejected."
        )

    try:
        text = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        _block(audit_logger, actor=actor, reason="invalid_utf8_encoding", filename=safe_name)
        raise IngestionSecurityError("CSV file must be valid UTF-8 text.") from exc

    stripped_start = text.lstrip()
    if stripped_start.startswith("{") or stripped_start.startswith("[") or stripped_start.lower().startswith("<!doctype") or stripped_start.lower().startswith("<html"):
        _block(audit_logger, actor=actor, reason="unexpected_non_csv_syntax", filename=safe_name)
        raise IngestionSecurityError(
            "Content appears to be JSON/HTML rather than CSV; upload rejected."
        )

    actual_sha256 = compute_sha256(raw_bytes)
    if expected_sha256 is not None:
        exp_norm = str(expected_sha256).strip().lower()
        if not hmac.compare_digest(actual_sha256, exp_norm):
            if audit_logger is not None:
                audit_logger.record_integrity_failure(
                    upload_id=uid,
                    filename=safe_name,
                    expected_sha256=exp_norm,
                    actual_sha256=actual_sha256,
                    reason="expected_sha256_mismatch_on_upload",
                    actor=actor,
                )
            raise DataIntegrityError(
                f"SHA-256 integrity mismatch on upload: expected {exp_norm}, got {actual_sha256}."
            )

    prev_limit = csv.field_size_limit()
    try:
        csv.field_size_limit(pol.max_cell_chars)
        reader = csv.reader(io.StringIO(text))
        try:
            headers = next(reader)
        except StopIteration as exc:
            _block(audit_logger, actor=actor, reason="missing_csv_header", filename=safe_name)
            raise IngestionSecurityError("CSV contains no header row.") from exc
        except csv.Error as exc:
            _block(audit_logger, actor=actor, reason="malformed_csv_header", filename=safe_name)
            raise IngestionSecurityError(f"Malformed CSV header: {exc}") from exc

        clean_headers = [_CONTROL_CHAR_RE.sub("", h).strip() for h in headers]
        if len(clean_headers) > pol.max_columns:
            _block(
                audit_logger,
                actor=actor,
                reason="too_many_columns",
                filename=safe_name,
                extra={"column_count": len(clean_headers), "max_columns": pol.max_columns},
            )
            raise IngestionSecurityError(
                f"CSV has {len(clean_headers)} columns, exceeding max {pol.max_columns}."
            )
        if len(set(clean_headers)) != len(clean_headers):
            _block(audit_logger, actor=actor, reason="duplicate_headers", filename=safe_name)
            raise IngestionSecurityError("CSV contains duplicate header names.")

        missing_req = [c for c in REQUIRED_TRANSACTION_COLUMNS if c not in clean_headers]
        if missing_req:
            _block(
                audit_logger,
                actor=actor,
                reason="missing_required_columns",
                filename=safe_name,
                extra={"missing_columns": missing_req},
            )
            raise IngestionSecurityError(
                f"Missing required canonical transaction column(s): {missing_req}"
            )

        accepted_raw: list[dict[str, Any]] = []
        rejected_rows: list[dict[str, Any]] = []
        seen_tx_ids: set[str] = set()

        row_num = 1  # 1-based including header -> data starts at row 2
        try:
            for raw_row in reader:
                row_num += 1
                if (row_num - 1) > pol.max_rows:
                    _block(
                        audit_logger,
                        actor=actor,
                        reason="row_limit_exceeded",
                        filename=safe_name,
                        extra={"max_rows": pol.max_rows},
                    )
                    raise IngestionSecurityError(
                        f"CSV exceeds maximum allowed row count ({pol.max_rows})."
                    )

                if not raw_row or all(not cell.strip() for cell in raw_row):
                    continue

                if len(raw_row) != len(clean_headers):
                    rejected_rows.append(
                        {
                            "row_number": row_num,
                            "reason": f"malformed_column_count (expected {len(clean_headers)}, got {len(raw_row)})",
                        }
                    )
                    continue

                rec = {
                    col: _CONTROL_CHAR_RE.sub("", val).strip()
                    for col, val in zip(clean_headers, raw_row)
                }

                tx_id = rec.get("transaction_id", "")
                if not tx_id:
                    rejected_rows.append({"row_number": row_num, "reason": "empty_transaction_id"})
                    continue
                if tx_id in seen_tx_ids:
                    rejected_rows.append(
                        {"row_number": row_num, "transaction_id": tx_id, "reason": "duplicate_transaction_id"}
                    )
                    continue

                # Validate timestamp
                ts_val = pd.to_datetime(rec.get("timestamp", ""), format="ISO8601", utc=True, errors="coerce")
                if pd.isna(ts_val):
                    rejected_rows.append(
                        {"row_number": row_num, "transaction_id": tx_id, "reason": "invalid_iso_timestamp"}
                    )
                    continue

                # Validate account IDs
                try:
                    src_acc = canonicalize_account_id(rec.get("source_account"), rec.get("source_bank"))
                    dst_acc = canonicalize_account_id(rec.get("destination_account"), rec.get("destination_bank"))
                except SchemaValidationError:
                    rejected_rows.append(
                        {"row_number": row_num, "transaction_id": tx_id, "reason": "invalid_account_id"}
                    )
                    continue

                # Validate amount
                try:
                    amt = float(rec.get("amount", ""))
                except (TypeError, ValueError):
                    rejected_rows.append(
                        {"row_number": row_num, "transaction_id": tx_id, "reason": "non_numeric_amount"}
                    )
                    continue
                if not math.isfinite(amt) or amt <= 0.0 or amt > pol.max_single_amount:
                    rejected_rows.append(
                        {"row_number": row_num, "transaction_id": tx_id, "reason": "invalid_or_out_of_bounds_amount"}
                    )
                    continue

                # Validate currency
                ccy = str(rec.get("currency", "")).strip().upper()
                if not _CURRENCY_RE.match(ccy):
                    rejected_rows.append(
                        {"row_number": row_num, "transaction_id": tx_id, "reason": "invalid_currency_code"}
                    )
                    continue

                rec["source_account"] = src_acc
                rec["destination_account"] = dst_acc
                rec["amount"] = amt
                rec["currency"] = ccy
                seen_tx_ids.add(tx_id)
                accepted_raw.append(rec)
        except csv.Error as exc:
            _block(
                audit_logger,
                actor=actor,
                reason="malformed_csv_payload",
                filename=safe_name,
                extra={"row_number": row_num, "error": str(exc)},
            )
            raise IngestionSecurityError(f"Malformed CSV near row {row_num}: {exc}") from exc
    finally:
        csv.field_size_limit(prev_limit)

    if strict and rejected_rows:
        _block(
            audit_logger,
            actor=actor,
            reason="strict_row_validation_failed",
            filename=safe_name,
            extra={"rejected_count": len(rejected_rows), "sample": rejected_rows[:5]},
        )
        raise IngestionSecurityError(
            f"Rejected {len(rejected_rows)} invalid row(s) in strict mode (first: {rejected_rows[0]})."
        )

    untrusted_descriptions: list[dict[str, Any]] = []
    if accepted_raw:
        raw_df = pd.DataFrame(accepted_raw)
        text_cols = [c for c in raw_df.columns if str(c).strip().lower() in UNTRUSTED_TEXT_COLUMNS]
        for row_rec in accepted_raw[:500]:
            for col in text_cols:
                raw_txt = row_rec.get(col, "")
                if raw_txt:
                    san = inspect_and_sanitize_text(
                        raw_txt,
                        audit_logger=audit_logger,
                        actor=actor,
                        field_name=str(col),
                    )
                    untrusted_descriptions.append(
                        {
                            "transaction_id": row_rec["transaction_id"],
                            "field": str(col),
                            "sanitized_text": san.sanitized_text,
                            "injection_detected": san.injection_detected,
                            "matched_rules": list(san.matched_rules),
                        }
                    )
        norm_df, ccy_res = normalize_transactions(raw_df, fx_rates=fx_rates)
        status = "accepted_with_rejections" if rejected_rows else "accepted"
    else:
        empty_cols = list(CANONICAL_TRANSACTION_COLUMNS) + ["amount_base", "currency_normalized"]
        norm_df = pd.DataFrame(columns=empty_cols)
        _, ccy_res = normalize_transactions(norm_df, fx_rates=fx_rates)
        if rejected_rows:
            status = "all_rows_rejected"
        else:
            status = "empty_dataset"

    canonical_sha256 = compute_canonical_records_sha256(norm_df)

    if manifest is not None:
        manifest.register(
            upload_id=uid,
            filename=safe_name,
            sha256=actual_sha256,
            canonical_sha256=canonical_sha256,
            byte_size=byte_size,
            row_count=len(norm_df),
        )

    if audit_logger is not None:
        audit_logger.record_upload(
            upload_id=uid,
            filename=safe_name,
            sha256=actual_sha256,
            byte_size=byte_size,
            accepted_rows=len(norm_df),
            rejected_rows=len(rejected_rows),
            actor=actor,
            status=status,
        )

    return {
        "upload_id": uid,
        "filename": safe_name,
        "status": status,
        "sha256": actual_sha256,
        "canonical_sha256": canonical_sha256,
        "byte_size": byte_size,
        "accepted_rows": int(len(norm_df)),
        "rejected_rows_count": int(len(rejected_rows)),
        "rejected_rows": rejected_rows[:200],
        "currencies_present": list(ccy_res.currencies_present),
        "untrusted_descriptions": untrusted_descriptions,
        "transactions": norm_df,
    }
