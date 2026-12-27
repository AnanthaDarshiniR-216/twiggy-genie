// A small in-memory stand-in for the Supabase admin client, enough for the service functions.
type Row = Record<string, unknown>;

export function createFakeDb() {
  const tables: Record<string, Row[]> = {};
  let nextId = 0;
  const uuid = () => `00000000-0000-4000-8000-${String(++nextId).padStart(12, "0")}`;

  const from = (name: string) => {
    const table = (tables[name] ??= []);
    const filters: ((r: Row) => boolean)[] = [];
    let action: "select" | "insert" | "update" | "delete" | "upsert" = "select";
    let payload: Row = {};
    let one = false;

    const run = () => {
      let rows: Row[];
      if (action === "insert" || action === "upsert") {
        const key = ["user_id", "id"].find((k) => k in payload);
        const old = action === "upsert" ? table.find((r) => key && r[key] === payload[key]) : null;
        if (old) Object.assign(old, payload);
        const row = old ?? {
          ...(name === "order_confirmations" ? { token: uuid(), used: false } : {}),
          ...(name === "orders" ? { id: uuid(), cancelled_at: null } : {}),
          ...(name === "conversations" ? { id: uuid(), history: [] } : {}),
          created_at: new Date().toISOString(),
          placed_at: new Date().toISOString(),
          ...payload,
        };
        if (!old) table.push(row);
        rows = [row];
      } else {
        rows = table.filter((r) => filters.every((f) => f(r)));
        if (action === "update") rows.forEach((r) => Object.assign(r, payload));
        if (action === "delete") rows.forEach((r) => table.splice(table.indexOf(r), 1));
      }
      return { data: one ? (rows[0] ?? null) : rows, error: null, count: rows.length };
    };

    const query: Record<string, unknown> = {
      select: () => query,
      order: () => query,
      limit: () => query,
      range: () => query,
      eq: (k: string, v: unknown) => (filters.push((r) => r[k] === v), query),
      is: (k: string, v: unknown) => (filters.push((r) => r[k] === v), query),
      in: (k: string, v: unknown[]) => (filters.push((r) => v.includes(r[k])), query),
      insert: (p: Row) => ((action = "insert"), (payload = p), query),
      upsert: (p: Row) => ((action = "upsert"), (payload = p), query),
      update: (p: Row) => ((action = "update"), (payload = p), query),
      delete: () => ((action = "delete"), query),
      single: () => ((one = true), query),
      maybeSingle: () => ((one = true), query),
      then: (resolve: (v: unknown) => unknown) => resolve(run()),
    };
    return query;
  };

  const rpc = async () => ({ data: null, error: { message: "function not installed" } });
  return { tables, from, rpc };
}

export const USER = "11111111-1111-4111-8111-111111111111";
export const DISH = "22222222-2222-4222-8222-222222222222";
const RESTAURANT = "33333333-3333-4333-8333-333333333333";

export function seed(db: ReturnType<typeof createFakeDb>, budget = 500) {
  for (const key of Object.keys(db.tables)) delete db.tables[key];
  db.tables["profiles"] = [
    {
      id: USER,
      name: "Test",
      email: "t@example.com",
      dietary_preference: "veg",
      allergens: ["peanut"],
      default_budget: budget,
      city: "Bengaluru",
      lat: null,
      lng: null,
      location_label: null,
      delivery_address: null,
    },
  ];
  db.tables["restaurants"] = [
    {
      id: RESTAURANT,
      name: "Test Kitchen",
      is_open: true,
      prep_time_minutes: 15,
      lat: null,
      lng: null,
    },
  ];
  db.tables["dishes"] = [
    {
      id: DISH,
      restaurant_id: RESTAURANT,
      name: "Dosa",
      price: 100,
      is_veg: true,
      is_jain: false,
      is_egg: false,
      allergens: [],
      spice_level: "mild",
      is_available: true,
      prep_time_minutes: 10,
    },
  ];
}
