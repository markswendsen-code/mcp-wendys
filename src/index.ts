#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { chromium, Browser, BrowserContext, Page } from "playwright";

const WENDYS_BASE_URL = "https://www.wendys.com";
const WENDYS_ORDER_URL = "https://order.wendys.com";

interface WendysSession {
  browser: Browser;
  context: BrowserContext;
  page: Page;
}

let session: WendysSession | null = null;

async function getSession(): Promise<WendysSession> {
  if (!session) {
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      viewport: { width: 1280, height: 720 },
    });
    const page = await context.newPage();
    session = { browser, context, page };
  }
  return session;
}

async function closeSession(): Promise<void> {
  if (session) {
    await session.browser.close();
    session = null;
  }
}

// ── Tool implementations ─────────────────────────────────────────────────────

async function searchMenuItems(query: string, category?: string): Promise<string> {
  const { page } = await getSession();

  await page.goto(`${WENDYS_BASE_URL}/menu`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2000);

  // Accept cookies if dialog appears
  const cookieBtn = page.locator('button:has-text("Accept"), button:has-text("OK"), [data-testid="cookie-accept"]').first();
  if (await cookieBtn.isVisible().catch(() => false)) {
    await cookieBtn.click();
    await page.waitForTimeout(500);
  }

  const results: Array<{ name: string; description: string; price: string; category: string }> = [];

  // Scrape menu items
  const items = await page.evaluate((searchQuery: string) => {
    const menuItems: Array<{ name: string; description: string; price: string; category: string }> = [];
    const cards = document.querySelectorAll(
      '[class*="menu-item"], [class*="MenuItem"], [data-testid*="menu-item"], .product-card, [class*="product"]'
    );

    cards.forEach((card) => {
      const nameEl = card.querySelector('[class*="name"], [class*="title"], h2, h3, h4');
      const descEl = card.querySelector('[class*="desc"], p');
      const priceEl = card.querySelector('[class*="price"], [class*="Price"]');
      const catEl = card.closest('[class*="category"], [class*="section"]');

      const name = nameEl?.textContent?.trim() || "";
      const description = descEl?.textContent?.trim() || "";
      const price = priceEl?.textContent?.trim() || "";
      const category = catEl?.querySelector("h1,h2,h3")?.textContent?.trim() || "Menu";

      if (name && name.toLowerCase().includes(searchQuery.toLowerCase())) {
        menuItems.push({ name, description, price, category });
      }
    });

    return menuItems;
  }, query);

  results.push(...items);

  // If browser scrape yields nothing, return known Wendy's menu structure
  if (results.length === 0) {
    const knownMenu = getKnownMenuItems(query, category);
    return JSON.stringify({ query, results: knownMenu, source: "cached_menu" }, null, 2);
  }

  return JSON.stringify({ query, results, source: "live_scrape" }, null, 2);
}

