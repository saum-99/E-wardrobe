import io
import logging
import os
import uuid
from pathlib import Path
from typing import List, Optional

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from ai import (
    AI_BASE_URL,
    AI_MODEL,
    STYLE_TAGS,
    AIError,
    analyze_image,
    check_ai,
    pick_matching_items,
    rank_outfits,
)
from database import Base, engine, get_db
from models import Item, SavedOutfit
from outfits import (
    build_candidates,
    color_family,
    compatible_items,
    count_outfits,
    example_outfits,
    find_similar,
    missing_message,
)

log = logging.getLogger("uvicorn.error")  # shows up in the uvicorn console

# Create tables on startup
Base.metadata.create_all(bind=engine)

UPLOAD_DIR = Path(__file__).parent / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

app = FastAPI(title="E-Wardrobe API")

app.add_middleware(
    CORSMiddleware,
    # Both hostnames — browsers treat localhost and 127.0.0.1 as different origins
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------- Consistent JSON errors: always {"detail": "<message>"} ----------

@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    """Turn FastAPI's nested validation list into one readable sentence."""
    messages = []
    for err in exc.errors():
        field = str(err.get("loc", ["", "field"])[-1])
        if err.get("type") == "missing":
            messages.append(f"Missing field: {field}")
        else:
            messages.append(f"Invalid value for {field}: {err.get('msg', 'invalid')}")
    return JSONResponse(status_code=422, content={"detail": "; ".join(messages) or "Invalid request."})


@app.exception_handler(Exception)
async def unexpected_error(request: Request, exc: Exception):
    """Last resort: log the real error, send a friendly message."""
    log.error("Unexpected error on %s %s", request.method, request.url.path, exc_info=exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "Something went wrong on the server. Please try again."},
    )


# ---------- Upload checks ----------

MAX_PHOTO_MB = 10
ALLOWED_FORMATS = {"JPEG": ".jpg", "PNG": ".png", "WEBP": ".webp"}


async def read_photo(photo: UploadFile):
    """Read and check an uploaded photo. Returns (bytes, file extension).

    Only JPG, PNG and WebP up to MAX_PHOTO_MB are accepted; the real file
    content is checked, not just the name.
    """
    contents = await photo.read()
    if not contents:
        raise HTTPException(status_code=400, detail="The photo is empty.")
    if len(contents) > MAX_PHOTO_MB * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail=f"This photo is larger than {MAX_PHOTO_MB} MB. Please use a smaller image.",
        )
    name = (photo.filename or "").lower()
    ctype = (photo.content_type or "").lower()
    if name.endswith((".heic", ".heif")) or "heic" in ctype or "heif" in ctype:
        raise HTTPException(
            status_code=415,
            detail="iPhone HEIC photos aren't supported. Export it as JPG, "
            "or set iPhone Camera › Formats › Most Compatible.",
        )
    try:
        fmt = Image.open(io.BytesIO(contents)).format
    except Exception:
        fmt = None
    if fmt not in ALLOWED_FORMATS:
        raise HTTPException(status_code=415, detail="Only JPG, PNG or WebP photos are supported.")
    return contents, ALLOWED_FORMATS[fmt]


def save_photo(contents: bytes, ext: str) -> str:
    """Write photo bytes to uploads/ and return its /uploads/<file> path."""
    filename = f"{uuid.uuid4().hex}{ext}"
    with open(UPLOAD_DIR / filename, "wb") as f:
        f.write(contents)
    return f"/uploads/{filename}"


@app.get("/health")
def health(db: Session = Depends(get_db)):
    """Report whether the database and the AI model (Ollama) are reachable."""
    try:
        db.execute(text("SELECT 1"))
        database = True
    except Exception:
        database = False
    ai = check_ai()

    problems = []
    if not database:
        problems.append("The database can't be opened.")
    if not ai["reachable"]:
        problems.append(f"Ollama isn't reachable at {AI_BASE_URL}.")
    elif not ai["model_available"]:
        problems.append(f"Model {AI_MODEL} isn't installed (run: ollama pull {AI_MODEL}).")
    return {
        "database": database,
        "ai": ai["reachable"],
        "ai_model": ai["model_available"],
        "message": " ".join(problems),
    }


def item_to_dict(item: Item) -> dict:
    return {
        "id": item.id,
        "image_path": item.image_path,
        "category": item.category,
        "subcategory": item.subcategory,
        "primary_color": item.primary_color,
        "secondary_color": item.secondary_color,
        "pattern": item.pattern,
        "style_tags": item.style_tags,
        "created_at": item.created_at.isoformat() if item.created_at else None,
        # Color families (e.g. "navy" -> "blue") for the wardrobe color filter
        "color_families": sorted(
            {f for f in (color_family(item.primary_color), color_family(item.secondary_color)) if f}
        ),
    }


