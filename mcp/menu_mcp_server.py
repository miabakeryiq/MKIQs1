#!/usr/bin/env python3
"""McKenzie's menu — MCP server.

Lets an AI assistant read and change menu prices and the menu screen layout through the
same backend the editor uses. Every write goes through the backend's admin token and is
saved in its layout history (so it can be rolled back) and in a local audit log.

Environment:
  MENU_API_BASE      backend address            (default https://mckcode.onrender.com)
  MENU_ADMIN_TOKEN   admin token for writes     (unset = read-only tools only)
  MENU_READ_ONLY     "1" = refuse all writes even if a token is set
  MENU_BULK_LIMIT    changes allowed without confirm=true   (default 5)
  MENU_AUDIT_LOG     audit file                 (default ./menu_agent_audit.jsonl)
"""
import json, os, re, time, urllib.request, urllib.error
from datetime import datetime, timezone
try:                                    # MCP Python SDK 2.x
    from mcp.server.mcpserver import MCPServer as FastMCP
except ImportError:                     # MCP Python SDK 1.x
    from mcp.server.fastmcp import FastMCP

API = os.environ.get("MENU_API_BASE", "https://mckcode.onrender.com").rstrip("/")
TOKEN = os.environ.get("MENU_ADMIN_TOKEN", "")
READ_ONLY = os.environ.get("MENU_READ_ONLY", "") == "1"
BULK = int(os.environ.get("MENU_BULK_LIMIT", "5"))
AUDIT = os.environ.get("MENU_AUDIT_LOG", "menu_agent_audit.jsonl")
MAX_PRICE = 500.0

mcp = FastMCP("mckenzies-menu", instructions=(
    "Tools for McKenzie's digital menu screens. Screens: mckenzie-main, mckenzie-operate, mckenzie-middle. "
    "Price keys are item ids (find them with find_items). Always read before writing, and report what you changed. "
    "Changes go live on the TVs within seconds (prices ~5s, layout ~30s). Use history/restore to undo."))


# ── plumbing ─────────────────────────────────────────────────────────────────
class MenuError(Exception):
    pass

def _call(method, path, body=None, auth=False):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + path, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if auth:
        req.add_header("Authorization", "Bearer " + TOKEN)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try:
            msg = json.loads(e.read().decode()).get("error", "")
        except Exception:
            msg = ""
        if e.code == 401:
            raise MenuError("The server rejected the admin token (401). Ask the owner to check MENU_ADMIN_TOKEN.")
        raise MenuError(f"Server said {e.code}: {msg or e.reason}")
    except urllib.error.URLError as e:
        raise MenuError(f"Could not reach the menu server at {API} ({e.reason}). It may be waking up; try again in a minute.")

def _need_write():
    if READ_ONLY:
        raise MenuError("This connection is read-only (MENU_READ_ONLY=1). No changes were made.")
    if not TOKEN:
        raise MenuError("No admin token configured (MENU_ADMIN_TOKEN), so this connection can only read. No changes were made.")

def _audit(action, screen, detail):
    try:
        with open(AUDIT, "a", encoding="utf-8") as f:
            f.write(json.dumps({"at": datetime.now(timezone.utc).isoformat(), "action": action, "screen": screen, "detail": detail}) + "\n")
    except Exception:
        pass

def _screen(s):
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", s or ""):
        raise MenuError(f"Invalid screen id {s!r}. Use list_screens.")
    return s

def _layout(screen):
    return _call("GET", f"/overlay-map/{_screen(screen)}")

def _prices(screen):
    return _call("GET", f"/screens/{_screen(screen)}/prices")

def _wrap(fn):
    try:
        return fn()
    except MenuError as e:
        return {"ok": False, "error": str(e)}


# ── read tools ───────────────────────────────────────────────────────────────
@mcp.tool()
def list_screens() -> dict:
    """List the menu screens and how many priced items each has."""
    return _wrap(lambda: _call("GET", "/screens"))

