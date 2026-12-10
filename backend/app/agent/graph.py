from typing import Any

from langchain_core.messages import AIMessage, BaseMessage, SystemMessage
from langchain_core.runnables import Runnable
from langchain_openai import ChatOpenAI
from langgraph.graph import START, StateGraph
from langgraph.prebuilt import ToolNode, tools_condition
from pydantic import SecretStr

from app.agent.state import AgentState
from app.agent.tools import calculator_tool, current_time_tool, rag_search_tool
from app.core.config import settings

tools = [rag_search_tool, calculator_tool, current_time_tool]
tool_node = ToolNode(tools)

_cached_model: tuple[str, str, Runnable[Any, BaseMessage]] | None = None


def get_model() -> Runnable[Any, BaseMessage] | None:
    global _cached_model
    if not settings.GROQ_API_KEY:
        return None

    if (
        _cached_model is not None
        and _cached_model[0] == settings.GROQ_API_KEY
        and _cached_model[1] == settings.GROQ_MODEL
    ):
        return _cached_model[2]

    model = ChatOpenAI(
        model=settings.GROQ_MODEL,
        api_key=SecretStr(settings.GROQ_API_KEY),
        base_url="https://api.groq.com/openai/v1",
        temperature=0,
        timeout=settings.LLM_TIMEOUT_SECONDS,
        max_retries=settings.LLM_MAX_RETRIES,
    ).bind_tools(tools)

    _cached_model = (settings.GROQ_API_KEY, settings.GROQ_MODEL, model)
    return model


SYSTEM_PROMPT = (
    "You are a helpful AI assistant. When answering using information retrieved "
    "from a URL source, always include the source URL as a citation."
)


async def call_model(state: AgentState) -> dict[str, list[BaseMessage]]:
    model = get_model()
    if model is None:
        return {
            "messages": [
                AIMessage(
                    content="I'm currently unavailable due to missing API credentials. "
                    "Please contact the administrator to set up the GROQ_API_KEY environment variable."
                )
            ]
        }

    messages = state.messages
    if not messages or not isinstance(messages[0], SystemMessage):
        messages = [SystemMessage(content=SYSTEM_PROMPT), *messages]

    response = await model.ainvoke(messages)
    return {"messages": [response]}


def build_agent_graph():
    workflow = StateGraph(AgentState)
    workflow.add_node("agent", call_model)
    workflow.add_node("tools", tool_node)
    workflow.add_edge(START, "agent")
    workflow.add_conditional_edges("agent", tools_condition)
    workflow.add_edge("tools", "agent")
    return workflow.compile()


agent_graph = build_agent_graph()
