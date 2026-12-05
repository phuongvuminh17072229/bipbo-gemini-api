export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const key = (process.env.GEMINI_API_KEY || "").trim();

  // Mở trực tiếp link trên trình duyệt để kiểm tra nhanh
  if (req.method === "GET") {
    const testRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Say Hi!" }] }] }),
      }
    );
    return res.status(testRes.status).json({
      status: testRes.ok ? "BipBo Vercel Proxy READY!" : "Error",
      httpCode: testRes.status,
      detail: await testRes.text(),
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const msgs = body.messages || [];

    const systemTexts = msgs.filter((m) => m.role === "system").map((m) => m.content);
    const contents = msgs
      .filter((m) => m.role !== "system")
      .map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: String(m.content || "") }],
      }));

    const payload = {
      contents: contents.length ? contents : [{ role: "user", parts: [{ text: "Hi" }] }],
      generationConfig: { temperature: 0.6 },
    };
    if (systemTexts.length) {
      payload.systemInstruction = { parts: [{ text: systemTexts.join("\n\n") }] };
    }

    const model = body.model || "gemini-3.5-flash-lite";
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );

    if (!geminiRes.ok) {
      return res.status(geminiRes.status).json({ error: await geminiRes.text() });
    }

    const data = await geminiRes.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
    return res.status(200).json({
      model,
      choices: [{ message: { role: "assistant", content: text } }],
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
