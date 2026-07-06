"""
LLM Provider Factory
====================
Reads LLM_PROVIDER env var ("gemini" or "openai") and returns the
appropriate LangChain chat model.  Drop in any node that needs an LLM.

Switch providers in .env:
    LLM_PROVIDER=gemini   → uses GEMINI_API_KEY
    LLM_PROVIDER=openai   → uses OPENAI_API_KEY
"""

import os
from functools import lru_cache
from langchain_core.language_models.chat_models import BaseChatModel


@lru_cache(maxsize=1)
def get_llm(temperature: float = 0.2) -> BaseChatModel:
    """
    Return a cached LangChain chat model based on the LLM_PROVIDER env var.
    Supports 'gemini' (default) and 'openai'.
    """
    provider = os.getenv("LLM_PROVIDER", "gemini").lower().strip()

    if provider == "openai":
        from langchain_openai import ChatOpenAI

        api_key = os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise EnvironmentError(
                "LLM_PROVIDER is 'openai' but OPENAI_API_KEY is not set in your .env file."
            )
        model_name = os.getenv("OPENAI_MODEL", "gpt-4o")
        return ChatOpenAI(
            model=model_name,
            temperature=temperature,
            api_key=api_key,
        )

    elif provider == "gemini":
        from langchain_google_genai import ChatGoogleGenerativeAI

        api_key = os.getenv("GEMINI_API_KEY")
        if not api_key:
            raise EnvironmentError(
                "LLM_PROVIDER is 'gemini' but GEMINI_API_KEY is not set in your .env file."
            )
        model_name = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")
        return ChatGoogleGenerativeAI(
            model=model_name,
            temperature=temperature,
            google_api_key=api_key,
        )

    else:
        raise ValueError(
            f"Unknown LLM_PROVIDER='{provider}'. "
            "Set LLM_PROVIDER to 'gemini' or 'openai' in your .env file."
        )


def get_llm_provider_name() -> str:
    """Return a human-readable name for the active LLM provider."""
    provider = os.getenv("LLM_PROVIDER", "gemini").lower().strip()
    model_map = {
        "gemini": f"Google Gemini ({os.getenv('GEMINI_MODEL', 'gemini-1.5-flash')})",
        "openai": f"OpenAI ({os.getenv('OPENAI_MODEL', 'gpt-4o')})",
    }
    return model_map.get(provider, provider)
