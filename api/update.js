const { verifyToken } = require('../lib/auth');

module.exports = async (req, res) => {
  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const user = verifyToken(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });

  const { itemId, columnId, value, isName } = req.body || {};

  if (!itemId) {
    return res.status(400).json({ error: 'Item ID required' });
  }

  const boardId = process.env.MONDAY_BOARD_ID;
  let mutation;

  if (isName) {
    // Update the item name
    mutation = `
      mutation {
        change_item_name(
          board_id: ${boardId},
          item_id: ${itemId},
          name: "${escapeStr(value)}"
        ) { id }
      }
    `;
  } else {
    if (!columnId) {
      return res.status(400).json({ error: 'Column ID required' });
    }
    // Update a column value using simple value
    mutation = `
      mutation {
        change_simple_column_value(
          board_id: ${boardId},
          item_id: ${itemId},
          column_id: "${columnId}",
          value: "${escapeStr(value)}"
        ) { id }
      }
    `;
  }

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
        details: data.errors[0]?.message || 'Unknown error'
      });
    }

    return res.json({ success: true });
  } catch (err) {
    console.error('Update error:', err);
    return res.status(500).json({ error: 'שגיאת שרת פנימית' });
  }
};

function escapeStr(str) {
  if (!str) return '';
  return String(str).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}
