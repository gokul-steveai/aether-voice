import pytest
from langchain_core.documents import Document as LangChainDocument
from langchain_core.messages import ToolMessage

from app.agent.tools import calculator_tool, current_time_tool, rag_search_tool


def test_calculator_basic_math():
    assert calculator_tool.invoke({"expression": "2 + 3 * 4"}) == "14"
    assert calculator_tool.invoke({"expression": "(10 - 2) / 4"}) == "2.0"


def test_calculator_blocks_deep_exponentiation():
    result = calculator_tool.invoke({"expression": "2**2**2**2**2"})
    assert result.startswith("Error:")
    assert "depth limit" in result


def test_calculator_blocks_large_operands():
    result = calculator_tool.invoke({"expression": "10000000 + 1"})
    assert result.startswith("Error:")


def test_current_time_tool_returns_utc():
    result = current_time_tool.invoke({})
    assert result.endswith("UTC")


@pytest.mark.asyncio
async def test_rag_search_tool_returns_url_citations_only_for_urls(monkeypatch):
    class _StubRAG:
        async def similarity_search(self, query: str, k: int = 4):
            return [
                LangChainDocument(
                    page_content="From web",
                    metadata={
                        "source": "https://example.com/guide",
                        "url": "https://example.com/guide",
                        "title": "Guide",
                    },
                ),
                LangChainDocument(
                    page_content="From local file",
                    metadata={"source": "local_notes.txt"},
                ),
            ]

    monkeypatch.setattr("app.core.dependencies.get_rag_service", lambda: _StubRAG())

    msg = await rag_search_tool.ainvoke(
        {
            "name": "rag_search_tool",
            "args": {"query": "guide"},
            "id": "call_1",
            "type": "tool_call",
        }
    )
    assert isinstance(msg, ToolMessage)
    assert "URL: https://example.com/guide" in str(msg.content)
    assert msg.artifact == [
        {
            "source": "https://example.com/guide",
            "url": "https://example.com/guide",
            "title": "Guide",
        }
    ]
