# Wardrobe App (website first)
Personal digital wardrobe website. Users upload clothing photos, browse
them with filters, generate outfits by occasion, and check whether a new
item pairs with what they own.

Stack: FastAPI + SQLAlchemy + SQLite (backend), React + Vite + Tailwind
(frontend). Photos saved in backend/uploads. No auth (single user).
AI (later phases): Anthropic API, called from the backend only.

Item fields: id, image_path, category (top/bottom/footwear/outerwear/
dress/accessory), subcategory, primary_color, secondary_color, pattern
(solid/striped/checked/printed/floral/other), style_tags (casual/office/
party/date/travel/formal), created_at.

Phases: 1 CRUD + grid, 2 AI tagging, 3 outfit generator, 4 "should I
buy this" check, 5 polish.
Rules: simple code, comments, no extra libraries, one phase at a time.


Read CLAUDE.md and the existing backend. Do ONLY Phase 2: AI tagging.
First show me a short plan and wait for my OK.

Requirements:
- Create backend/ai.py as the ONLY place that calls an AI model. Expose
  analyze_image(image_bytes) returning a dict with: category (top/bottom/
  footwear/outerwear/dress/accessory), subcategory, primary_color,
  secondary_color, pattern (solid/striped/checked/printed/floral/other),
  style_tags (subset of casual/office/party/date/travel/formal).
- Use Ollama's native /api/chat at http://localhost:11434 with model
  qwen3-vl:8b-instruct, temperature 0, JSON output, and options.num_ctx
  = 4096 to keep memory low. Resize the image to about 768px on the long
  side before sending.
- Validate the reply: if JSON is malformed or a value is outside the
  allowed lists, fall back to safe defaults instead of crashing.
- Read model name and URL from environment variables so I can swap
  providers later.
- Add POST /items/analyze (multipart photo, returns suggested attributes,
  saves nothing).
- Frontend: on the Add Item page, after choosing a photo, call
  /items/analyze, show a loading state, pre-fill the form, let me edit,
  then save with the existing POST /items. If analysis fails, show the
  manual form with a small message.
Don't add any other features. Tell me how to test it.

Read the existing code. Do ONLY Phase 3: outfit generator.
Show me a plan first and wait for approval.

1. backend/outfits.py: build_candidates(items, occasion) creates valid
   combos: one top OR one dress; plus one bottom if a top was used; plus
   one footwear if any exists; optionally one outerwear or accessory.
   Never two items of the same category. Prefer items whose style_tags
   include the occasion (fall back to all items if too few). Cap at 40
   candidates, varied rather than near-duplicates.
2. backend/ai.py: add rank_outfits(candidates, occasion) using the same
   Ollama env settings, temperature 0, JSON output, TEXT ONLY (no images).
   Send compact item data (id, category, subcategory, colors, pattern,
   tags). Ask it to choose the best 3-5 outfits for the occasion based
   on color harmony and style, and return
   [{"item_ids":[...],"rationale":"one short sentence"}].
3. Validate: ids must exist, no repeated category, no duplicate outfits.
   If the model fails or the output is invalid, fall back to the first
   few rule-based candidates with a generic rationale and an "ai_failed"
   flag.
4. POST /outfits/generate {occasion} returns outfits with full item
   details and photo URLs. If the wardrobe lacks required categories,
   return a clear message about what's missing.
5. Frontend: an Outfits page with occasion chips, a Generate button, a
   loading state, and outfit cards showing item photos together plus the
   rationale. Show a small note if ai_failed.

No saving, no buy check, no other features. Tell me how to test it.

Phase-4: The existing code, especially backend/ai.py
(analyze_image, rank_outfits) and backend/outfits.py. Do ONLY Phase 4:
the "Should I buy this?" check. Show me a plan first and wait for
approval. Reuse existing functions instead of duplicating logic.

Backend:
1. POST /buy-check (multipart photo). Steps:
   a. Tag the photo with the existing analyze_image(). Do NOT save the
      photo or create an item.
   b. Treat the result as a temporary "candidate" item (id "candidate").
   c. Structural pairing in code: find wardrobe items that can be worn
      with the candidate under the same outfit rules as Phase 3 (top or
      dress, bottom if a top is used, footwear, optional outerwear or
      accessory, never two of the same category).
   d. Style pairing with the model: add a function in ai.py that sends
      the candidate plus those structurally compatible items (text only,
      no images) and asks which ones pair well on color and style.
      Return {"matched_item_ids":[...]}. Validate the ids. If the model
      fails, use all structurally compatible items and set ai_failed.
   e. Count outfits in CODE, not with the model: the number of valid
      outfits that include the candidate, built only from matched items.
      Use a separate counting function so Phase 3's 40-candidate cap
      doesn't affect the count.
   f. Pick 2-3 example outfits that include the candidate.
   g. Similar-item warning in code: list wardrobe items with the same
      category and primary color (and a similar subcategory if
      possible), so I can see if I already own something like it.
2. Response: candidate attributes, matched_count, outfit_count,
   matched items with photo URLs, example outfits, similar_items,
   ai_failed.

Frontend:
3. Add a "Should I buy this?" link in the existing navigation and a
   page that: uploads a photo with a preview, shows a loading state,
   then shows a summary like "Works with 6 items you own and creates 8
   outfits", a grid of matched items, the example outfits, and a
   "You already own something similar" section if similar_items isn't
   empty.
4. Buttons: "Add to wardrobe" opens the pre-filled Add Item form (the
   photo is kept in the browser, saved with the existing POST /items
   only after I confirm), and "Not buying" resets the page.
5. Friendly messages for an empty wardrobe, no matches, or ai_failed.

Don't change Phase 1-3 behavior, add libraries, or add other features.
Tell me how to test it.