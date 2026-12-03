"""Pydantic schemas, validation limits, and count calculations for Launchboard."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

WorkflowStatus = Literal["todo", "in_progress", "done"]
CardPriority = Literal["low", "medium", "high"]

MAX_ID_LENGTH = 100
MAX_BOARD_NAME_LENGTH = 120
MAX_LIST_NAME_LENGTH = 120
MAX_CARD_TITLE_LENGTH = 200
MAX_CARD_DESCRIPTION_LENGTH = 2000
MAX_LISTS_PER_BOARD = 20
MAX_CARDS_PER_BOARD = 100


def _validate_non_blank(value: str, field_label: str, max_length: int) -> str:
    if len(value) > max_length:
        raise ValueError(f"{field_label} must be {max_length} characters or fewer.")
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{field_label} must not be blank.")
    return cleaned


class CardInput(BaseModel):
    """Single Kanban card inside a list."""

    model_config = ConfigDict(extra="forbid")

    id: str
    title: str
    description: str | None = None
    priority: CardPriority | None = None

    @field_validator("id")
    @classmethod
    def validate_id(cls, value: str) -> str:
        return _validate_non_blank(value, "Card id", MAX_ID_LENGTH)

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        return _validate_non_blank(value, "Card title", MAX_CARD_TITLE_LENGTH)

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if len(value) > MAX_CARD_DESCRIPTION_LENGTH:
            raise ValueError(
                f"Card description must be {MAX_CARD_DESCRIPTION_LENGTH} characters or fewer."
            )
        cleaned = value.strip()
        return cleaned or None


class BoardListInput(BaseModel):
    """Kanban list belonging to a board."""

    model_config = ConfigDict(extra="forbid")

    id: str
    name: str
    status: WorkflowStatus
    cards: list[CardInput] = Field(default_factory=list)

    @field_validator("id")
    @classmethod
    def validate_id(cls, value: str) -> str:
        return _validate_non_blank(value, "List id", MAX_ID_LENGTH)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        return _validate_non_blank(value, "List name", MAX_LIST_NAME_LENGTH)


class BoardInput(BaseModel):
    """Kanban board payload submitted for AI summarization."""

    model_config = ConfigDict(extra="forbid")

    id: str
    name: str
    lists: list[BoardListInput] = Field(default_factory=list)

    @field_validator("id")
    @classmethod
    def validate_id(cls, value: str) -> str:
        return _validate_non_blank(value, "Board id", MAX_ID_LENGTH)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        return _validate_non_blank(value, "Board name", MAX_BOARD_NAME_LENGTH)

    @model_validator(mode="after")
    def validate_board_limits(self) -> BoardInput:
        if len(self.lists) > MAX_LISTS_PER_BOARD:
            raise ValueError(
                f"Board has {len(self.lists)} lists, which exceeds the limit of "
                f"{MAX_LISTS_PER_BOARD} lists for AI summary."
            )
        total_cards = sum(len(board_list.cards) for board_list in self.lists)
        if total_cards > MAX_CARDS_PER_BOARD:
            raise ValueError(
                f"Board has {total_cards} cards, which exceeds the limit of "
                f"{MAX_CARDS_PER_BOARD} cards for AI summary."
            )
        return self


class SummaryRequest(BaseModel):
    """Request body for POST /api/summary."""

    model_config = ConfigDict(extra="forbid")

    board: BoardInput


class SummaryCounts(BaseModel):
    """Card counts computed deterministically from each list's status."""

    total: int
    todo: int
    in_progress: int
    done: int


class GeminiSummaryPayload(BaseModel):
    """Structured output schema expected from Gemini."""

    completed: list[str] = Field(
        default_factory=list,
        description="Concise summaries of completed cards from done lists.",
    )
    in_progress: list[str] = Field(
        default_factory=list,
        description="Concise summaries of active work from in_progress lists.",
    )
    next_steps: list[str] = Field(
        default_factory=list,
        description="Concise next steps derived from pending cards in todo lists.",
    )


class SummaryResponse(BaseModel):
    """Response body for POST /api/summary."""

    counts: SummaryCounts
    completed: list[str]
    in_progress: list[str]
    next_steps: list[str]


class HealthResponse(BaseModel):
    """Response body for GET /health."""

    status: Literal["ok"] = "ok"


def calculate_counts(board: BoardInput) -> SummaryCounts:
    """Compute card counts strictly from each list's explicit workflow status."""
    counts_by_status = {"todo": 0, "in_progress": 0, "done": 0}
    for board_list in board.lists:
        counts_by_status[board_list.status] += len(board_list.cards)

    total = (
        counts_by_status["todo"]
        + counts_by_status["in_progress"]
        + counts_by_status["done"]
    )
    return SummaryCounts(
        total=total,
        todo=counts_by_status["todo"],
        in_progress=counts_by_status["in_progress"],
        done=counts_by_status["done"],
    )
