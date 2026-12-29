"""API input validation, resource limits, rate limiting, and graph protection.

Protects FraudNet AI against:
1. Unbounded graph traversal (cycle length caps, max nodes/edges, max time window).
2. API payload abuse (oversized evidence lists, invalid IDs, path traversal, NaN thresholds).
3. Request bursts / DoS via sliding-window rate limiting.
4. Unauthorized access to sensitive endpoints via constant-time API key / bearer verification.
"""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass
import hmac
import math
import re
from threading import Lock
import time
from typing import Any, Callable, Mapping, Sequence

from security.audit import AuditLogger


_SAFE_ID_RE = re.compile(r"^[A-Za-z0-9:_\-.]{1,128}$")


class GraphBudgetError(ValueError):
    """Raised when a graph analysis request exceeds bounded resource limits."""


class RateLimitExceededError(RuntimeError):
    """Raised when a client exceeds configured endpoint request rate limits."""


class UnauthorizedAccessError(PermissionError):
    """Raised when a sensitive endpoint is called without valid authorization."""


@dataclass(frozen=True)
class ResourceLimits:
    """Bounded operational limits for API requests and graph exploration."""

    max_nodes_for_cycle_search: int = 5_000
    max_edges_for_analysis: int = 100_000
    max_cycle_length: int = 6
    max_path_depth: int = 6
    max_time_window_hours: float = 720.0  # 30 days max window
    max_evidence_items: int = 10_000
    max_accounts_scored: int = 50_000
    max_top_k: int = 1_000


def validate_safe_identifier(value: str, field_name: str = "id") -> str:
    """Validate IDs against length limits and path-traversal/injection characters."""
    text = str(value or "").strip()
    if not text or ".." in text or "/" in text or "\\" in text or not _SAFE_ID_RE.match(text):
        raise ValueError(
            f"Invalid {field_name}: must match ^[A-Za-z0-9:_\\-.]{{1,128}}$ without traversal."
        )
    return text


def validate_graph_limits(
    *,
    num_nodes: int,
    num_edges: int,
    max_cycle_length: int = 5,
    max_path_depth: int = 5,
    time_window_hours: float = 24.0,
    limits: ResourceLimits | None = None,
    audit_logger: AuditLogger | None = None,
    actor: str = "api_client",
) -> None:
    """Enforce bounded graph traversal limits (no unbounded cycle enumeration)."""
    lim = limits or ResourceLimits()

    def _reject(reason: str, msg: str, extra: Mapping[str, Any]) -> None:
        if audit_logger is not None:
            audit_logger.record_blocked_request(
                stage="graph_protection",
                reason=reason,
                actor=actor,
                details=extra,
            )
        raise GraphBudgetError(msg)

    if num_edges < 0 or num_nodes < 0:
        _reject(
            "negative_graph_dimensions",
            "Graph node/edge counts cannot be negative.",
            {"num_nodes": num_nodes, "num_edges": num_edges},
        )
    if num_edges > lim.max_edges_for_analysis:
        _reject(
            "max_edges_exceeded",
            f"Graph edge count ({num_edges}) exceeds limit ({lim.max_edges_for_analysis}).",
            {"num_edges": num_edges, "limit": lim.max_edges_for_analysis},
        )
    if max_cycle_length < 2 or max_cycle_length > lim.max_cycle_length:
        _reject(
            "unbounded_cycle_length",
            f"max_cycle_length={max_cycle_length} must be within [2, {lim.max_cycle_length}].",
            {"max_cycle_length": max_cycle_length, "limit": lim.max_cycle_length},
        )
    if num_nodes > lim.max_nodes_for_cycle_search and max_cycle_length > 4:
        _reject(
            "cycle_search_budget_exceeded",
            f"Node count ({num_nodes}) too large for cycle length {max_cycle_length}; filter subgraph first.",
            {"num_nodes": num_nodes, "max_cycle_length": max_cycle_length},
        )
    if max_path_depth < 1 or max_path_depth > lim.max_path_depth:
        _reject(
            "unbounded_path_depth",
            f"max_path_depth={max_path_depth} must be within [1, {lim.max_path_depth}].",
            {"max_path_depth": max_path_depth, "limit": lim.max_path_depth},
        )
    if not math.isfinite(time_window_hours) or time_window_hours <= 0 or time_window_hours > lim.max_time_window_hours:
        _reject(
            "invalid_time_window_hours",
            f"time_window_hours={time_window_hours} must be within (0, {lim.max_time_window_hours}].",
            {"time_window_hours": time_window_hours, "limit": lim.max_time_window_hours},
        )


