import ast
import operator
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Any

from langchain_core.tools import tool

MAX_EXPONENTIATION_DEPTH = 3
MAX_EXPONENTIATION_VALUE = 10**10
MAX_OPERAND_VALUE = 10**6

BINARY_OPERATORS: dict[
    type[ast.operator], Callable[[int | float, int | float], int | float]
] = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.FloorDiv: operator.floordiv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
}

UNARY_OPERATORS: dict[type[ast.unaryop], Callable[[int | float], int | float]] = {
    ast.USub: operator.neg,
    ast.UAdd: operator.pos,
}


def _extract_url_citation(metadata: dict[str, Any]) -> dict[str, str | None] | None:
    raw_url = metadata.get("url")
    source = str(metadata.get("source", "Unknown"))
    url = (
        str(raw_url)
        if raw_url
        else (source if source.startswith(("http://", "https://")) else None)
    )
    if not url:
        return None
    title = metadata.get("title")
    return {
        "source": source,
        "url": url,
        "title": str(title) if title else None,
    }


@tool(response_format="content_and_artifact")
async def rag_search_tool(query: str) -> tuple[str, list[dict[str, str | None]]]:
    """Search the knowledge base for relevant information about the user's query."""
    from app.core.dependencies import get_rag_service

    results = await get_rag_service().similarity_search(query, k=3)
    if not results:
        return "No relevant information found in the knowledge base.", []

    blocks: list[str] = []
    citations: list[dict[str, str | None]] = []
    seen_urls: set[str] = set()

    for doc in results:
        source = doc.metadata.get("source", "Unknown")
        citation = _extract_url_citation(doc.metadata)
        if citation and citation["url"]:
            url = citation["url"]
            blocks.append(f"Source: {source}\nURL: {url}\nContent: {doc.page_content}")
            if url not in seen_urls:
                seen_urls.add(url)
                citations.append(citation)
        else:
            blocks.append(f"Source: {source}\nContent: {doc.page_content}")

    return "\n\n---\n\n".join(blocks), citations


@tool
def calculator_tool(expression: str) -> str:
    """Evaluate a basic mathematical expression safely."""

    def _eval_node(node: ast.AST, pow_depth: int = 0) -> int | float:
        if isinstance(node, ast.Constant):
            if isinstance(node.value, (int, float)) and not isinstance(
                node.value, bool
            ):
                if abs(node.value) > MAX_OPERAND_VALUE:
                    raise ValueError(f"Operand value too large: {node.value}")
                return node.value
            raise TypeError(f"Invalid constant type: {type(node.value).__name__}")

        if isinstance(node, ast.BinOp):
            op_type = type(node.op)
            if op_type not in BINARY_OPERATORS:
                raise TypeError(f"Operator not allowed: {op_type.__name__}")

            next_depth = pow_depth + 1 if op_type is ast.Pow else pow_depth
            if op_type is ast.Pow and next_depth > MAX_EXPONENTIATION_DEPTH:
                raise ValueError("Exponentiation depth limit exceeded")

            left = _eval_node(node.left, next_depth)
            right = _eval_node(node.right, next_depth)

            if op_type is ast.Pow:
                if abs(left) > 100 or abs(right) > 100:
                    raise ValueError("Base or exponent too large for power operation")
                result = BINARY_OPERATORS[op_type](left, right)
                if abs(result) > MAX_EXPONENTIATION_VALUE:
                    raise ValueError("Result value too large")
                return result

            return BINARY_OPERATORS[op_type](left, right)

        if isinstance(node, ast.UnaryOp):
            unary_op_type = type(node.op)
            if unary_op_type not in UNARY_OPERATORS:
                raise TypeError(f"Operator not allowed: {unary_op_type.__name__}")
            operand = _eval_node(node.operand, pow_depth)
            if unary_op_type is ast.USub and abs(operand) > MAX_OPERAND_VALUE:
                raise ValueError(f"Operand value too large: {operand}")
            return UNARY_OPERATORS[unary_op_type](operand)

        raise TypeError("Expression contains disallowed elements")

    try:
        tree = ast.parse(expression, mode="eval")
        return str(_eval_node(tree.body))
    except (ValueError, SyntaxError, ZeroDivisionError, TypeError, OverflowError) as e:
        return f"Error: {e!s}"


@tool
def current_time_tool() -> str:
    """Return the current UTC date and time."""
    return datetime.now(UTC).strftime("%Y-%m-%d %H:%M:%S UTC")
