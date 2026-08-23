import os
import re
from urllib.parse import quote

import httpx


STHAN_API_URL = "https://api.sthan.io"

STHAN_PROFILE_NAME = os.getenv(
    "STHAN_PROFILE_NAME"
)

STHAN_PROFILE_PASSWORD = os.getenv(
    "STHAN_PROFILE_PASSWORD"
)

_cached_token: str | None = None

STATE_PATTERN = re.compile(
    r"^(.+?)(?:\s*,\s*|\s+)([A-Za-z]{2})$"
)


def normalize_location(
    value: str | None,
) -> str:
    if not isinstance(value, str):
        return ""

    cleaned = " ".join(
        value.strip().split()
    )

    if not cleaned:
        return ""

    match = STATE_PATTERN.match(
        cleaned
    )

    if not match:
        return cleaned

    city = match.group(1).strip()
    state = match.group(2).upper()

    return f"{city}, {state}"


async def _request_token() -> str:
    global _cached_token

    if (
        not STHAN_PROFILE_NAME
        or not STHAN_PROFILE_PASSWORD
    ):
        return ""

    async with httpx.AsyncClient(
        timeout=8.0
    ) as client:
        response = await client.get(
            f"{STHAN_API_URL}/Auth/Token",
            headers={
                "profileName": (
                    STHAN_PROFILE_NAME
                ),
                "profilePassword": (
                    STHAN_PROFILE_PASSWORD
                ),
            },
        )

    response.raise_for_status()

    payload = response.json()

    result = (
        payload.get("Result")
        if isinstance(payload, dict)
        else None
    )

    token = (
        result.get("access_token")
        if isinstance(result, dict)
        else None
    )

    if not isinstance(token, str):
        return ""

    token = token.strip()

    _cached_token = token

    return token


async def _get_token() -> str:
    if _cached_token:
        return _cached_token

    return await _request_token()


async def get_city_suggestions(
    query: str,
) -> list[str]:
    global _cached_token

    cleaned_query = " ".join(
        query.strip().split()
    )

    if len(cleaned_query) < 2:
        return []

    if (
        not STHAN_PROFILE_NAME
        or not STHAN_PROFILE_PASSWORD
    ):
        return []

    token = await _get_token()

    if not token:
        return []

    encoded_query = quote(
        cleaned_query,
        safe="",
    )

    url = (
        f"{STHAN_API_URL}/"
        "AutoComplete/USA/City/"
        "DisplayType/0/"
        f"{encoded_query}"
    )

    async with httpx.AsyncClient(
        timeout=8.0
    ) as client:
        response = await client.get(
            url,
            headers={
                "Authorization": (
                    f"Bearer {token}"
                ),
            },
        )

        if response.status_code == 401:
            _cached_token = None

            token = await _request_token()

            if not token:
                return []

            response = await client.get(
                url,
                headers={
                    "Authorization": (
                        f"Bearer {token}"
                    ),
                },
            )

    response.raise_for_status()

    payload = response.json()

    if isinstance(payload, dict):
        result = payload.get(
            "Result",
            [],
        )
    else:
        result = payload

    if not isinstance(result, list):
        return []

    suggestions: list[str] = []

    for item in result:
        if not isinstance(item, str):
            continue

        normalized = normalize_location(
            item
        )

        if (
            normalized
            and normalized
            not in suggestions
        ):
            suggestions.append(
                normalized
            )

        if len(suggestions) >= 8:
            break

    return suggestions