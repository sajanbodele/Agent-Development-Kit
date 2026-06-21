# Customer Support Agent

This repository contains a conversational graph workflow agent built with **Google ADK (Agent Development Kit) 2.0** and **Gemini 2.5 Flash**.

The agent is designed to act as an automated customer support representative for a shipping company. It classifies incoming queries and routes them to the appropriate specialist agent:
1. **Shipping Queries** (rates, tracking, delivery, returns, shipping options) -> Routed to the enthusiastic and playful `shipping_faq_agent`.
2. **Unrelated Queries** -> Routed to the `decliner_agent` which politely declines to answer.

## Key Features

- **Clean UI**: Uses a custom Python router function node (`classify_and_route`) instead of an LLM agent node, ensuring classification JSON payloads and routing details are hidden from the user-facing chat.
- **Context-Aware Classification**: The router inspects conversation history to resolve pronouns (e.g. "and how to do that from india") and maintain flow.
- **Rate Limit Resilience**: Integrates automatic backoff/retry handling for `429 RESOURCE_EXHAUSTED` rate limits.

---

## Project Structure

```text
├── customer_support_agent/
│   ├── app/
│   │   ├── __init__.py
│   │   └── agent.py          # Core workflow logic & agents
│   ├── .env                  # Environment config
│   ├── agent.py              # Root entrypoint
│   └── requirements.txt      # Dependency specification
├── .gitignore
└── README.md
```

---

## Setup & Running

### 1. Prerequisites
Ensure you have Python 3.10+ installed and your `GEMINI_API_KEY` set up in your environment:
```powershell
$env:GEMINI_API_KEY="your-api-key"
```

### 2. Install Dependencies
Navigate to the root directory and install dependencies:
```powershell
pip install -r customer_support_agent/requirements.txt
```

### 3. Launch Local Web Playground
Start the local ADK web interface playground:
```powershell
adk web customer_support_agent --port 8000
```
Then, open your browser and navigate to the working prototype link: **[http://127.0.0.1:8000](http://127.0.0.1:8000)**.

### 4. Run CLI Interface
You can also run the agent interactively in your command line:
```powershell
$env:PYTHONIOENCODING="utf-8"
adk run customer_support_agent
```