@mcp.tool()
def get_prices(screen: str) -> dict:
    """Current prices for a screen, as {item_id: price}."""
    return _wrap(lambda: _prices(screen))

@mcp.tool()
def find_items(screen: str, query: str = "") -> dict:
    """Search a screen's items by name/id (case-insensitive; blank = all). Returns id, label, type, position and current price.
    Use this to turn a customer's words ("Jerk Chicken + Mac large") into item ids."""
    def go():
        lay, pr = _layout(screen), _prices(screen)
        words = [w for w in re.split(r"\s+", query.lower().strip()) if w]
        out = []
        for it in lay.get("items", []):
            hay = (it.get("id", "") + " " + it.get("label", "")).lower().replace("_", " ").replace("-", " ")
            if all(w in hay for w in words):
                out.append({"id": it["id"], "label": it.get("label"), "type": it.get("type", "price"),
                            "x": it.get("x"), "y": it.get("y"), "price": pr.get(it["id"])})
        return {"screen": screen, "count": len(out), "items": out[:200], "truncated": len(out) > 200}
    return _wrap(go)

@mcp.tool()
def get_layout(screen: str) -> dict:
    """Full layout of a screen: canvas size, items (id, label, x, y, fontSize, type), and screen effects (snow, dates)."""
    return _wrap(lambda: _layout(screen))

@mcp.tool()
def list_history(screen: str) -> dict:
    """Saved earlier versions of a screen's layout, newest first. Each is the state BEFORE a change was published."""
    return _wrap(lambda: _call("GET", f"/overlay-map/{_screen(screen)}/history"))


# ── write tools ──────────────────────────────────────────────────────────────
@mcp.tool()
def set_prices(screen: str, prices: dict[str, float], confirm: bool = False, dry_run: bool = False) -> dict:
    """Change prices. `prices` maps item id -> new price in dollars, e.g. {"middle_jerk_chicken_mac_m": 17.5}.
    Only the listed items change. Shows old -> new for each. If more than 5 items change, you must pass confirm=true
    (show the owner the preview first). dry_run=true previews without saving. Prices must be 0..500."""
    def go():
        _need_write() if not dry_run else None
        current = _prices(screen)
        changes, errors = [], []
        for k, v in prices.items():
            try:
                nv = round(float(v), 2)
            except Exception:
                errors.append(f"{k}: not a number"); continue
            if not (0 <= nv <= MAX_PRICE):
                errors.append(f"{k}: {nv} is outside 0..{MAX_PRICE:g}"); continue
            if k not in current:
                errors.append(f"{k}: unknown item id for this screen (use find_items)"); continue
            if current[k] != nv:
                changes.append({"id": k, "old": current[k], "new": nv})
        if errors:
            return {"ok": False, "error": "Nothing was changed.", "problems": errors}
        if not changes:
            return {"ok": True, "message": "No prices differ from the current ones; nothing to change."}
        if dry_run:
            return {"ok": True, "dry_run": True, "would_change": changes}
        if len(changes) > BULK and not confirm:
            return {"ok": False, "needs_confirmation": True, "would_change": changes,
                    "message": f"{len(changes)} prices would change. Show this list to the owner and call again with confirm=true."}
        _call("POST", f"/screens/{_screen(screen)}/prices", {c["id"]: c["new"] for c in changes}, auth=True)
        _audit("set_prices", screen, changes)
        return {"ok": True, "changed": changes, "live_in": "about 5 seconds"}
    return _wrap(go)