def validate_detection_request(
    *,
    account_count: int,
    evidence_count: int,
    alert_threshold: float = 40.0,
    top_k: int | None = None,
    limits: ResourceLimits | None = None,
    audit_logger: AuditLogger | None = None,
    actor: str = "api_client",
) -> None:
    """Validate API detection/scoring inputs against resource limits."""
    lim = limits or ResourceLimits()

    def _reject(reason: str, msg: str, extra: Mapping[str, Any]) -> None:
        if audit_logger is not None:
            audit_logger.record_blocked_request(
                stage="api_validation",
                reason=reason,
                actor=actor,
                details=extra,
            )
        raise ValueError(msg)

    if account_count > lim.max_accounts_scored:
        _reject(
            "max_accounts_exceeded",
            f"Account count ({account_count}) exceeds limit ({lim.max_accounts_scored}).",
            {"account_count": account_count, "limit": lim.max_accounts_scored},
        )
    if evidence_count > lim.max_evidence_items:
        _reject(
            "max_evidence_exceeded",
            f"Evidence item count ({evidence_count}) exceeds limit ({lim.max_evidence_items}).",
            {"evidence_count": evidence_count, "limit": lim.max_evidence_items},
        )
    if not math.isfinite(alert_threshold) or alert_threshold < 0.0 or alert_threshold > 100.0:
        _reject(
            "invalid_alert_threshold",
            f"alert_threshold={alert_threshold} must be within [0.0, 100.0].",
            {"alert_threshold": alert_threshold},
        )
    if top_k is not None and (top_k < 1 or top_k > lim.max_top_k):
        _reject(
            "invalid_top_k",
            f"top_k={top_k} must be within [1, {lim.max_top_k}].",
            {"top_k": top_k, "limit": lim.max_top_k},
        )


class SlidingWindowRateLimiter:
    """Per-client, per-endpoint sliding-window rate limiter."""

    def __init__(
        self,
        *,
        max_requests: int = 30,
        window_seconds: float = 60.0,
        clock: Callable[[], float] | None = None,
    ) -> None:
        self.max_requests = int(max_requests)
        self.window_seconds = float(window_seconds)
        self._clock = clock or time.monotonic
        self._buckets: dict[str, deque[float]] = {}
        self._lock = Lock()

    def check_and_consume(
        self,
        *,
        client_id: str,
        endpoint: str,
        audit_logger: AuditLogger | None = None,
    ) -> dict[str, Any]:
        """Consume 1 request token or raise ``RateLimitExceededError``."""
        now = float(self._clock())
        key = f"{client_id}:{endpoint}"
        with self._lock:
            q = self._buckets.setdefault(key, deque())
            cutoff = now - self.window_seconds
            while q and q[0] <= cutoff:
                q.popleft()
            if len(q) >= self.max_requests:
                retry_after = max(0.01, self.window_seconds - (now - q[0]))
                if audit_logger is not None:
                    audit_logger.record_blocked_request(
                        stage="rate_limiter",
                        reason="rate_limit_exceeded",
                        actor=client_id,
                        details={
                            "endpoint": endpoint,
                            "max_requests": self.max_requests,
                            "window_seconds": self.window_seconds,
                            "retry_after_seconds": round(retry_after, 2),
                        },
                    )
                raise RateLimitExceededError(
                    f"Rate limit exceeded for {endpoint} ({self.max_requests} req/{self.window_seconds:.0f}s)."
                )
            q.append(now)
            return {
                "allowed": True,
                "remaining": self.max_requests - len(q),
                "window_seconds": self.window_seconds,
            }


class EndpointAccessGuard:
    """Protect sensitive endpoints using constant-time token verification."""

    PUBLIC_ENDPOINTS: frozenset[str] = frozenset({"/health", "/api/v1/health"})

    def __init__(
        self,
        valid_tokens: Sequence[str] | None = None,
        *,
        require_auth: bool = True,
    ) -> None:
        self.require_auth = bool(require_auth)
        self._tokens: tuple[str, ...] = tuple(
            str(t).strip() for t in (valid_tokens or []) if str(t).strip()
        )

    @staticmethod
    def _extract_token(headers: Mapping[str, str] | None) -> str:
        if not headers:
            return ""
        lower_map = {str(k).lower(): str(v).strip() for k, v in headers.items()}
        if "x-api-key" in lower_map and lower_map["x-api-key"]:
            return lower_map["x-api-key"]
        auth = lower_map.get("authorization", "")
        if auth.lower().startswith("bearer "):
            return auth[7:].strip()
        return ""

    def authorize(
        self,
        *,
        endpoint: str,
        headers: Mapping[str, str] | None,
        actor: str = "api_client",
        audit_logger: AuditLogger | None = None,
    ) -> bool:
        """Authorize request; raises ``UnauthorizedAccessError`` on invalid/missing token."""
        clean_ep = str(endpoint).strip()
        if clean_ep in self.PUBLIC_ENDPOINTS or not self.require_auth:
            return True

        if not self._tokens:
            if audit_logger is not None:
                audit_logger.record_blocked_request(
                    stage="endpoint_auth",
                    reason="no_server_tokens_configured_fail_closed",
                    actor=actor,
                    details={"endpoint": clean_ep},
                )
            raise UnauthorizedAccessError(
                f"Endpoint {clean_ep} requires configured API credentials (fail-closed)."
            )

        presented = self._extract_token(headers)
        matched = any(
            bool(presented) and hmac.compare_digest(presented, expected)
            for expected in self._tokens
        )
        if not matched:
            if audit_logger is not None:
                audit_logger.record_blocked_request(
                    stage="endpoint_auth",
                    reason="missing_or_invalid_credentials",
                    actor=actor,
                    details={"endpoint": clean_ep},
                )
            raise UnauthorizedAccessError(
                f"Unauthorized access to sensitive endpoint {clean_ep}."
            )
        return True
