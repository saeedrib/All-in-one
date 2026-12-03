const ENDPOINT = (process.env.APPWRITE_FUNCTION_API_ENDPOINT || 'https://fra.cloud.appwrite.io/v1').replace(/\/$/, '');
const PROJECT = process.env.APPWRITE_FUNCTION_PROJECT_ID || '6b0f1825002490ccb238';
const DATABASE = 'allinone_db';

function validUserId(id) {
  return typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,35}$/.test(id);
}
function userRole(id) {
  if (!validUserId(id)) throw Object.assign(new Error('Invalid Appwrite user ID for permission.'), { status: 400 });
  return `user:${id}`;
}

function response(data, status = 200) {
  return Response.json(data, { status });
}

function conversationPerms(a, b) {
  const roleA = userRole(a), roleB = userRole(b);
  return [
    `read("${roleA}")`, `update("${roleA}")`,
    `read("${roleB}")`, `update("${roleB}")`
  ];
}

function messagePerms(sender, recipient) {
  const senderRole = userRole(sender), recipientRole = userRole(recipient);
  return [
    `read("${senderRole}")`, `update("${senderRole}")`, `delete("${senderRole}")`,
    `read("${recipientRole}")`, `update("${recipientRole}")`
  ];
}

async function api(path, method = 'GET', body, auth = {}) {
  const headers = {
    'Content-Type': 'application/json',
    'X-Appwrite-Project': PROJECT
  };
  if (auth.jwt) headers['X-Appwrite-JWT'] = auth.jwt;
  if (auth.apiKey) headers['X-Appwrite-Key'] = auth.apiKey;
  const result = await fetch(`${ENDPOINT}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const raw = await result.text();
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch { data = { message: raw }; }
  if (!result.ok) {
    const err = new Error(data.message || `Appwrite API returned ${result.status}`);
    err.status = result.status;
    throw err;
  }
  return data;
}

async function getUser(jwt) {
  if (!jwt) throw Object.assign(new Error('Please sign in again.'), { status: 401 });
  return api('/account', 'GET', undefined, { jwt });
}

function serverAuth() {
  const apiKey = process.env.APPWRITE_API_KEY || process.env.APPWRITE_FUNCTION_API_KEY;
  if (!apiKey) throw Object.assign(new Error('Chat service is not configured: missing APPWRITE_API_KEY.'), { status: 503 });
  return { apiKey };
}

async function listRows(table, queries, jwt) {
  const params = new URLSearchParams();
  for (const item of queries) params.append('queries[]', item);
  return api(
    `/tablesdb/${DATABASE}/tables/${encodeURIComponent(table)}/rows?${params.toString()}`,
    'GET',
    undefined,
    serverAuth()
  );
}

async function createRow(table, data) {
  // Rows are written only by this trusted function. Do not pass cross-user
  // permissions through a JWT-scoped request; Appwrite rejects those grants.
  return api(
    `/tablesdb/${DATABASE}/tables/${encodeURIComponent(table)}/rows`,
    'POST',
    { rowId: crypto.randomUUID(), data },
    serverAuth()
  );
}

// Do not send a permissions field when no permission change is intended.
async function updateRow(table, rowId, data, jwt) {
  return api(
    `/tablesdb/${DATABASE}/tables/${encodeURIComponent(table)}/rows/${encodeURIComponent(rowId)}`,
    'PATCH',
    { data },
    serverAuth()
  );
}

// Appwrite REST queries are JSON-encoded Query objects. orderAsc has no values.
const query = (method, attribute, values) => JSON.stringify({
  method,
  ...(attribute ? { attribute } : {}),
  ...(values !== undefined ? { values } : {})
});
const equal = (field, value) => query('equal', field, Array.isArray(value) ? value : [value]);
const limit = value => query('limit', undefined, [value]);
const orderAsc = field => query('orderAsc', field);

async function checkMutualFollow(userA, userB, jwt) {
  const [aFollowsB, bFollowsA] = await Promise.all([
    listRows('follows', [equal('follower_id', userA), equal('following_id', userB), limit(1)], serverAuth()),
    listRows('follows', [equal('follower_id', userB), equal('following_id', userA), limit(1)], serverAuth())
  ]);
  return Boolean(aFollowsB.rows?.length && bFollowsA.rows?.length);
}

export default async ({ req, error }) => {
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const jwt = String(body.userJwt || '');
    const user = await getUser(jwt);
    const action = body.action;

    if (action === 'createConversation') {
      const other = String(body.otherUserId || '');
      if (!validUserId(user.$id) || !validUserId(other) || other === user.$id) return response({ ok: false, error: 'Choose another member.' }, 400);

      const target = await listRows('profiles', [equal('user_id', other), limit(1)], serverAuth());
      if (!target.rows?.length) return response({ ok: false, error: 'This member profile could not be found.' }, 404);

      const isMutual = await checkMutualFollow(user.$id, other, serverAuth());
      if (!isMutual) {
        return response({ ok: false, error: 'You can chat after you and this member follow each other.' }, 403);
      }

      const participants = [user.$id, other].sort();
      const existing = await listRows('conversations', [
        equal('user_one', participants[0]),
        equal('user_two', participants[1]),
        limit(1)
      ], serverAuth());
      if (existing.rows?.length) return response({ ok: true, conversation: existing.rows[0] });

      const conversation = await createRow('conversations', {
        user_one: participants[0],
        user_two: participants[1],
        last_message: '',
        updated_at: new Date().toISOString()
      });
      return response({ ok: true, conversation });
    }

    if (action === 'listConversations') {
      const rows = await listRows('conversations', [
        query('or', undefined, [
          JSON.stringify({ method: 'equal', attribute: 'user_one', values: [user.$id] }),
          JSON.stringify({ method: 'equal', attribute: 'user_two', values: [user.$id] })
        ]),
        orderAsc('updated_at'),
        limit(100)
      ], serverAuth());
      const conversations = (rows.rows || [])
        .filter(row => row.user_one === user.$id || row.user_two === user.$id)
        .sort((a, b) => new Date(b.updated_at || b.$updatedAt) - new Date(a.updated_at || a.$updatedAt));
      // Count unread messages for this signed-in member in one query, then
      // attach a badge count to each inbox row (no per-conversation requests).
      const unreadRows = await listRows('messages', [
        equal('recipient_id', user.$id),
        equal('is_read', false),
        limit(500)
      ], serverAuth());
      const unreadByConversation = new Map();
      for (const message of unreadRows.rows || []) {
        unreadByConversation.set(
          message.conversation_id,
          (unreadByConversation.get(message.conversation_id) || 0) + 1
        );
      }
      const withUnread = conversations.map(conversation => ({
        ...conversation,
        unread_count: unreadByConversation.get(conversation.$id) || 0
      }));
      return response({ ok: true, conversations: withUnread });
    }

    if (action === 'sendMessage') {
      const conversationId = String(body.conversationId || '');
      if (!conversationId) return response({ ok: false, error: 'Missing conversation ID.' }, 400);

      const result = await listRows('conversations', [equal('$id', conversationId), limit(1)], serverAuth());
      const conversation = result.rows?.[0];
      if (!conversation || ![conversation.user_one, conversation.user_two].includes(user.$id)) {
        return response({ ok: false, error: 'You are not a participant in this conversation.' }, 403);
      }

      const recipient = conversation.user_one === user.$id ? conversation.user_two : conversation.user_one;
      const content = String(body.content || '').trim();
      if (!content || content.length > 5000) {
        return response({ ok: false, error: 'Message must be between 1 and 5000 characters.' }, 400);
      }

      const message = await createRow('messages', {
        conversation_id: conversationId,
        sender_id: user.$id,
        recipient_id: recipient,
        content,
        is_read: false,
        created_at: new Date().toISOString()
      });

      await updateRow('conversations', conversationId, {
        last_message: content,
        updated_at: new Date().toISOString()
      }, serverAuth());

      return response({ ok: true, message });
    }

    if (action === 'listMessages') {
      const conversationId = String(body.conversationId || '');
      if (!conversationId) return response({ ok: false, error: 'Missing conversation ID.' }, 400);

      const result = await listRows('conversations', [equal('$id', conversationId), limit(1)], serverAuth());
      const conversation = result.rows?.[0];
      if (!conversation || ![conversation.user_one, conversation.user_two].includes(user.$id)) {
        return response({ ok: false, error: 'You are not allowed to read this conversation.' }, 403);
      }

      const messages = await listRows('messages', [
        equal('conversation_id', conversationId),
        orderAsc('created_at'),
        limit(100)
      ], serverAuth());
      return response({ ok: true, messages: messages.rows || [] });
    }

    if (action === 'markRead') {
      const messageId = String(body.messageId || '');
      if (!messageId) return response({ ok: false, error: 'Missing message ID.' }, 400);

      const result = await listRows('messages', [equal('$id', messageId), limit(1)], serverAuth());
      const message = result.rows?.[0];
      if (!message || message.recipient_id !== user.$id) {
        return response({ ok: false, error: 'Only the recipient can mark this message as read.' }, 403);
      }

      const updated = await updateRow('messages', messageId, { is_read: true }, serverAuth());
      return response({ ok: true, message: updated });
    }

    return response({ ok: false, error: 'Unknown chat action.' }, 400);
  } catch (err) {
    error(err.stack || err.message);
    return response({ ok: false, error: err.message || 'Chat backend error.' }, err.status || 500);
  }
};
