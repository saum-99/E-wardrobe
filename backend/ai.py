"""The ONLY place that calls an AI model.

Uses Ollama's native /api/chat. Swap providers by changing the env vars
(or by rewriting _chat below).
"""
import base64
import io
import json
import logging
import os
import socket
import urllib.error
import urllib.request

from PIL import Image

log = logging.getLogger("uvicorn.error")  # shows up in the uvicorn console

# Read from environment so the model/provider can be swapped later
AI_BASE_URL = os.environ.get("AI_BASE_URL", "http://localhost:11434")
AI_MODEL = os.environ.get("AI_MODEL", "qwen3-vl:8b-instruct")
# Seconds to wait for one model reply before giving up
AI_TIMEOUT = int(os.environ.get("AI_TIMEOUT", "60"))

AI_UNAVAILABLE = (
    "The AI model is unavailable right now. "
    "Make sure Ollama is running, then try again."
)
AI_TOO_SLOW = (
    "The AI model took too long to respond. "
    "It may still be loading. Please try again in a moment."
)

CATEGORIES = ["top", "bottom", "footwear", "outerwear", "dress", "accessory"]
PATTERNS = ["solid", "striped", "checked", "printed", "floral", "other"]
STYLE_TAGS = ["casual", "office", "party", "date", "travel", "formal"]

MAX_SIDE = 768  # resize long side to this before sending

PROMPT = f"""You are a fashion assistant. Look at the single clothing item in the photo.
Reply with JSON only, using exactly these keys:
- "category": one of {CATEGORIES}
- "subcategory": short lowercase name, e.g. "t-shirt", "jeans", "sneakers"
- "primary_color": the main color as a simple color name, e.g. "navy"
- "secondary_color": second color name, or "" if there is none
- "pattern": one of {PATTERNS}
- "style_tags": a list with any of {STYLE_TAGS}"""


class AIError(Exception):
    """Raised when the model cannot be reached (not for bad model output)."""


def _prepare_image(image_bytes: bytes) -> str:
    """Resize to ~768px on the long side and return base64 JPEG."""
    img = Image.open(io.BytesIO(image_bytes))
    img = img.convert("RGB")  # JPEG needs RGB (drops alpha / palette)
    img.thumbnail((MAX_SIDE, MAX_SIDE))  # keeps aspect ratio, only shrinks
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=85)
    return base64.b64encode(buf.getvalue()).decode()


def _chat(prompt: str, images=None) -> str:
    """Send one message to Ollama (text, optionally with images); return reply text."""
    message = {"role": "user", "content": prompt}
    if images:
        message["images"] = images
    payload = {
        "model": AI_MODEL,
        "stream": False,
        "format": "json",
        "options": {"temperature": 0, "num_ctx": 4096},
        "messages": [message],
    }
    req = urllib.request.Request(
        f"{AI_BASE_URL}/api/chat",
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=AI_TIMEOUT) as resp:
            return json.loads(resp.read())["message"]["content"]
    except Exception as e:  # network error, timeout, unexpected response shape
        log.warning("Model call failed: %r", e)
        raise AIError(AI_TOO_SLOW if _is_timeout(e) else AI_UNAVAILABLE) from e


def _is_timeout(e: Exception) -> bool:
    """True if the error (or the reason inside a URLError) is a timeout."""
    if isinstance(e, urllib.error.URLError):
        e = e.reason
    return isinstance(e, (socket.timeout, TimeoutError))


def check_ai() -> dict:
    """Quick health check: is Ollama reachable, and is AI_MODEL installed?"""
    try:
        with urllib.request.urlopen(f"{AI_BASE_URL}/api/tags", timeout=3) as resp:
            names = [m.get("name", "") for m in json.loads(resp.read()).get("models", [])]
    except Exception:
        return {"reachable": False, "model_available": False}
    # Ollama lists untagged models as "name:latest"
    wanted = {AI_MODEL, f"{AI_MODEL}:latest"}
    return {"reachable": True, "model_available": any(n in wanted for n in names)}


def _clean_text(value) -> str:
    """Lowercase, trimmed string; anything non-string becomes ''."""
    return value.strip().lower() if isinstance(value, str) else ""


def _validate(raw: str) -> dict:
    """Turn the model reply into a safe dict; use defaults for bad values."""
    try:
        data = json.loads(raw)
        if not isinstance(data, dict):
            data = {}
    except (json.JSONDecodeError, TypeError):
        data = {}

    category = _clean_text(data.get("category"))
    pattern = _clean_text(data.get("pattern"))
    tags = data.get("style_tags")
    if not isinstance(tags, list):
        tags = []
    # Keep only allowed tags, no duplicates, original order
    clean_tags = []
    for t in tags:
        t = _clean_text(t)
        if t in STYLE_TAGS and t not in clean_tags:
            clean_tags.append(t)

    return {
        "category": category if category in CATEGORIES else "top",
        "subcategory": _clean_text(data.get("subcategory")),
        "primary_color": _clean_text(data.get("primary_color")),
        "secondary_color": _clean_text(data.get("secondary_color")),
        "pattern": pattern if pattern in PATTERNS else "solid",
        "style_tags": clean_tags,
    }