class OutfitRequest(BaseModel):
    occasion: str


# ---------- Saved outfits ----------

class SaveOutfitRequest(BaseModel):
    occasion: str
    item_ids: List[int]
    rationale: str = ""


def _parse_ids(text_ids: str) -> list:
    """'3,7,12' -> [3, 7, 12]"""
    return [int(x) for x in (text_ids or "").split(",") if x.strip().isdigit()]


def saved_outfit_to_dict(outfit: SavedOutfit, by_id: dict) -> dict:
    """Saved outfit with the items that still exist; missing ones are counted."""
    ids = _parse_ids(outfit.item_ids)
    items = [by_id[i] for i in ids if i in by_id]
    missing = len(ids) - len(items)
    return {
        "id": outfit.id,
        "occasion": outfit.occasion,
        "item_ids": ids,
        "rationale": outfit.rationale or "",
        "created_at": outfit.created_at.isoformat() if outfit.created_at else None,
        "items": items,
        "missing_count": missing,
        "incomplete": missing > 0,
    }


@app.post("/outfits/saved")
def save_outfit(body: SaveOutfitRequest, db: Session = Depends(get_db)):
    """Save an outfit. Saving the same outfit twice returns the existing one."""
    if body.occasion not in STYLE_TAGS:
        raise HTTPException(status_code=400, detail="Unknown occasion")
    ids = sorted(set(body.item_ids))
    if not ids:
        raise HTTPException(status_code=400, detail="An outfit needs at least one item.")
    found = db.query(Item).filter(Item.id.in_(ids)).all()
    if len(found) != len(ids):
        raise HTTPException(
            status_code=404,
            detail="Some items in this outfit no longer exist. Generate outfits again.",
        )
    by_id = {i.id: item_to_dict(i) for i in found}
    key = ",".join(str(i) for i in ids)

    existing = (
        db.query(SavedOutfit)
        .filter(SavedOutfit.occasion == body.occasion, SavedOutfit.item_ids == key)
        .first()
    )
    if existing:
        return saved_outfit_to_dict(existing, by_id)

    outfit = SavedOutfit(occasion=body.occasion, item_ids=key, rationale=body.rationale.strip() or None)
    db.add(outfit)
    db.commit()
    db.refresh(outfit)
    return saved_outfit_to_dict(outfit, by_id)


@app.get("/outfits/saved")
def list_saved_outfits(db: Session = Depends(get_db)):
    """All saved outfits, newest first, with current item details."""
    by_id = {i.id: item_to_dict(i) for i in db.query(Item).all()}
    outfits = db.query(SavedOutfit).order_by(SavedOutfit.created_at.desc()).all()
    return [saved_outfit_to_dict(o, by_id) for o in outfits]


@app.delete("/outfits/saved/{outfit_id}")
def delete_saved_outfit(outfit_id: int, db: Session = Depends(get_db)):
    """Delete a saved outfit (its items stay in the wardrobe)."""
    outfit = db.query(SavedOutfit).filter(SavedOutfit.id == outfit_id).first()
    if not outfit:
        raise HTTPException(status_code=404, detail="Saved outfit not found")
    db.delete(outfit)
    db.commit()
    return {"ok": True, "id": outfit_id}


@app.post("/outfits/generate")
async def generate_outfits(body: OutfitRequest, db: Session = Depends(get_db)):
    """Build rule-based outfits for an occasion, then let the AI pick the best."""
    if body.occasion not in STYLE_TAGS:
        raise HTTPException(status_code=400, detail="Unknown occasion")

    items = [item_to_dict(i) for i in db.query(Item).all()]
    message = missing_message(items)
    if message:
        return {"outfits": [], "ai_failed": False, "message": message}

    candidates = build_candidates(items, body.occasion)
    ranked, ai_failed = await run_in_threadpool(rank_outfits, candidates, body.occasion)

    # Attach full item details so the client can show photos
    by_id = {i["id"]: i for i in items}
    outfits = [
        {"items": [by_id[x] for x in r["item_ids"]], "rationale": r["rationale"]}
        for r in ranked
    ]
    return {"outfits": outfits, "ai_failed": ai_failed, "message": ""}


