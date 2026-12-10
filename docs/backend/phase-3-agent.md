# Phase 3: Agentic Orchestration & LLM Integration

## Objective
Implement agentic reasoning, tool calling, and RAG synthesis using LangGraph and free-tier LLM APIs (Groq API / Google Gemini API).

---

## Technical Stack
- **Orchestration Framework:** LangGraph (`StateGraph`, `MessagesState`)
- **LLM Provider:** Groq API (`llama-3.3-70b-versatile` or `llama-3.1-8b-instant`) via OpenAI-compatible SDK
- **Memory Management:** SQLite conversation history persistence integrated into LangGraph state

---

## Detailed Step-by-Step Implementation Plan

### 1. LLM Client Wrapper (`backend/app/services/llm.py`)
- Initialize `OpenAI` client configured with Groq base URL (`https://api.groq.com/openai/v1`) and API key.
- Provide structured generation and tool-calling support.

### 2. Tools Definition (`backend/app/agent/tools.py`)
- **`rag_search_tool`**: Searches the ChromaDB vector store for domain knowledge.
- **`calculator_tool`**: Evaluates mathematical expressions safely.
- **`current_time_tool`**: Returns current timestamp and timezone.

### 3. LangGraph Agent Workflow (`backend/app/agent/graph.py`)
- **State Schema:**
  ```python
  class AgentState(TypedDict):
      messages: Annotated[list[BaseMessage], add_messages]
      retrieved_context: str
      session_id: str
  ```
- **Nodes:**
  1. **`router_node`**: Analyzes user prompt and decides whether tool calling / RAG retrieval is required.
  2. **`retriever_node`**: Executes `rag_search_tool` if query requires document knowledge.
  3. **`agent_node`**: Calls Groq LLM with conversation history, retrieved context, and available tools.
  4. **`tools_node`**: Executes tool calls requested by the LLM.

### 4. Integration with Chat API (`backend/app/routers/chat.py`)
- Invoke LangGraph compiled graph with user input and session ID.
- Stream or return final assistant response.
- Save user and assistant messages to SQLite database.

---

## Verification & Testing
- Run test prompt requiring document retrieval.
- Verify tool invocation logs and correct RAG context injection.
- Ensure conversational memory persists across multiple turns.