def analyze_image(image_bytes: bytes) -> dict:
    """Return suggested attributes for a clothing photo.

    Raises AIError if the model can't be reached or the image is unreadable.
    """
    try:
        image_b64 = _prepare_image(image_bytes)
    except Exception as e:  # not a valid image (uploads are checked before this)
        raise AIError("Could not read this image.") from e
    return _validate(_chat(PROMPT, [image_b64]))


# ---------- Outfit ranking (text only, no images) ----------

GENERIC_RATIONALE = "A balanced outfit from your wardrobe."


def _compact(item: dict) -> dict:
    """Short version of an item to keep the prompt small."""
    return {
        "id": item["id"],
        "cat": item["category"],
        "sub": item.get("subcategory") or "",
        "colors": [c for c in (item.get("primary_color"), item.get("secondary_color")) if c],
        "pattern": item.get("pattern") or "",
        "tags": item.get("style_tags") or "",
    }


def _fallback(candidates: list) -> list:
    """First few rule-based candidates with a generic rationale."""
    return [
        {"item_ids": [i["id"] for i in c], "rationale": GENERIC_RATIONALE}
        for c in candidates[:4]
    ]


def _validate_ranking(raw: str, candidates: list) -> list:
    """Keep only outfits that exactly match a real candidate, no duplicates."""
    try:
        data = json.loads(raw)
    except (json.JSONDecodeError, TypeError):
        return []
    # JSON mode usually wraps the list in an object; accept both shapes
    if isinstance(data, dict):
        data = data.get("outfits")
    if not isinstance(data, list):
        return []

    # A candidate is valid by construction (ids exist, no repeated category)
    valid = {frozenset(i["id"] for i in c) for c in candidates}
    result, seen = [], set()
    for entry in data:
        if not isinstance(entry, dict) or not isinstance(entry.get("item_ids"), list):
            continue
        try:
            key = frozenset(int(x) for x in entry["item_ids"])
        except (TypeError, ValueError):
            continue
        if key not in valid or key in seen:
            continue
        seen.add(key)
        rationale = entry.get("rationale")
        if not isinstance(rationale, str) or not rationale.strip():
            rationale = GENERIC_RATIONALE
        result.append({"item_ids": sorted(key), "rationale": rationale.strip()})
        if len(result) == 5:
            break
    return result


def rank_outfits(candidates: list, occasion: str):
    """Pick the best 3-5 candidate outfits for the occasion.

    Returns (outfits, ai_failed). outfits = [{"item_ids": [...], "rationale": str}].
    On any model failure or invalid output, falls back to rule-based outfits.
    """
    # Send each item once, and outfits as lists of ids (saves tokens)
    items = {}
    for c in candidates:
        for i in c:
            items[i["id"]] = _compact(i)
    outfit_ids = [[i["id"] for i in c] for c in candidates]

    prompt = (
        f"You are a stylist. Occasion: {occasion}.\n"
        f"Items: {json.dumps(list(items.values()))}\n"
        f"Candidate outfits (lists of item ids): {json.dumps(outfit_ids)}\n"
        "Choose the best 3 to 5 outfits for this occasion based on color harmony and style. "
        "Only use outfits exactly as listed. Reply with JSON only: "
        '{"outfits":[{"item_ids":[ids],"rationale":"one short sentence"}]}'
    )
    try:
        ranked = _validate_ranking(_chat(prompt), candidates)
    except AIError:
        ranked = []
    if not ranked:
        return _fallback(candidates), True
    return ranked, False


# ---------- "Should I buy this?" style pairing (text only) ----------

def _validate_matches(raw: str, compatible: list):
    """Return a list of valid item ids, or None if the reply is unusable."""
    try:
        data = json.loads(raw)
    except (json.JSONDecodeError, TypeError):
        return None
    ids = data.get("matched_item_ids") if isinstance(data, dict) else None
    if not isinstance(ids, list):
        return None
    valid = {i["id"] for i in compatible}
    result = []
    for x in ids:
        # Reject bools (True == 1) and anything that isn't a known id
        if isinstance(x, int) and not isinstance(x, bool) and x in valid and x not in result:
            result.append(x)
    return result


def pick_matching_items(candidate: dict, compatible: list):
    """Ask the model which compatible items pair well with the candidate.

    Returns (matched_ids, ai_failed). On failure, every compatible item is used.
    """
    if not compatible:
        return [], False
    prompt = (
        "You are a stylist. A shopper is considering buying this item:\n"
        f"{json.dumps(_compact(candidate))}\n"
        f"Items they already own: {json.dumps([_compact(i) for i in compatible])}\n"
        "Which owned items pair well with the new item on color and style? "
        "Only use ids from the owned list. Reply with JSON only: "
        '{"matched_item_ids":[ids]}'
    )
    try:
        matched = _validate_matches(_chat(prompt), compatible)
    except AIError:
        matched = None
    if matched is None:
        return [i["id"] for i in compatible], True
    return matched, False