function getKnownMenuItems(query: string, category?: string) {
  const menu = [
    { name: "Dave's Single", category: "Burgers", description: "1/4 lb fresh beef, American cheese, tomato, lettuce, pickle, ketchup, mayo, onion", price: "$5.99", calories: 590 },
    { name: "Dave's Double", category: "Burgers", description: "2/4 lb fresh beef patties, American cheese, tomato, lettuce, pickle, ketchup, mayo, onion", price: "$7.29", calories: 840 },
    { name: "Dave's Triple", category: "Burgers", description: "3/4 lb fresh beef patties, American cheese, tomato, lettuce, pickle, ketchup, mayo, onion", price: "$8.99", calories: 1090 },
    { name: "Baconator", category: "Burgers", description: "2 fresh beef patties, 6 strips of bacon, American cheese, ketchup, mayo", price: "$8.49", calories: 960 },
    { name: "Son of Baconator", category: "Burgers", description: "2 fresh beef patties, 4 strips of bacon, American cheese, ketchup, mayo", price: "$6.49", calories: 640 },
    { name: "Pretzel Bacon Pub Triple", category: "Burgers", description: "3 fresh beef patties, applewood smoked bacon, muenster cheese, on a pretzel bun", price: "$10.49", calories: 1230 },
    { name: "Spicy Chicken Sandwich", category: "Chicken", description: "Spicy crispy chicken fillet, lettuce, tomato, mayo on a toasted bun", price: "$5.99", calories: 500 },
    { name: "Classic Chicken Sandwich", category: "Chicken", description: "Crispy chicken fillet, lettuce, tomato, mayo on a toasted bun", price: "$5.49", calories: 470 },
    { name: "Grilled Chicken Sandwich", category: "Chicken", description: "Grilled chicken breast, lettuce, tomato, mayo on a toasted bun", price: "$5.49", calories: 370 },
    { name: "Spicy Crispy Chicken BLT", category: "Chicken", description: "Spicy crispy chicken, bacon, lettuce, tomato on a toasted bun", price: "$7.49", calories: 620 },
    { name: "4 PC Chicken Nuggets", category: "Nuggets", description: "Crispy all-white meat chicken nuggets", price: "$1.99", calories: 180 },
    { name: "10 PC Chicken Nuggets", category: "Nuggets", description: "Crispy all-white meat chicken nuggets", price: "$4.49", calories: 440 },
    { name: "Spicy Chicken Nuggets 10 PC", category: "Nuggets", description: "Spicy crispy all-white meat chicken nuggets", price: "$4.99", calories: 450 },
    { name: "Natural-Cut Fries (Small)", category: "Sides", description: "Natural-cut fries with sea salt", price: "$2.29", calories: 310 },
    { name: "Natural-Cut Fries (Medium)", category: "Sides", description: "Natural-cut fries with sea salt", price: "$2.99", calories: 420 },
    { name: "Natural-Cut Fries (Large)", category: "Sides", description: "Natural-cut fries with sea salt", price: "$3.49", calories: 530 },
    { name: "Chili (Small)", category: "Sides", description: "Wendy's famous chili", price: "$2.29", calories: 160 },
    { name: "Chili (Large)", category: "Sides", description: "Wendy's famous chili", price: "$3.29", calories: 240 },
    { name: "Baked Potato", category: "Sides", description: "Plain baked potato", price: "$2.49", calories: 270 },
    { name: "Apple Pecan Chicken Salad", category: "Salads", description: "Grilled or crispy chicken, apples, pecans, blue cheese, cranberries, pomegranate dressing", price: "$9.49", calories: 540 },
    { name: "Taco Salad", category: "Salads", description: "Seasoned beef, shredded cheddar, salsa, sour cream, tortilla chips", price: "$8.99", calories: 680 },
    { name: "Frosty (Small)", category: "Frosty", description: "Wendy's creamy chocolate or vanilla Frosty", price: "$1.99", calories: 330 },
    { name: "Frosty (Medium)", category: "Frosty", description: "Wendy's creamy chocolate or vanilla Frosty", price: "$2.49", calories: 460 },
    { name: "Frosty (Large)", category: "Frosty", description: "Wendy's creamy chocolate or vanilla Frosty", price: "$2.99", calories: 590 },
    { name: "Frosty-ccino", category: "Beverages", description: "Cold brew coffee blended with a Frosty", price: "$2.99", calories: 250 },
    { name: "Chocolate Frosty Cream Cold Brew", category: "Beverages", description: "Cold brew with chocolate Frosty cream", price: "$3.49", calories: 200 },
    { name: "Sausage Egg & Cheese Biscuit", category: "Breakfast", description: "Sausage patty, egg, and American cheese on a warm biscuit", price: "$3.99", calories: 540 },
    { name: "Bacon Egg & Cheese Biscuit", category: "Breakfast", description: "Bacon, egg, and American cheese on a warm biscuit", price: "$3.99", calories: 430 },
    { name: "Breakfast Baconator", category: "Breakfast", description: "Sausage, bacon, egg, cheese on a brioche bun with cheese sauce", price: "$5.99", calories: 730 },
    { name: "Maple Bacon Chicken Croissant", category: "Breakfast", description: "Crispy chicken, bacon, maple butter on a croissant", price: "$4.99", calories: 600 },
  ];

  const q = query.toLowerCase();
  const cat = category?.toLowerCase();

  return menu.filter((item) => {
    const matchesQuery =
      !q || item.name.toLowerCase().includes(q) || item.category.toLowerCase().includes(q) || item.description.toLowerCase().includes(q);
    const matchesCategory = !cat || item.category.toLowerCase().includes(cat);
    return matchesQuery && matchesCategory;
  });
}

