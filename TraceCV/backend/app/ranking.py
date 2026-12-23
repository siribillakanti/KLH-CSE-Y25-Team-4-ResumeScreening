"""Deterministic, evidence-based candidate ranking for TraceCV multi-resume screening.

Ranking strictly uses validated Pydantic v2 assessments and server-side coverage/quote
verification counts. It never calls an LLM to pick a winner and never inspects personal,
demographic, or sensitive attributes.

Default formula:
    Overall Evidence Match = (0.70 × Required Coverage %) + (0.30 × Preferred Coverage %)

If only one tier is supplied (e.g., no preferred skills), 100% weight is automatically
applied to the supplied tier and documented in `effective_required_weight` /
`effective_preferred_weight`.

Deterministic tie-breaking order (after Overall Evidence Match):
    1. Higher required requirement coverage (%)
    2. Higher preferred requirement coverage (%)
    3. Higher number of verified required evidence items (verbatim-verified quotes)
    4. Higher total verified evidence items (secondary deterministic stability)
    5. Alphabetical candidate name, filename, and evaluation ID
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from .schemas import ScreenResponse

DEFAULT_REQUIRED_WEIGHT = 0.70
DEFAULT_PREFERRED_WEIGHT = 0.30

RANKING_DISCLAIMER = (
    "Decision-support ranking only — not an automated hiring, shortlisting, or rejection decision. "
    "Rankings reflect only textual evidence matched against supplied requirements in the uploaded documents. "
    "Human reviewers must independently verify all candidate qualifications and missing-evidence items."
)


class RankingConfig(BaseModel):
    """Configurable weighting parameters for deterministic candidate ranking."""

    required_weight: float = Field(default=DEFAULT_REQUIRED_WEIGHT, ge=0.0, le=1.0)
    preferred_weight: float = Field(default=DEFAULT_PREFERRED_WEIGHT, ge=0.0, le=1.0)

    def normalized_weights(self) -> tuple[float, float]:
        total = self.required_weight + self.preferred_weight
        if total <= 0:
            raise ValueError("At least one of required_weight or preferred_weight must be greater than 0.")
        return (self.required_weight / total, self.preferred_weight / total)


class RankingMethodology(BaseModel):
    """Transparent specification of the ranking weights, formula, and tie-breakers."""

    required_weight: float
    preferred_weight: float
    effective_required_weight: float
    effective_preferred_weight: float
    formula_description: str
    tie_breaking_rules: list[str]
    decision_support_notice: str = Field(default=RANKING_DISCLAIMER)


class RankedCandidate(BaseModel):
    """Deterministic ranking summary paired with its validated individual ScreenResponse."""

    rank: int = Field(ge=1)
    is_top_ranked: bool = False
    is_exact_tie: bool = False
    evaluation_id: str
    candidate_name: str
    source_filename: str
    source_file_type: Literal["pdf", "docx"]
    weighted_score_percent: float = Field(ge=0.0, le=100.0)
    required_supported: int = Field(ge=0)
    required_total: int = Field(ge=0)
    required_coverage_percent: float | None = Field(default=None, ge=0.0, le=100.0)
    preferred_supported: int = Field(ge=0)
    preferred_total: int = Field(ge=0)
    preferred_coverage_percent: float | None = Field(default=None, ge=0.0, le=100.0)
    overall_supported: int = Field(ge=0)
    overall_total: int = Field(ge=0)
    overall_coverage_percent: float | None = Field(default=None, ge=0.0, le=100.0)
    verified_required_evidence_count: int = Field(ge=0)
    verified_preferred_evidence_count: int = Field(ge=0)
    verified_evidence_count: int = Field(ge=0)
    missing_evidence_count: int = Field(ge=0)
    experience_count: int = Field(ge=0)
    relevant_experience_summary: str
    tie_breaker_note: str | None = None
    rank_explanation: str
    inference_seconds: float | None = None
    report: ScreenResponse


def _resolve_effective_weights(
    reports: list[ScreenResponse],
    config: RankingConfig,
) -> tuple[float, float, str]:
    req_w, pref_w = config.normalized_weights()
    has_req = any(r.evaluation.coverage.required_total > 0 for r in reports)
    has_pref = any(r.evaluation.coverage.preferred_total > 0 for r in reports)

    if has_req and not has_pref:
        return 1.0, 0.0, "100% × Required Coverage (no preferred skills specified)"
    if has_pref and not has_req:
        return 0.0, 1.0, "100% × Preferred Coverage (no required skills specified)"

    req_pct_label = f"{round(req_w * 100)}%"
    pref_pct_label = f"{round(pref_w * 100)}%"
    return (
        round(req_w, 4),
        round(pref_w, 4),
        f"({req_pct_label} × Required Coverage) + ({pref_pct_label} × Preferred Coverage)",
    )


def compute_weighted_score(
    *,
    required_coverage_percent: float | None,
    preferred_coverage_percent: float | None,
    required_total: int,
    preferred_total: int,
    effective_required_weight: float,
    effective_preferred_weight: float,
) -> float:
    """Compute the deterministic weighted evidence match percentage (0.0 - 100.0)."""
    req_val = required_coverage_percent if (required_total > 0 and required_coverage_percent is not None) else 0.0
    pref_val = preferred_coverage_percent if (preferred_total > 0 and preferred_coverage_percent is not None) else 0.0

    if required_total > 0 and preferred_total == 0:
        return round(max(0.0, min(100.0, req_val)), 1)
    if preferred_total > 0 and required_total == 0:
        return round(max(0.0, min(100.0, pref_val)), 1)
    if required_total == 0 and preferred_total == 0:
        return 0.0

    score = (effective_required_weight * req_val) + (effective_preferred_weight * pref_val)
    return round(max(0.0, min(100.0, score)), 1)


def _summarize_experience(report: ScreenResponse) -> str:
    exps = report.evaluation.experience
    if not exps:
        if report.evaluation.projects:
            return f"No formal work experience ({len(report.evaluation.projects)} project{'s' if len(report.evaluation.projects) != 1 else ''})"
        return "No formal work experience listed"
    first = exps[0]
    org = first.organization if first.organization and first.organization != "Not specified" else ""
    lead = f"{first.title} at {org}" if org else first.title
    if len(exps) == 1:
        return lead
    return f"{lead} (+{len(exps) - 1} more)"


def _evidence_counts(report: ScreenResponse) -> tuple[int, int, int]:
    """Return (verified_required, verified_preferred, verified_total).

    Uses per-tier server-verified quote counts recorded in ValidationMeta when
    available; falls back to supported counts for legacy records that predate
    tier-level quote tracking.
    """
    val = report.validation
    req_verified = val.verified_required_evidence_count
    pref_verified = val.verified_preferred_evidence_count

    if req_verified is not None and pref_verified is not None:
        return req_verified, pref_verified, req_verified + pref_verified

    req_supported = sum(
        1
        for item in report.evaluation.requirement_assessments
        if item.tier == "required" and item.status == "supported"
    )
    pref_supported = sum(
        1
        for item in report.evaluation.requirement_assessments
        if item.tier == "preferred" and item.status == "supported"
    )
    # If overall verbatim check recorded a mismatch count without per-tier breakdown,
    # never over-claim verified total beyond what was verified verbatim.
    if val.verbatim_quotes_verified is not None and val.verbatim_quotes_total is not None:
        verified_total = min(req_supported + pref_supported, val.verbatim_quotes_verified)
        return min(req_supported, verified_total), min(pref_supported, verified_total), verified_total
    return req_supported, pref_supported, req_supported + pref_supported


def rank_candidates(
    reports: list[ScreenResponse],
    config: RankingConfig | None = None,
) -> tuple[list[RankedCandidate], RankingMethodology]:
    """Deterministically rank validated candidate evaluations without any LLM calls."""
    cfg = config or RankingConfig()
    eff_req_w, eff_pref_w, formula_desc = _resolve_effective_weights(reports, cfg)
    norm_req_w, norm_pref_w = cfg.normalized_weights()

    methodology = RankingMethodology(
        required_weight=round(norm_req_w, 4),
        preferred_weight=round(norm_pref_w, 4),
        effective_required_weight=eff_req_w,
        effective_preferred_weight=eff_pref_w,
        formula_description=formula_desc,
        tie_breaking_rules=[
            "1. Higher required requirement coverage (%)",
            "2. Higher preferred requirement coverage (%)",
            "3. Higher number of verified required evidence items (verbatim quote match)",
            "4. Higher total verified evidence items",
            "5. Alphabetical candidate name, source filename, and evaluation ID",
        ],
    )

    if not reports:
        return [], methodology

    entries: list[tuple[tuple, dict]] = []
    for report in reports:
        cov = report.evaluation.coverage
        weighted = compute_weighted_score(
            required_coverage_percent=cov.required_coverage_percent,
            preferred_coverage_percent=cov.preferred_coverage_percent,
            required_total=cov.required_total,
            preferred_total=cov.preferred_total,
            effective_required_weight=eff_req_w,
            effective_preferred_weight=eff_pref_w,
        )
        ver_req, ver_pref, ver_total = _evidence_counts(report)
        missing_count = max(0, cov.overall_total - cov.overall_supported)

        req_key = cov.required_coverage_percent if cov.required_coverage_percent is not None else -1.0
        pref_key = cov.preferred_coverage_percent if cov.preferred_coverage_percent is not None else -1.0

        # Primary score + deterministic tie-breakers (higher is better -> negate)
        metric_tuple = (weighted, req_key, pref_key, ver_req, ver_total)
        sort_key = (
            -weighted,
            -req_key,
            -pref_key,
            -ver_req,
            -ver_total,
            report.evaluation.candidate_name.strip().lower(),
            report.source_filename.strip().lower(),
            report.evaluation_id,
        )
        entries.append(
            (
                sort_key,
                {
                    "metric_tuple": metric_tuple,
                    "report": report,
                    "weighted": weighted,
                    "ver_req": ver_req,
                    "ver_pref": ver_pref,
                    "ver_total": ver_total,
                    "missing_count": missing_count,
                },
            )
        )

    entries.sort(key=lambda pair: pair[0])

    # Count occurrences of exact metric tuples to mark exact ties accurately
    metric_counts: dict[tuple, int] = {}
    for _, item in entries:
        mt = item["metric_tuple"]
        metric_counts[mt] = metric_counts.get(mt, 0) + 1

    # Detect score-level ties broken by tie-breakers
    score_groups: dict[float, int] = {}
    for _, item in entries:
        sc = item["weighted"]
        score_groups[sc] = score_groups.get(sc, 0) + 1

    ranked: list[RankedCandidate] = []
    prev_metric: tuple | None = None
    current_rank = 1

    for position, (_, item) in enumerate(entries, start=1):
        mt = item["metric_tuple"]
        report: ScreenResponse = item["report"]
        cov = report.evaluation.coverage

        if prev_metric is not None and mt != prev_metric:
            current_rank = position
        prev_metric = mt

        is_exact_tie = metric_counts[mt] > 1
        tie_breaker_note: str | None = None
        if is_exact_tie:
            tie_breaker_note = "Exact tie on score and all evidence tie-breakers."
        elif score_groups[item["weighted"]] > 1:
            req_pct_str = f"{cov.required_coverage_percent:.1f}%" if cov.required_coverage_percent is not None else "N/A"
            pref_pct_str = f"{cov.preferred_coverage_percent:.1f}%" if cov.preferred_coverage_percent is not None else "N/A"
            tie_breaker_note = (
                f"Tied on weighted score ({item['weighted']:.1f}%); ordered by required coverage ({req_pct_str}), "
                f"preferred coverage ({pref_pct_str}), and verified required evidence ({item['ver_req']})."
            )

        is_top = current_rank == 1
        req_part = (
            f"{cov.required_supported}/{cov.required_total} required ({cov.required_coverage_percent:.1f}%)"
            if cov.required_total > 0 and cov.required_coverage_percent is not None
            else "no required skills specified"
        )
        pref_part = (
            f"{cov.preferred_supported}/{cov.preferred_total} preferred ({cov.preferred_coverage_percent:.1f}%)"
            if cov.preferred_total > 0 and cov.preferred_coverage_percent is not None
            else "no preferred skills specified"
        )
        prefix = "Highest evidence match (decision support only — not a hiring decision). " if is_top else ""
        explanation = (
            f"{prefix}Weighted score {item['weighted']:.1f}% based on {req_part} and {pref_part}, "
            f"with {item['ver_req']} verbatim-verified required quote{'s' if item['ver_req'] != 1 else ''}."
        )

        ranked.append(
            RankedCandidate(
                rank=current_rank,
                is_top_ranked=is_top,
                is_exact_tie=is_exact_tie,
                evaluation_id=report.evaluation_id,
                candidate_name=report.evaluation.candidate_name,
                source_filename=report.source_filename,
                source_file_type=report.source_file_type,
                weighted_score_percent=item["weighted"],
                required_supported=cov.required_supported,
                required_total=cov.required_total,
                required_coverage_percent=cov.required_coverage_percent,
                preferred_supported=cov.preferred_supported,
                preferred_total=cov.preferred_total,
                preferred_coverage_percent=cov.preferred_coverage_percent,
                overall_supported=cov.overall_supported,
                overall_total=cov.overall_total,
                overall_coverage_percent=cov.overall_coverage_percent,
                verified_required_evidence_count=item["ver_req"],
                verified_preferred_evidence_count=item["ver_pref"],
                verified_evidence_count=item["ver_total"],
                missing_evidence_count=item["missing_count"],
                experience_count=len(report.evaluation.experience),
                relevant_experience_summary=_summarize_experience(report),
                tie_breaker_note=tie_breaker_note,
                rank_explanation=explanation,
                inference_seconds=report.validation.inference_seconds,
                report=report,
            )
        )

    return ranked, methodology
