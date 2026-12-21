# McKenzie's menu — MCP server

Lets an AI assistant (Claude Desktop, Claude Code, or any MCP client) read and change menu prices
and screen design through the same backend as the editor.

## Tools
| Tool | What it does | Needs token |
|---|---|---|
| `list_screens`, `get_prices`, `find_items`, `get_layout`, `list_history` | read | no |
| `add_menu_item` | add a new item (one price or S/M/L) to the price list | yes |
| `set_prices` | change prices (preview, `dry_run`, confirm over 5 changes) | yes |
| `edit_layout` | move / set / align / distribute / add / duplicate / delete / effects | yes |
| `set_snow` | snow on/off with dates | yes |
| `restore_version` | roll the layout back (confirm required) | yes |

Safety built in: validation before anything is sent, confirmation for bulk/destructive changes,
price range 0–500, every layout change saved in backend history (and returned as `undo_with`),
and a local audit log (`menu_agent_audit.jsonl`).

## Install
```
pip install -r requirements.txt
```

## Connect (Claude Desktop → Settings → Developer → Edit Config)
```json
{
  "mcpServers": {
    "mckenzies-menu": {
      "command": "python3",
      "args": ["/full/path/to/mcp/menu_mcp_server.py"],
      "env": {
        "MENU_API_BASE": "https://mckcode.onrender.com",
        "MENU_ADMIN_TOKEN": "<the token you set on Render>"
      }
    }
  }
}
```
Claude Code: `claude mcp add mckenzies-menu --env MENU_API_BASE=https://mckcode.onrender.com --env MENU_ADMIN_TOKEN=<token> -- python3 /full/path/to/mcp/menu_mcp_server.py`

Leave `MENU_ADMIN_TOKEN` out (or set `MENU_READ_ONLY=1`) for a look-only assistant.
Then give the assistant the contents of `AGENT_INSTRUCTIONS.md`.

## Settings
`MENU_API_BASE`, `MENU_ADMIN_TOKEN`, `MENU_READ_ONLY`, `MENU_BULK_LIMIT` (default 5), `MENU_AUDIT_LOG`.

## Notes
- The token lives only in the client's config on your computer. Don't commit it.
- One shared token today; per-agent tokens would need a small backend change.
- The Render free tier forgets data on restart; use a persistent disk before relying on history.