@mcp.tool()
def add_menu_item(screen: str, name: str, price: float | None = None, sizes: dict[str, float] | None = None, dry_run: bool = False) -> dict:
    """Add a NEW menu item to a screen's price list (same as "Add item" on the middleware page).
    Give either `price` (one price) or `sizes` like {"S": 12, "M": 15, "L": 18}. The item then appears in the editor under
    "Not placed" and in the middleware list; to show it on the TV, place it with edit_layout (add an item with the returned
    id, then it will display that price). Returns the new item ids. Prices must be 0..500."""
    def go():
        if not dry_run: _need_write()
        name_ = name.strip()
        slug_ = re.sub(r"[^a-z0-9]+", "_", name_.lower()).strip("_")
        if not slug_:
            return {"ok": False, "error": "Use letters or numbers in the name."}
        if (price is None) == (not sizes):
            return {"ok": False, "error": "Give either price or sizes (not both, not neither)."}
        current, lay = _prices(screen), _layout(screen)
        ids = list(current) + [i["id"] for i in lay.get("items", [])]
        c = {}
        for i in ids: c[i.split("_")[0]] = c.get(i.split("_")[0], 0) + 1
        top = max(c.items(), key=lambda kv: kv[1]) if c else ("", 0)
        prefix = top[0] + "_" if len(ids) > 5 and top[1] / len(ids) > .6 else ""
        base = prefix + slug_
        variants = [(base, name_, price)] if price is not None else \
            [(f"{base}_{k.lower()}", f"{name_} {k.upper()}", v) for k, v in sizes.items() if k.upper() in ("S", "M", "L", "XL")]
        if not variants:
            return {"ok": False, "error": "sizes must use S, M, L or XL."}
        problems = []
        for vid, vname, v in variants:
            try:
                ok = 0 <= float(v) <= MAX_PRICE
            except Exception:
                ok = False
            if not ok: problems.append(f"{vname}: price must be 0..{MAX_PRICE:g}")
            if vid in current: problems.append(f"{vname}: already exists ({vid}); use set_prices to change its price")
        if problems:
            return {"ok": False, "error": "Nothing was added.", "problems": problems}
        added = [{"id": vid, "name": vname, "price": round(float(v), 2)} for vid, vname, v in variants]
        if dry_run:
            return {"ok": True, "dry_run": True, "would_add": added}
        try: cur = _call("GET", f"/screens/{_screen(screen)}/menu-state").get("labels", {})
        except MenuError: cur = {}
        _call("POST", f"/screens/{_screen(screen)}/menu-state",
              {"prices": {a["id"]: a["price"] for a in added}, "labels": {**cur, **{a["id"]: a["name"] for a in added}}}, auth=True)
        _audit("add_menu_item", screen, added)
        return {"ok": True, "added": added, "live_in": "price list: immediately; on the TV only after the item is placed with edit_layout"}
    return _wrap(go)

