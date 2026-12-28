"""Tri-state, zero-coercion JSON Logic expression semantics.

This module is shared by the clause evaluator and exposes the exact operator
rules mirrored in ``packages/rules-engine-ts/src/json_logic.ts``.
"""

from __future__ import annotations

import math
from collections.abc import Mapping

OPERATORS = frozenset(
    {"and", "or", "!", "==", "!=", "<", "<=", ">", ">=", "in", "var"}
)
_UNKNOWN_VALUES = frozenset({"unknown", "UNKNOWN"})


class RuleExpressionError(ValueError):
    """Raised when a scheme rule is malformed or uses an unsupported operator."""


class _Missing:
    """Sentinel for an absent value; distinct from JSON ``null``."""

    __slots__ = ()

    def __repr__(self) -> str:
        return "<MISSING>"


_MISSING = _Missing()


def is_missing_value(value: object) -> bool:
    """Return True for values treated as unanswered by the profile contract."""

    return value is None or (isinstance(value, str) and value in _UNKNOWN_VALUES)


def is_json_number(value: object) -> bool:
    """Return True only for JSON numbers, never for booleans."""

    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(value)
    )


def _is_missing_operand(value: object) -> bool:
    return value is _MISSING or value is None


def _strict_equals(left: object, right: object) -> bool:
    """JSON-type-strict equality with no numeric/string/boolean coercion."""

    if isinstance(left, bool) or isinstance(right, bool):
        return isinstance(left, bool) and isinstance(right, bool) and left is right
    if is_json_number(left) or is_json_number(right):
        return is_json_number(left) and is_json_number(right) and left == right
    if left is None or right is None:
        return left is None and right is None
    if isinstance(left, str) or isinstance(right, str):
        return isinstance(left, str) and isinstance(right, str) and left == right
    if isinstance(left, list) or isinstance(right, list):
        if not isinstance(left, list) or not isinstance(right, list):
            return False
        return len(left) == len(right) and all(
            _strict_equals(a, b) for a, b in zip(left, right, strict=True)
        )
    if isinstance(left, dict) or isinstance(right, dict):
        if not isinstance(left, dict) or not isinstance(right, dict):
            return False
        if set(left) != set(right):
            return False
        return all(_strict_equals(left[key], right[key]) for key in left)
    return left == right


def _lookup_var(profile: Mapping[str, object], raw_path: object) -> object:
    if isinstance(raw_path, str):
        if raw_path in profile:
            value: object = profile[raw_path]
        elif "." in raw_path:
            value = profile
            for part in raw_path.split("."):
                if not isinstance(value, Mapping) or part not in value:
                    return _MISSING
                value = value[part]
        else:
            return _MISSING
    elif isinstance(raw_path, list):
        value = profile
        for part in raw_path:
            if isinstance(value, Mapping):
                key = str(part)
                if key not in value:
                    return _MISSING
                value = value[key]
            elif (
                isinstance(value, list)
                and isinstance(part, int)
                and not isinstance(part, bool)
            ):
                if part < 0 or part >= len(value):
                    return _MISSING
                value = value[part]
            else:
                return _MISSING
    else:
        raise RuleExpressionError("var expects a field name or path list")

    if _is_missing_operand(value) or (
        isinstance(value, str) and value in _UNKNOWN_VALUES
    ):
        return _MISSING
    return value


def _eval_node(node: object, profile: Mapping[str, object]) -> object:
    if isinstance(node, dict):
        if len(node) != 1:
            raise RuleExpressionError("JSON Logic objects must have exactly one operator")
        operator, raw_args = next(iter(node.items()))
        if operator not in OPERATORS:
            raise RuleExpressionError(f"Unsupported JSON Logic operator: {operator}")
        return _eval_operator(operator, raw_args, profile)
    if isinstance(node, list):
        return [_eval_node(item, profile) for item in node]
    return node


def _logical_value(value: object) -> bool | object:
    if _is_missing_operand(value):
        return _MISSING
    if not isinstance(value, bool):
        raise RuleExpressionError("Logical operators require boolean operands")
    return value


def _compare_pair(operator: str, left: object, right: object) -> object:
    if _is_missing_operand(left) or _is_missing_operand(right):
        return _MISSING
    if not (is_json_number(left) and is_json_number(right)):
        return False
    if operator == "<":
        return left < right
    if operator == "<=":
        return left <= right
    if operator == ">":
        return left > right
    return left >= right


def _eval_operator(
    operator: str, raw_args: object, profile: Mapping[str, object]
) -> object:
    raw_list = raw_args if isinstance(raw_args, list) else [raw_args]

    if operator == "var":
        if len(raw_list) != 1:
            raise RuleExpressionError("var expects exactly one field reference")
        return _lookup_var(profile, raw_list[0])

    args = [_eval_node(arg, profile) for arg in raw_list]

    if operator == "!":
        if len(args) != 1:
            raise RuleExpressionError("! expects exactly one operand")
        value = _logical_value(args[0])
        if value is _MISSING:
            return _MISSING
        return not value

    if operator in {"and", "or"}:
        if not args:
            raise RuleExpressionError(f"{operator} expects at least one operand")
        saw_missing = False
        for arg in args:
            value = _logical_value(arg)
            if value is _MISSING:
                saw_missing = True
                continue
            if operator == "and" and value is False:
                return False
            if operator == "or" and value is True:
                return True
        if saw_missing:
            return _MISSING
        return True if operator == "and" else False

    if operator in {"==", "!="}:
        if len(args) != 2:
            raise RuleExpressionError(f"{operator} expects exactly two operands")
        left, right = args
        if _is_missing_operand(left) or _is_missing_operand(right):
            return _MISSING
        equal = _strict_equals(left, right)
        return equal if operator == "==" else not equal

    if operator in {"<", "<=", ">", ">="}:
        if len(args) < 2:
            raise RuleExpressionError(f"{operator} expects at least two operands")
        saw_missing = False
        for left, right in zip(args, args[1:], strict=False):
            result = _compare_pair(operator, left, right)
            if result is False:
                return False
            if result is _MISSING:
                saw_missing = True
        return _MISSING if saw_missing else True

    if operator == "in":
        if len(args) != 2:
            raise RuleExpressionError("in expects exactly two operands")
        needle, haystack = args
        if _is_missing_operand(needle) or _is_missing_operand(haystack):
            return _MISSING
        if isinstance(haystack, str):
            return isinstance(needle, str) and needle in haystack
        if isinstance(haystack, list):
            return any(
                not _is_missing_operand(item) and _strict_equals(needle, item)
                for item in haystack
            )
        return False

    raise RuleExpressionError(f"Unsupported JSON Logic operator: {operator}")


def evaluate_json_logic(
    expression: object, profile: Mapping[str, object]
) -> bool | None:
    """Evaluate a JSON Logic expression; ``None`` represents ``MISSING``."""

    result = _eval_node(expression, profile)
    if _is_missing_operand(result):
        return None
    if not isinstance(result, bool):
        raise RuleExpressionError("JSON Logic condition must evaluate to a boolean")
    return result
