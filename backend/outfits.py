"""Rule-based outfit building (no AI here). The AI only ranks the result."""
import random

MAX_CANDIDATES = 40
MIN_CANDIDATES = 3  # fewer than this from the occasion-matched pool -> use all items


def _tags(item: dict) -> list:
    """style_tags is stored as 'casual,office'; return it as a list."""
    return [t.strip() for t in (item.get("style_tags") or "").split(",") if t.strip()]


def missing_message(items: list) -> str:
    """Return a message about missing categories, or '' if outfits are possible."""
    cats = {i["category"] for i in items}
    if "dress" in cats:
        return ""
    if "top" not in cats:
        return "Add at least one top or dress to generate outfits."
    if "bottom" not in cats:
        return "Add at least one bottom (or a dress) to generate outfits."
    return ""


def _make_outfits(items: list) -> list:
    """Build up to MAX_CANDIDATES valid, varied outfits from these items."""
    by_cat = {}
    for i in items:
        by_cat.setdefault(i["category"], []).append(i)

    # Base = a dress, or a top + a bottom
    bases = [[d] for d in by_cat.get("dress", [])]
    for t in by_cat.get("top", []):
        for b in by_cat.get("bottom", []):
            bases.append([t, b])
    if not bases:
        return []

    rng = random.Random()
    rng.shuffle(bases)
    shoes = by_cat.get("footwear", [])
    extras = by_cat.get("outerwear", []) + by_cat.get("accessory", [])

    outfits, seen = [], set()
    # A few passes over the bases: each pass picks different shoes/extras,
    # so we spread across many bases instead of repeating one near-duplicate.
    for _ in range(4):
        for base in bases:
            outfit = list(base)
            if shoes:
                outfit.append(rng.choice(shoes))
            # Optional extra: sometimes none
            if extras and rng.random() < 0.6:
                outfit.append(rng.choice(extras))
            key = frozenset(i["id"] for i in outfit)
            if key in seen:
                continue
            seen.add(key)
            outfits.append(outfit)
            if len(outfits) >= MAX_CANDIDATES:
                return outfits
    return outfits


def build_candidates(items: list, occasion: str) -> list:
    """Return a list of outfits (each a list of item dicts) for the occasion.

    Prefers items tagged with the occasion; falls back to all items if that
    gives too few outfits. Never puts two items of the same category together.
    """
    matching = [i for i in items if occasion in _tags(i)]
    candidates = _make_outfits(matching)
    if len(candidates) < MIN_CANDIDATES:
        candidates = _make_outfits(items)
    return candidates


# ---------- "Should I buy this?" helpers (Phase 4) ----------
# These apply the same outfit rules as _make_outfits, but enumerate every
# outfit (no randomness, no MAX_CANDIDATES cap) so the counts are exact.

def _enumerate_with(candidate: dict, items: list):
    """Yield every valid outfit (list of items) that includes the candidate.

    Rules: base = a dress, or a top + a bottom; one footwear if any exists;
    at most one extra (outerwear or accessory); never two of one category.
    """
    by_cat = {}
    for i in list(items) + [candidate]:
        by_cat.setdefault(i["category"], []).append(i)

    bases = [[d] for d in by_cat.get("dress", [])]
    for t in by_cat.get("top", []):
        for b in by_cat.get("bottom", []):
            bases.append([t, b])
    shoes = by_cat.get("footwear", []) or [None]  # None = no footwear available
    extras = [None] + by_cat.get("outerwear", []) + by_cat.get("accessory", [])

    for base in bases:
        for shoe in shoes:
            for extra in extras:
                outfit = base + [x for x in (shoe, extra) if x is not None]
                if any(i is candidate for i in outfit):
                    yield outfit


def compatible_items(candidate: dict, wardrobe: list) -> list:
    """Wardrobe items that appear in at least one valid outfit with the candidate."""
    used = set()
    for outfit in _enumerate_with(candidate, wardrobe):
        used.update(i["id"] for i in outfit)
    return [i for i in wardrobe if i["id"] in used]


def count_outfits(candidate: dict, matched: list) -> int:
    """Exact number of valid outfits with the candidate, using only matched items."""
    return sum(1 for _ in _enumerate_with(candidate, matched))


def example_outfits(candidate: dict, matched: list, n: int = 3) -> list:
    """Up to n random outfits with the candidate, preferring different bases."""
    outfits = list(_enumerate_with(candidate, matched))
    random.shuffle(outfits)
    chosen, used_bases = [], set()
    # First pass: one outfit per distinct base; second pass: fill the rest
    for distinct_only in (True, False):
        for o in outfits:
            if len(chosen) >= n:
                return chosen
            if any(o is c for c in chosen):
                continue
            base = frozenset(
                i["id"] for i in o if i["category"] in ("top", "bottom", "dress")
            )
            if distinct_only and base in used_bases:
                continue
            used_bases.add(base)
            chosen.append(o)
    return chosen


def _similar_sub(a, b) -> bool:
    """Subcategories count as similar if equal or one contains the other."""
    a, b = (a or "").strip().lower(), (b or "").strip().lower()
    return bool(a and b and (a in b or b in a))


# Near colors grouped into families, because the model names the same color
# differently between runs (e.g. "white" one time, "beige" or "cream" the next).
COLOR_FAMILIES = {
    "light neutral": ["white", "cream", "ivory", "beige", "ecru", "offwhite",
                      "oatmeal", "sand", "nude", "bone", "stone"],
    "brown": ["brown", "tan", "camel", "khaki", "taupe", "chocolate", "coffee",
              "mocha", "cognac", "chestnut"],
    "black": ["black", "charcoal", "jet", "onyx"],
    "grey": ["grey", "gray", "silver", "slate", "ash", "heather"],
    "blue": ["blue", "navy", "denim", "cobalt", "indigo", "teal", "turquoise",
             "aqua", "sky", "royal"],
    "green": ["green", "olive", "sage", "mint", "emerald", "forest", "lime"],
    "red": ["red", "burgundy", "maroon", "wine", "crimson", "scarlet", "cherry"],
    "pink": ["pink", "rose", "blush", "fuchsia", "magenta", "coral", "salmon"],
    "orange": ["orange", "rust", "peach", "terracotta", "apricot"],
    "yellow": ["yellow", "mustard", "gold", "lemon"],
    "purple": ["purple", "lavender", "lilac", "violet", "plum", "mauve"],
}


def color_family(color) -> str:
    """Map a color name to its family; unknown colors are their own family.

    "navy blue" -> blue, "off-white" -> light neutral, "teal" -> blue.
    """
    text = (color or "").strip().lower()
    if not text:
        return ""
    words = "".join(c if c.isalpha() else " " for c in text).split()
    words.append(text.replace("-", "").replace(" ", ""))  # "off-white" -> "offwhite"
    for word in words:
        for family, names in COLOR_FAMILIES.items():
            if word in names:
                return family
    return text


def find_similar(candidate: dict, wardrobe: list, limit: int = 6) -> list:
    """Wardrobe items with the same category and color family as the candidate.

    The candidate's primary color family must match the item's primary or
    secondary color family.
    """
    family = color_family(candidate.get("primary_color"))
    if not family:
        return []
    same = [
        i for i in wardrobe
        if i["category"] == candidate["category"]
        and family in (
            color_family(i.get("primary_color")),
            color_family(i.get("secondary_color")),
        )
    ]
    close = [
        i for i in same
        if _similar_sub(i.get("subcategory"), candidate.get("subcategory"))
    ]
    return (close or same)[:limit]