@mcp.tool()
def edit_layout(screen: str, ops: list[dict], confirm: bool = False, dry_run: bool = False) -> dict:
    """Edit a screen's design with a batch of operations, applied in order. Operations:
      {"op":"move","ids":[...],"dx":0,"dy":10}                      shift items by pixels
      {"op":"set","ids":[...],"x":..,"y":..,"fontSize":..,"label":..,"size":..,"color":..,"align":..,"bg":..}   set fields
      {"op":"align","ids":[...],"axis":"x"|"y"}                    line items up (average position)
      {"op":"distribute","ids":[...],"axis":"x"|"y"}               space 3+ items evenly
      {"op":"add","item":{"id":..,"label":..,"x":..,"y":..,"fontSize":..,"type":"item"|"label"|"fx","fx":"tree|snowman|gingerbread"}}
      type "item" = a menu item NAME drawn over the video (label = the text, fontSize ~28 matches the menu, color dark|white|gold|red|#hex,
      align left|center (left: x is the text's left edge), bg true|"#hex" = backing box that hides a name printed in the video). type "label" = yellow heading text.
      {"op":"duplicate","ids":[...]}   {"op":"delete","ids":[...]}   (delete requires confirm=true)
      {"op":"effects","snow":true,"snowCount":36,"from":"2026-12-01","until":"2027-01-02"}   (dates YYYY-MM-DD)
    Canvas is 1080 x 1780. Positions are pixels from the top-left. Item ids must exist (find_items). The previous layout
    is saved in history first. dry_run=true checks the ops without saving."""
    def go():
        _need_write() if not dry_run else None
        lay = _layout(screen)
        ids = {i["id"] for i in lay.get("items", [])}
        problems, touched = [], set()
        for n, o in enumerate(ops, 1):
            kind = o.get("op")
            if kind not in ("move", "set", "align", "distribute", "add", "duplicate", "delete", "effects"):
                problems.append(f"op {n}: unknown op {kind!r}"); continue
            if kind in ("move", "set", "align", "distribute", "duplicate", "delete"):
                oid = o.get("ids") or ([o["id"]] if o.get("id") else [])
                if not oid:
                    problems.append(f"op {n} ({kind}): needs ids"); continue
                bad = [i for i in oid if i not in ids]
                if bad:
                    problems.append(f"op {n} ({kind}): unknown item ids {bad[:5]}"); continue
                touched.update(oid)
            if kind == "move" and not all(isinstance(o.get(k, 0), (int, float)) for k in ("dx", "dy")):
                problems.append(f"op {n}: dx/dy must be numbers")
            if kind == "effects":
                for k in ("from", "until"):
                    if o.get(k) and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(o[k])):
                        problems.append(f"op {n}: {k} must be YYYY-MM-DD")
            if kind == "add":
                it = o.get("item") or {}
                if not it.get("id"):
                    problems.append(f"op {n}: add needs item.id")
                elif it["id"] in ids:
                    problems.append(f"op {n}: item id {it['id']} already exists")
        if problems:
            return {"ok": False, "error": "Nothing was changed.", "problems": problems}
        deletes = sum(len(o.get("ids") or [o.get("id")]) for o in ops if o.get("op") == "delete")
        if dry_run:
            return {"ok": True, "dry_run": True, "ops": len(ops), "items_affected": len(touched), "deletes": deletes}
        if (deletes or len(touched) > BULK * 4) and not confirm:
            return {"ok": False, "needs_confirmation": True,
                    "message": f"This touches {len(touched)} items and deletes {deletes}. Tell the owner what will change, then call again with confirm=true."}
        before = _call("GET", f"/overlay-map/{_screen(screen)}/history").get("versions", [])
        res = _call("POST", f"/overlay-map/{_screen(screen)}/ops", {"ops": ops}, auth=True)
        hist = _call("GET", f"/overlay-map/{_screen(screen)}/history").get("versions", [])
        undo = hist[0]["version"] if hist and (not before or hist[0]["version"] != before[0]["version"]) else None
        _audit("edit_layout", screen, {"ops": ops, "undo_version": undo})
        return {"ok": True, "ops_applied": len(ops), "item_count": res.get("itemCount"),
                "undo_with": {"tool": "restore_version", "version": undo}, "live_in": "about 30 seconds"}
    return _wrap(go)

@mcp.tool()
def set_snow(screen: str, on: bool, snow_count: int = 36, show_from: str = "", switch_off_after: str = "") -> dict:
    """Turn the falling-snow effect on/off for a screen, optionally with start/end dates (YYYY-MM-DD, inclusive).
    snow_count 5..80 (light..heavy). Convenience wrapper around edit_layout."""
    op = {"op": "effects", "snow": bool(on), "snowCount": max(5, min(80, int(snow_count)))}
    if show_from: op["from"] = show_from
    if switch_off_after: op["until"] = switch_off_after
    return edit_layout(screen, [op])

@mcp.tool()
def restore_version(screen: str, version: str, confirm: bool = False) -> dict:
    """Roll a screen's layout back to a saved version from list_history (or the undo_with version a change returned).
    Requires confirm=true. The current layout is saved to history first, so a restore can itself be undone."""
    def go():
        _need_write()
        if not confirm:
            return {"ok": False, "needs_confirmation": True, "message": f"Restoring {version} replaces the live layout. Confirm with the owner, then call again with confirm=true."}
        _call("POST", f"/overlay-map/{_screen(screen)}/restore/{re.sub(r'[^A-Za-z0-9_-]', '', version)}", {}, auth=True)
        _audit("restore_version", screen, {"version": version})
        return {"ok": True, "restored": version, "live_in": "about 30 seconds"}
    return _wrap(go)


if __name__ == "__main__":
    mcp.run()
