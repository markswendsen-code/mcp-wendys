# @striderlabs/mcp-wendys

MCP (Model Context Protocol) server connector for Wendy's. Enables AI agents to search the menu, view nutrition info, find locations, and place mobile orders.

## Tools

| Tool | Description |
|------|-------------|
| `search_menu_items` | Search menu by name, category, or keyword |
| `get_item_nutrition` | Get calorie and nutrition info for an item |
| `find_nearby_locations` | Find nearby Wendy's restaurants |
| `add_to_order` | Add items to the mobile order cart |
| `apply_offer` | Apply promo/deal codes to the order |
| `place_order` | Place the order (pickup, delivery, drive-thru) |
| `check_order_status` | Check the status of a placed order |

## Usage

### With Claude Desktop

Add to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "wendys": {
      "command": "npx",
      "args": ["-y", "@striderlabs/mcp-wendys"]
    }
  }
}
```

### Direct execution

```bash
npx @striderlabs/mcp-wendys
```

## Example interactions

- "Search for chicken sandwiches on the Wendy's menu"
- "How many calories are in the Baconator?"
- "Find Wendy's near 90210"
- "Add a Dave's Double and a large Frosty to my order"
- "Apply promo code FROSTY1"
- "Place my order at location WEN001 for pickup"
- "Check the status of order WEN-123456-789"

## Requirements

- Node.js 18+
- Playwright (for browser automation)

## License

MIT