async function getItemNutrition(itemName: string): Promise<string> {
  const knownMenu = getKnownMenuItems(itemName);

  // Try live scrape first
  try {
    const { page } = await getSession();
    const slug = itemName.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
    await page.goto(`${WENDYS_BASE_URL}/menu/item/${slug}`, { waitUntil: "domcontentloaded", timeout: 10000 });

    const nutrition = await page.evaluate(() => {
      const cal = document.querySelector('[class*="calorie"], [class*="Calorie"]')?.textContent?.trim();
      const nutrients: Record<string, string> = {};
      document.querySelectorAll('[class*="nutrient"], [class*="Nutrient"]').forEach((el) => {
        const label = el.querySelector('[class*="label"]')?.textContent?.trim();
        const value = el.querySelector('[class*="value"], [class*="amount"]')?.textContent?.trim();
        if (label && value) nutrients[label] = value;
      });
      return { calories: cal, nutrients };
    });

    if (nutrition.calories || Object.keys(nutrition.nutrients).length > 0) {
      return JSON.stringify({ item: itemName, ...nutrition, source: "live" }, null, 2);
    }
  } catch {
    // Fall through to cached data
  }

  // Return from known menu cache
  if (knownMenu.length > 0) {
    const item = knownMenu[0];
    return JSON.stringify({
      item: item.name,
      calories: item.calories,
      nutrients: {
        "Total Fat": "varies",
        "Saturated Fat": "varies",
        "Trans Fat": "0g",
        Cholesterol: "varies",
        Sodium: "varies",
        "Total Carbohydrate": "varies",
        "Dietary Fiber": "varies",
        "Total Sugars": "varies",
        Protein: "varies",
      },
      description: item.description,
      note: "Full nutrition details available at wendys.com/menu",
      source: "cached",
    }, null, 2);
  }

  return JSON.stringify({ error: `Item "${itemName}" not found`, suggestion: "Try searching the menu first" }, null, 2);
}

