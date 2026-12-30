export default async (req) => {
  try {
    const sessionId = new URL(req.url).searchParams.get("session_id");
    if (!sessionId) {
      return Response.json({ error: "Chybí session_id" }, { status: 400 });
    }

    const SUPABASE_URL = process.env.SUPABASE_URL;
    const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const STRIPE_KEY = process.env.STRIPE_SECRET_KEY;

    // Ověříme stav platby přímo u Stripe
    const stripeRes = await fetch(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
      { headers: { Authorization: `Bearer ${STRIPE_KEY}` } }
    );
    const cs = await stripeRes.json();

    if (!stripeRes.ok || cs.payment_status !== "paid") {
      return Response.json({ paid: false, error: "Platba nebyla dokončena." }, { status: 400 });
    }

    const orderId = cs.metadata?.order_id;
    if (!orderId) {
      return Response.json({ paid: false, error: "Chybí ID objednávky." }, { status: 400 });
    }

    // Označíme objednávku jako zaplacenou a odečteme sklad v Supabase
    const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/complete_test_payment`, {
      method: "POST",
      headers: {
        apikey: SERVICE_KEY,
        Authorization: `Bearer ${SERVICE_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ p_order_id: orderId }),
    });

    const rpcData = await rpcRes.json();
    if (!rpcRes.ok) {
      return Response.json({ paid: false, error: rpcData.message || "Chyba DB" }, { status: 500 });
    }

    return Response.json({ paid: true, order_number: rpcData.order_number });
  } catch (err) {
    return Response.json({ paid: false, error: err.message }, { status: 500 });
  }
};
