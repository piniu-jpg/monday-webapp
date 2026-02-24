const { verifyToken } = require('../lib/auth');

module.exports = async (req, res) => {
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const user = verifyToken(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });

  const { itemId, changes } = req.body || {};

  if (!itemId || !Array.isArray(changes) || changes.length === 0) {
    return res.status(400).json({ error: 'itemId and changes[] required' });
  }

  const boardId = process.env.MONDAY_BOARD_ID;

  // Build batch mutation with aliases
  const parts = changes.map((change, idx) => {
    const { columnId, value, type, isName } = change;
    const v = value ?? '';

    if (isName) {
      return `u${idx}: change_item_name(board_id: ${boardId}, item_id: ${itemId}, name: "${esc(v)}") { id }`;
    }

    // Date: use change_column_value with JSON, or empty string to clear
    if (type === 'date') {
      const jsonVal = v ? esc(JSON.stringify({ date: v, time: null })) : '';
      return `u${idx}: change_column_value(board_id: ${boardId}, item_id: ${itemId}, column_id: "${columnId}", value: "${jsonVal}") { id }`;
    }

    // Long text: use change_column_value with JSON
    if (type === 'long_text') {
      const jsonVal = esc(JSON.stringify({ text: v }));
      return `u${idx}: change_column_value(board_id: ${boardId}, item_id: ${itemId}, column_id: "${columnId}", value: "${jsonVal}") { id }`;
    }

    // text, phone, status — simple value
    return `u${idx}: change_simple_column_value(board_id: ${boardId}, item_id: ${itemId}, column_id: "${columnId}", value: "${esc(v)}") { id }`;
  });

  const mutation = `mutation {\n  ${parts.join('\n  ')}\n}`;

  try {
    const response = await fetch('https://api.monday.com/v2', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': process.env.MONDAY_API_KEY,
        'API-Version': '2024-01'
      },
      body: JSON.stringify({ query: mutation })
    });

    const data = await response.json();

    if (data.errors) {
      console.error('Monday update errors:', data.errors);
      return res.status(500).json({
        error: 'שגיאה בעדכון ב-Monday.com',
        details: data.errors[0]?.message
      });
    }

    return res.json({ success: true, updated: changes.length });
  } catch (err) {
    console.error('Update error:', err);
    return res.status(500).json({ error: 'שגיאת שרת פנימית' });
  }
};

function esc(str) {
  return String(str ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '');
}
