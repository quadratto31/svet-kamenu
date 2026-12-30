export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  try {
    const { order_id } = await req.json();
    if (!order_id) {
      return Response.json({ error: "Chybí order_id" }, { status: 400 });
    }

    const SUPABASE_URL = process.env.SUPABASE_URL;
    const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const STRIPE_KEY = process.env.STRIPE_SECRET_KEY;

    // 1. Načteme reálnou objednávku a položky přímo ze Supabase (ceny z prohlížeče nikdy nevěříme)
    const ordRes = await fetch(
      `${SUPABASE_URL}/rest/v1/orders?id=eq.${encodeURIComponent(order_id)}&select=*,order_items(*)`,
      {
        headers: {
          apikey: SERVICE_KEY,
          Authorization: `Bearer ${SERVICE_KEY}`,
        },
      }
    );
    const orders = await ordRes.json();
    const order = orders?.[0];
    if (!order) {
      return Response.json({ error: "Objednávka nenalezena" }, { status: 404 });
    }

    // 2. Sestavíme Stripe Checkout Session přes REST API
    const origin = new URL(req.url).origin;
    const params = new URLSearchParams();
    params.append("mode", "payment");
    params.append("customer_email", order.customer_email);
    params.append("success_url", `${origin}/pokladna.html?stripe_success=1&session_id={CHECKOUT_SESSION_ID}`);
    params.append("cancel_url", `${origin}/pokladna.html?stripe_cancel=1`);
    params.append("metadata[order_id]", order.id);
    params.append("metadata[order_number]", order.order_number);

    (order.order_items || []).forEach((item, idx) => {
      params.append(`line_items[${idx}][price_data][currency]`, "czk");
      params.append(`line_items[${idx}][price_data][product_data][name]`, item.product_name);
      params.append(`line_items[${idx}][price_data][unit_amount]`, String(item.unit_price * 100));
      params.append(`line_items[${idx}][quantity]`, String(item.quantity));
    });

    if (order.shipping_price > 0) {
      const idx = (order.order_items || []).length;
      params.append(`line_items[${idx}][price_data][currency]`, "czk");
      params.append(`line_items[${idx}][price_data][product_data][name]`, `Doprava (${order.shipping_method})`);
      params.append(`line_items[${idx}][price_data][unit_amount]`, String(order.shipping_price * 100));
      params.append(`line_items[${idx}][quantity]`, "1");
    }

    const stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${STRIPE_KEY}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });

    const stripeData = await stripeRes.json();
    if (!stripeRes.ok) {
      return Response.json({ error: stripeData.error?.message || "Chyba Stripe" }, { status: 400 });
    }

    // 3. Uložíme stripe_session_id do objednávky
    await fetch(`${SUPABASE_URL}/rest/v1/orders?id=eq.${encodeURIComponent(order_id)}`, {
      method: "PATCH",
      headers: {
        apikey: SERVICE_KEY,
        Authorization: `Bearer ${SERVICE_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ stripe_session_id: stripeData.id }),
    });

    return Response.json({ url: stripeData.url });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
};
