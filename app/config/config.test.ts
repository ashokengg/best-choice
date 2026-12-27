import { DEFAULT_AVAILABILITY } from "./availability";
import {
  MENU_PRODUCTS,
  PRODUCTS,
  PRODUCTS_BY_SLUG,
  VADA_PRODUCTS,
} from "./products";
import {
  DELIVERY_FEE,
  ORDER_NOTIFICATION_EMAIL,
  ORDER_NOTIFICATION_WHATSAPP,
  SHOP_LOCATION,
  SHOP_NAME,
  SHOP_UPI_ID,
  SHOPKEEPER_MOBILE,
} from "./shop";
import { DEFAULT_SPECIAL_ITEMS, MAX_SPECIAL_ITEMS } from "./specialItems";
import { TEXT } from "../constants";

describe("app/config/availability", () => {
  it("defines boolean availability for every menu slug", () => {
    expect(Object.keys(DEFAULT_AVAILABILITY).length).toBeGreaterThan(0);
    Object.values(DEFAULT_AVAILABILITY).forEach((value) => {
      expect(typeof value).toBe("boolean");
    });
    expect(DEFAULT_AVAILABILITY.dosa).toBe(false);
    expect(DEFAULT_AVAILABILITY.bonda).toBe(true);
  });
});

describe("app/config/products", () => {
  it("builds a slug index and keeps the vada items separate from the menu", () => {
    expect(PRODUCTS.length).toBeGreaterThan(0);
    PRODUCTS.forEach((product) => {
      expect(product.slug).toBeTruthy();
      expect(product.title).toBeTruthy();
      expect(typeof product.price).toBe("number");
      expect(product.img).toBeTruthy();
      expect(PRODUCTS_BY_SLUG[product.slug]).toBe(product);
    });

    expect(MENU_PRODUCTS.map((p) => p.slug)).not.toContain("vada");
    expect(MENU_PRODUCTS.length).toBe(PRODUCTS.length - 1);

    expect(VADA_PRODUCTS.map((p) => p.slug).sort()).toEqual([
      "masala-vada",
      "medu-vada",
    ]);
  });

  it("has unique slugs", () => {
    const slugs = PRODUCTS.map((product) => product.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("provides availability defaults for every menu product", () => {
    MENU_PRODUCTS.forEach((product) => {
      expect(DEFAULT_AVAILABILITY[product.slug]).toBeDefined();
    });
  });
});

describe("app/config/shop", () => {
  it("exposes shop metadata", () => {
    expect(SHOP_NAME).toBe(TEXT.app.name);
    expect(SHOP_UPI_ID).toBe("ak.albert@ybl");
    expect(SHOPKEEPER_MOBILE).toBe("");
    expect(DELIVERY_FEE).toBe(20);
    expect(SHOP_LOCATION).toEqual({ latitude: 14.327654, longitude: 79.89926 });
    expect(ORDER_NOTIFICATION_EMAIL).toBe("ashokengg98@gmail.com");
    expect(ORDER_NOTIFICATION_WHATSAPP).toBe("9666216153");
  });
});

describe("app/config/specialItems", () => {
  it("defines default special items and a limit", () => {
    expect(DEFAULT_SPECIAL_ITEMS).toEqual(["dosa", "bonda", "bajji", "vada"]);
    expect(MAX_SPECIAL_ITEMS).toBe(5);
    DEFAULT_SPECIAL_ITEMS.forEach((slug) => {
      expect(PRODUCTS_BY_SLUG[slug]).toBeDefined();
    });
  });
});