@app.post("/buy-check")
async def buy_check(photo: UploadFile = File(...), db: Session = Depends(get_db)):
    """How well would a not-yet-owned item fit the wardrobe? Saves nothing."""
    contents, _ = await read_photo(photo)
    try:
        attrs = await run_in_threadpool(analyze_image, contents)
    except AIError as e:
        raise HTTPException(status_code=503, detail=str(e))

    # Temporary item: never stored, no photo on the server
    candidate = {"id": "candidate", "image_path": None, **attrs}
    result = {
        "candidate": candidate,
        "matched_count": 0,
        "outfit_count": 0,
        "matched_items": [],
        "example_outfits": [],
        "similar_items": [],
        "ai_failed": False,
        "message": "",
    }

    wardrobe = [item_to_dict(i) for i in db.query(Item).all()]
    if not wardrobe:
        result["message"] = "Your wardrobe is empty. Add some items first to see how this fits."
        return result

    result["similar_items"] = find_similar(candidate, wardrobe)
    compatible = compatible_items(candidate, wardrobe)
    if not compatible:
        result["message"] = (
            "Nothing in your wardrobe can be styled with this yet. "
            "You may be missing a matching top, bottom or dress."
        )
        return result

    matched_ids, ai_failed = await run_in_threadpool(pick_matching_items, candidate, compatible)
    matched = [i for i in compatible if i["id"] in set(matched_ids)]
    result["ai_failed"] = ai_failed
    result["matched_items"] = matched
    result["matched_count"] = len(matched)
    if matched:
        result["outfit_count"] = count_outfits(candidate, matched)
        result["example_outfits"] = [
            {"items": o} for o in example_outfits(candidate, matched)
        ]
    return result


@app.post("/items/analyze")
async def analyze_item(photo: UploadFile = File(...)):
    """Suggest attributes for a photo using the AI model. Saves nothing."""
    contents, _ = await read_photo(photo)
    try:
        # analyze_image is blocking, so run it in a worker thread
        return await run_in_threadpool(analyze_image, contents)
    except AIError as e:
        raise HTTPException(status_code=503, detail=str(e))


@app.post("/items")
async def create_item(
    photo: UploadFile = File(...),
    category: str = Form(...),
    subcategory: str = Form(""),
    primary_color: str = Form(""),
    secondary_color: str = Form(""),
    pattern: str = Form(""),
    style_tags: str = Form(""),
    db: Session = Depends(get_db),
):
    """Upload a clothing photo and create a wardrobe item."""
    contents, ext = await read_photo(photo)  # checked before anything is written
    # Stored as /uploads/<filename> so clients can load it directly
    image_path = save_photo(contents, ext)

    item = Item(
        image_path=image_path,
        category=category,
        subcategory=subcategory or None,
        primary_color=primary_color or None,
        secondary_color=secondary_color or None,
        pattern=pattern or None,
        style_tags=style_tags or None,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item_to_dict(item)


@app.get("/items")
def list_items(category: Optional[str] = None, db: Session = Depends(get_db)):
    """List all items, optionally filtered by category."""
    query = db.query(Item)
    if category:
        query = query.filter(Item.category == category)
    items = query.order_by(Item.created_at.desc()).all()
    return [item_to_dict(item) for item in items]


@app.get("/items/{item_id}")
def get_item(item_id: int, db: Session = Depends(get_db)):
    """Fetch a single item by id."""
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    return item_to_dict(item)


@app.put("/items/{item_id}")
async def update_item(
    item_id: int,
    category: str = Form(...),
    subcategory: str = Form(""),
    primary_color: str = Form(""),
    secondary_color: str = Form(""),
    pattern: str = Form(""),
    style_tags: str = Form(""),
    photo: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
):
    """Update item fields; optionally replace the photo."""
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    # Replace photo if a new file was sent
    if photo is not None and photo.filename:
        # Check the new photo first, so a bad upload keeps the old one
        contents, ext = await read_photo(photo)
        if item.image_path:
            old = UPLOAD_DIR / Path(item.image_path).name
            if old.is_file():
                os.remove(old)
        item.image_path = save_photo(contents, ext)

    item.category = category
    item.subcategory = subcategory or None
    item.primary_color = primary_color or None
    item.secondary_color = secondary_color or None
    item.pattern = pattern or None
    item.style_tags = style_tags or None

    db.commit()
    db.refresh(item)
    return item_to_dict(item)


@app.delete("/items/{item_id}")
def delete_item(item_id: int, db: Session = Depends(get_db)):
    """Delete an item and its photo file from disk."""
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    # Remove photo file if it exists under uploads/
    if item.image_path:
        # image_path looks like /uploads/<filename>
        filename = Path(item.image_path).name
        file_path = UPLOAD_DIR / filename
        if file_path.is_file():
            os.remove(file_path)

    db.delete(item)
    db.commit()
    return {"ok": True, "id": item_id}


# Mount static uploads AFTER API routes so /items is not shadowed
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")