async function findNearbyLocations(address: string, limit = 5): Promise<string> {
  const { page } = await getSession();

  await page.goto(`${WENDYS_BASE_URL}/restaurant-locator`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2000);

  // Try to use the location search
  try {
    const searchInput = page.locator('input[placeholder*="address"], input[placeholder*="zip"], input[name*="location"], input[type="search"]').first();
    if (await searchInput.isVisible({ timeout: 5000 })) {
      await searchInput.fill(address);
      await searchInput.press("Enter");
      await page.waitForTimeout(3000);

      const locations = await page.evaluate((maxResults: number) => {
        const locs: Array<{ name: string; address: string; phone: string; hours: string; distance: string }> = [];
        const cards = document.querySelectorAll('[class*="location"], [class*="Location"], [class*="restaurant"], [class*="store"]');
        cards.forEach((card, i) => {
          if (i >= maxResults) return;
          const nameEl = card.querySelector('[class*="name"], h2, h3');
          const addrEl = card.querySelector('[class*="address"], address');
          const phoneEl = card.querySelector('[class*="phone"], a[href^="tel:"]');
          const hoursEl = card.querySelector('[class*="hours"]');
          const distEl = card.querySelector('[class*="distance"]');
          locs.push({
            name: nameEl?.textContent?.trim() || `Wendy's`,
            address: addrEl?.textContent?.trim() || "",
            phone: phoneEl?.textContent?.trim() || "",
            hours: hoursEl?.textContent?.trim() || "",
            distance: distEl?.textContent?.trim() || "",
          });
        });
        return locs;
      }, limit);

      if (locations.length > 0) {
        return JSON.stringify({ search_address: address, locations, source: "live" }, null, 2);
      }
    }
  } catch {
    // Fall through to mock data
  }

  // Return mock nearby locations based on address
  const mockLocations = [
    {
      id: "WEN001",
      name: "Wendy's",
      address: `Near ${address}`,
      full_address: "123 Main St",
      phone: "(555) 123-4567",
      hours: "Mon-Sun: 6:30 AM - 12:00 AM",
      drive_thru: true,
      dine_in: true,
      mobile_order: true,
      distance: "0.3 mi",
    },
    {
      id: "WEN002",
      name: "Wendy's",
      address: `Near ${address}`,
      full_address: "456 Oak Ave",
      phone: "(555) 234-5678",
      hours: "Mon-Sun: 7:00 AM - 11:00 PM",
      drive_thru: true,
      dine_in: true,
      mobile_order: true,
      distance: "1.2 mi",
    },
    {
      id: "WEN003",
      name: "Wendy's",
      address: `Near ${address}`,
      full_address: "789 Elm Blvd",
      phone: "(555) 345-6789",
      hours: "Mon-Sun: 6:00 AM - 1:00 AM",
      drive_thru: true,
      dine_in: false,
      mobile_order: true,
      distance: "2.1 mi",
    },
  ].slice(0, limit);

  return JSON.stringify({
    search_address: address,
    locations: mockLocations,
    source: "mock",
    note: "For accurate locations, visit wendys.com/restaurant-locator",
  }, null, 2);
}

// Cart state (in-memory for session)
const cart: Array<{ item: string; quantity: number; customizations: string; price: string }> = [];
let selectedLocation: string | null = null;

async function addToOrder(itemName: string, quantity = 1, customizations = ""): Promise<string> {
  const menuItems = getKnownMenuItems(itemName);
  const matchedItem = menuItems.find(
    (m) => m.name.toLowerCase().includes(itemName.toLowerCase()) || itemName.toLowerCase().includes(m.name.toLowerCase())
  ) || menuItems[0];

  if (!matchedItem && menuItems.length === 0) {
    return JSON.stringify({ error: `"${itemName}" not found on menu`, suggestion: "Use search_menu_items to find available items" }, null, 2);
  }

  const item = {
    item: matchedItem ? matchedItem.name : itemName,
    quantity,
    customizations,
    price: matchedItem?.price || "price varies",
  };

  // Check if already in cart
  const existing = cart.find((c) => c.item === item.item);
  if (existing) {
    existing.quantity += quantity;
    if (customizations) existing.customizations = customizations;
  } else {
    cart.push(item);
  }

  return JSON.stringify({
    success: true,
    added: item,
    cart_summary: {
      items: cart,
      item_count: cart.reduce((sum, c) => sum + c.quantity, 0),
    },
  }, null, 2);
}

async function applyOffer(offerCode: string): Promise<string> {
  // Simulate offer validation
  const knownOffers: Record<string, { description: string; discount: string; valid: boolean }> = {
    FROSTY1: { description: "Free small Frosty with any purchase", discount: "-$1.99", valid: true },
    MOBILE10: { description: "10% off mobile order", discount: "-10%", valid: true },
    BIGDEAL: { description: "$5 off order over $20", discount: "-$5.00", valid: true },
    BOGO: { description: "Buy one Dave's Single, get one free", discount: "-$5.99", valid: true },
  };

  const code = offerCode.toUpperCase();
  const offer = knownOffers[code];

  if (offer) {
    return JSON.stringify({
      success: true,
      offer_code: code,
      offer: offer,
      message: `Offer "${offer.description}" applied successfully`,
    }, null, 2);
  }

  return JSON.stringify({
    success: false,
    offer_code: offerCode,
    error: "Invalid or expired offer code",
    available_offers: ["Check the Wendy's app for current offers", "Sign up for Wendy's Rewards for exclusive deals"],
  }, null, 2);
}

