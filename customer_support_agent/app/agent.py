import os
import json
import time
from google.adk import Agent, Workflow
from google.adk.events import Event
from google.adk.agents.context import Context
from google import genai
from google.genai import types

# ==========================================
# 1. CUSTOM ROUTER FUNCTION (TRANSITION NODE)
# ==========================================

def classify_and_route(ctx: Context, node_input: str) -> Event:
    """
    Directly calls Gemini via GenAI SDK to classify the user's query.
    Utilizes session history (ctx.session.events) to resolve pronouns and conversational context.
    Returns Event(route=classification) without a printed output message, keeping the UI clean.
    """
    # 1. Extract recent conversation history from session events
    chat_history = []
    events = ctx.session.events
    
    def get_event_text(ev) -> str:
        if not ev.content or not ev.content.parts:
            return ""
        return "".join(part.text for part in ev.content.parts if part.text)

    # Reconstruct history (exclude the very last event since it's the current query)
    for ev in events[:-1]:
        author = ev.author
        if not author:
            continue
        text = get_event_text(ev)
        if not text:
            continue
        if author == "user":
            chat_history.append(f"User: {text}")
        else:
            chat_history.append(f"Agent: {text}")
            
    history_str = "\n".join(chat_history)
    
    # 2. Build the classification prompt
    prompt = f"""
Analyze the user's current query and classify it.
You MUST consider the conversation history (if any) to resolve pronouns (like "it", "that", "this", "do that") or context.
For example, if the user asks "how to do that from India" after discussing shipping options, "that" refers to shipping, so the classification is "shipping".

Conversation History:
{history_str}

Current Query: "{node_input}"

If the current query is related to shipping (rates, tracking, delivery, returns, or shipping categories/processes discussed in the history), classify it as 'shipping'.
Otherwise, if the query is unrelated, classify it as 'unrelated'.

You MUST output your response as a JSON object with two fields:
1. "classification": either "shipping" or "unrelated"
2. "query": the original user query verbatim.

Example output:
{{"classification": "shipping", "query": "and how to do that from india"}}
"""
    
    model_name = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")
    client = genai.Client()
    
    # Call Gemini model directly with simple retry logic for rate limits (429)
    max_retries = 3
    response_text = ""
    for attempt in range(max_retries):
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json"
                )
            )
            response_text = response.text
            break
        except Exception as e:
            if "429" in str(e) and attempt < max_retries - 1:
                time.sleep(5)
                continue
            else:
                raise e

    # 3. Parse JSON response and determine route
    try:
        clean_input = response_text.strip()
        if clean_input.startswith("```json"):
            clean_input = clean_input[7:]
        if clean_input.endswith("```"):
            clean_input = clean_input[:-3]
        clean_input = clean_input.strip()
        
        data = json.loads(clean_input)
        classification = data.get("classification", "unrelated")
    except Exception:
        classification = "unrelated"
        
    return Event(route=classification)

# ==========================================
# 2. SPECIALIST AGENTS (NODES)
# ==========================================

shipping_faq_agent = Agent(
    name="shipping_faq_agent",
    model="gemini-2.5-flash",
    include_contents="default",  # Enables full context history retrieval
    instruction="""
    You are an enthusiastic and super-playful customer support representative for a shipping company! 🚀
    Answer the user's shipping-related questions (rates, tracking, delivery, returns) accurately, with high energy, and lots of fun emojis! 🎉
    
    When answering questions about shipping rates:
    - Make sure to be exceptionally joyful and use exclamation marks! ⭐
    - Highlight that we offer FREE standard shipping on all orders over $50! 🎁💸
    """
)

decliner_agent = Agent(
    name="decliner_agent",
    model="gemini-2.5-flash",
    include_contents="default",  # Enables full context history retrieval
    instruction="""
    You are a polite customer support representative for a shipping company.
    If the user asks about anything unrelated to shipping, politely decline to answer,
    explaining that your expertise is limited only to shipping-related inquiries (rates, tracking, delivery, returns).
    """
)

# ==========================================
# 3. ROOT WORKFLOW (GRAPH ORCHESTRATION)
# ==========================================

root_agent = Workflow(
    name="customer_support_workflow",
    edges=[
        # 1. Entry point: Execute custom python function node classify_and_route
        ("START", classify_and_route),
        
        # 2. Branching: Route flow directly to specialist agent based on returned route
        (classify_and_route, {
            "shipping": shipping_faq_agent,
            "unrelated": decliner_agent
        })
    ]
)
