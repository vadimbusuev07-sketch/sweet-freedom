exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }
  const key = process.env.GROQ_API_KEY;
  if (!key) {
    return { statusCode: 501, body: JSON.stringify({ error: 'NO_SERVER_KEY' }) };
  }
  try {
    const body = JSON.parse(event.body || '{}');
    const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + key
      },
      body: JSON.stringify({
        model: body.model || 'openai/gpt-oss-120b',
        messages: body.messages || [],
        temperature: 0.85,
        max_tokens: 220
      })
    });
    const data = await resp.json();
    const reply = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    return {
      statusCode: resp.status,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reply: reply || '', raw: data })
    };
  } catch (e) {
    return { statusCode: 500, body: JSON.stringify({ error: e.message }) };
  }
};