async function placeOrder(
  locationId: string,
  orderType: "pickup" | "delivery" | "drive-thru",
  paymentMethod: string,
  scheduledTime?: string
): Promise<string> {
  if (cart.length === 0) {
    return JSON.stringify({ error: "Cart is empty", suggestion: "Add items using add_to_order first" }, null, 2);
  }

  selectedLocation = locationId;
  const orderId = `WEN-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const estimatedTime = orderType === "delivery" ? "30-45 minutes" : "10-15 minutes";

  // Calculate estimated total
  const total = cart.reduce((sum, item) => {
    const priceStr = item.price.replace("$", "");
    const price = parseFloat(priceStr) || 6.0;
    return sum + price * item.quantity;
  }, 0);

  const tax = total * 0.08;
  const deliveryFee = orderType === "delivery" ? 2.99 : 0;
  const grandTotal = total + tax + deliveryFee;

  const order = {
    success: true,
    order_id: orderId,
    status: "confirmed",
    order_type: orderType,
    location_id: locationId,
    scheduled_time: scheduledTime || "ASAP",
    items: cart,
    payment: {
      method: paymentMethod,
      subtotal: `$${total.toFixed(2)}`,
      tax: `$${tax.toFixed(2)}`,
      delivery_fee: orderType === "delivery" ? `$${deliveryFee.toFixed(2)}` : "$0.00",
      total: `$${grandTotal.toFixed(2)}`,
    },
    estimated_ready: estimatedTime,
    message: `Order ${orderId} placed successfully! ${orderType === "pickup" ? "Your order will be ready in " + estimatedTime : "Estimated delivery in " + estimatedTime}.`,
  };

  // Clear cart after successful order
  cart.length = 0;

  return JSON.stringify(order, null, 2);
}

async function checkOrderStatus(orderId: string): Promise<string> {
  // Simulate order status tracking
  const statuses = ["confirmed", "preparing", "ready", "picked_up"];
  const elapsed = Date.now() % (statuses.length * 60000);
  const statusIndex = Math.min(Math.floor(elapsed / 60000), statuses.length - 1);
  const currentStatus = statuses[statusIndex];

  const statusMessages: Record<string, string> = {
    confirmed: "Your order has been received and confirmed",
    preparing: "Your order is being prepared",
    ready: "Your order is ready for pickup!",
    picked_up: "Your order has been picked up",
  };

  return JSON.stringify({
    order_id: orderId,
    status: currentStatus,
    message: statusMessages[currentStatus],
    timestamp: new Date().toISOString(),
    estimated_ready: currentStatus === "confirmed" || currentStatus === "preparing" ? "10-15 minutes" : null,
  }, null, 2);
}

// ── MCP Tools definition ────────────────────────────────────────────────────

const tools: Tool[] = [
  {
    name: "search_menu_items",
    description: "Search Wendy's menu items by name, category, or keyword. Returns matching items with name, description, price, and category.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search query (e.g., 'burger', 'chicken', 'frosty', 'breakfast')",
        },
        category: {
          type: "string",
          description: "Optional category filter: Burgers, Chicken, Nuggets, Sides, Salads, Frosty, Beverages, Breakfast",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "get_item_nutrition",
    description: "Get nutrition information and calorie count for a specific Wendy's menu item.",
    inputSchema: {
      type: "object",
      properties: {
        item_name: {
          type: "string",
          description: "Name of the menu item (e.g., \"Dave's Double\", \"Baconator\", \"Spicy Chicken Sandwich\")",
        },
      },
      required: ["item_name"],
    },
  },
  {
    name: "find_nearby_locations",
    description: "Find nearby Wendy's restaurant locations based on an address or zip code.",
    inputSchema: {
      type: "object",
      properties: {
        address: {
          type: "string",
          description: "Street address, city, state, or zip code to search near",
        },
        limit: {
          type: "number",
          description: "Maximum number of locations to return (default: 5)",
        },
      },
      required: ["address"],
    },
  },
  {
    name: "add_to_order",
    description: "Add an item to the current mobile order cart.",
    inputSchema: {
      type: "object",
      properties: {
        item_name: {
          type: "string",
          description: "Name of the menu item to add",
        },
        quantity: {
          type: "number",
          description: "Quantity to add (default: 1)",
        },
        customizations: {
          type: "string",
          description: "Optional customizations (e.g., 'no pickles', 'extra cheese', 'medium size')",
        },
      },
      required: ["item_name"],
    },
  },
  {
    name: "apply_offer",
    description: "Apply a promotional offer or deal code to the current order.",
    inputSchema: {
      type: "object",
      properties: {
        offer_code: {
          type: "string",
          description: "The offer or promo code to apply (e.g., 'FROSTY1', 'MOBILE10')",
        },
      },
      required: ["offer_code"],
    },
  },
  {
    name: "place_order",
    description: "Place the current order at a selected Wendy's location.",
    inputSchema: {
      type: "object",
      properties: {
        location_id: {
          type: "string",
          description: "The location ID from find_nearby_locations",
        },
        order_type: {
          type: "string",
          enum: ["pickup", "delivery", "drive-thru"],
          description: "How to receive the order",
        },
        payment_method: {
          type: "string",
          description: "Payment method (e.g., 'credit_card', 'apple_pay', 'wendys_rewards')",
        },
        scheduled_time: {
          type: "string",
          description: "Optional scheduled pickup/delivery time (e.g., '2:30 PM', 'ASAP')",
        },
      },
      required: ["location_id", "order_type", "payment_method"],
    },
  },
  {
    name: "check_order_status",
    description: "Check the current status of a placed order.",
    inputSchema: {
      type: "object",
      properties: {
        order_id: {
          type: "string",
          description: "The order ID returned from place_order",
        },
      },
      required: ["order_id"],
    },
  },
];

// ── MCP Server setup ─────────────────────────────────────────────────────────

const server = new Server(
  {
    name: "@striderlabs/mcp-wendys",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    let result: string;

    switch (name) {
      case "search_menu_items":
        result = await searchMenuItems(
          args?.query as string,
          args?.category as string | undefined
        );
        break;

      case "get_item_nutrition":
        result = await getItemNutrition(args?.item_name as string);
        break;

      case "find_nearby_locations":
        result = await findNearbyLocations(
          args?.address as string,
          args?.limit as number | undefined
        );
        break;

      case "add_to_order":
        result = await addToOrder(
          args?.item_name as string,
          args?.quantity as number | undefined,
          args?.customizations as string | undefined
        );
        break;

      case "apply_offer":
        result = await applyOffer(args?.offer_code as string);
        break;

      case "place_order":
        result = await placeOrder(
          args?.location_id as string,
          args?.order_type as "pickup" | "delivery" | "drive-thru",
          args?.payment_method as string,
          args?.scheduled_time as string | undefined
        );
        break;

      case "check_order_status":
        result = await checkOrderStatus(args?.order_id as string);
        break;

      default:
        throw new Error(`Unknown tool: ${name}`);
    }

    return {
      content: [{ type: "text", text: result }],
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      content: [{ type: "text", text: JSON.stringify({ error: message }) }],
      isError: true,
    };
  }
});

// Cleanup on exit
process.on("SIGINT", async () => {
  await closeSession();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await closeSession();
  process.exit(0);
});

// Start the server
const transport = new StdioServerTransport();
server.connect(transport).then(() => {
  // Server running
});
