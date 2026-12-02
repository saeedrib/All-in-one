const ENDPOINT = (process.env.APPWRITE_FUNCTION_API_ENDPOINT || 'https://fra.cloud.appwrite.io/v1').replace(/\/$/, '');
const PROJECT = process.env.APPWRITE_FUNCTION_PROJECT_ID || '6b0f1825002490ccb238';
const DATABASE = 'allinone_db';

function response(data, status = 200) {
  return Response.json(data, { status });
}

function perms(a, b) {
  return [
    `read("user:${a}")`, `update("user:${a}")`, `delete("user:${a}")`,
    `read("user:${b}")`, `update("user:${b}")`, `delete("user:${b}")`
  ];
}

async function api(path, method = 'GET', body, jwt) {
  if (!jwt) throw Object.assign(new Error('Please sign in again.'), { status: 401 });
  const headers = {
    'Content-Type': 'application/json',
    'X-Appwrite-Project': PROJECT,
    'X-Appwrite-JWT': jwt
  };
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
  return api('/account', 'GET', undefined, jwt);
}

// IMPORTANT: TablesDB List Rows is GET. POST to this URL creates a row,
// and without rowId/data Appwrite returns "The row data is missing".
async function listRows(table, queries, jwt) {
  const query = new URLSearchParams();
  for (const item of queries) query.append('queries[]', item);
  return api(
    `/tablesdb/${DATABASE}/tables/${encodeURIComponent(table)}/rows?${query.toString()}`,
    'GET',
    undefined,
    jwt
  );
}

async function createRow(table, data, permissions, jwt) {
  return api(
    `/tablesdb/${DATABASE}/tables/${encodeURIComponent(table)}/rows`,
    'POST',
    { rowId: crypto.randomUUID(), data, permissions },
    jwt
  );
}

async function updateRow(table, rowId, data, permissions, jwt) {
  return api(
    `/tablesdb/${DATABASE}/tables/${encodeURIComponent(table)}/rows/${encodeURIComponent(rowId)}`,
    'PATCH',
    { data, permissions },
    jwt
  );
}

// Appwrite REST expects each queries[] value to be a JSON-encoded Query object,
// not the human-readable equal("field", [...]) expression.
const query = (method, attribute, values = []) => JSON.stringify({ method, ...(attribute ? { attribute } : {}), values });
const equal = (field, value) => query('equal', field, [value]);
const limit = (value) => query('limit', undefined, [value]);
const orderAsc = (field) => query('orderAsc', field);

export default async ({ req, log, error }) => {
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const jwt = String(body.userJwt || '');
    const user = await getUser(jwt);
    const action = body.action;

    if (action === 'createConversation') {
      const other = String(body.otherUserId || '');
      if (!other || other === user.$id) return response({ ok: false, error: 'Choose another member.' }, 400);

      const target = await listRows('profiles', [equal('user_id', other), limit(1)], jwt);
      if (!target.rows?.length) return response({ ok: false, error: 'This member profile could not be found.' }, 404);

      const participants = [user.$id, other].sort();
      const existing = await listRows('conversations', [
        equal('user_one', participants[0]),
        equal('user_two', participants[1]),
        limit(1)
      ], jwt);
      if (existing.rows?.length) return response({ ok: true, conversation: existing.rows[0] });

      const conversation = await createRow('conversations', {
        user_one: participants[0],
        user_two: participants[1],
        last_message: '',
        updated_at: new Date().toISOString()
      }, perms(participants[0], participants[1]), jwt);
      return response({ ok: true, conversation });
    }

    if (action === 'sendMessage') {
      const conversationId = String(body.conversationId || '');
      const result = await listRows('conversations', [equal('$id', conversationId), limit(1)], jwt);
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
      }, perms(user.$id, recipient), jwt);

      await updateRow('conversations', conversationId, {
        last_message: content,
        updated_at: new Date().toISOString()
      }, perms(user.$id, recipient), jwt);

      return response({ ok: true, message });
    }

    if (action === 'listMessages') {
      const conversationId = String(body.conversationId || '');
      const result = await listRows('conversations', [equal('$id', conversationId), limit(1)], jwt);
      const conversation = result.rows?.[0];
      if (!conversation || ![conversation.user_one, conversation.user_two].includes(user.$id)) {
        return response({ ok: false, error: 'You are not allowed to read this conversation.' }, 403);
      }

      const messages = await listRows('messages', [
        equal('conversation_id', conversationId),
        orderAsc('created_at'),
        limit(100)
      ], jwt);
      return response({ ok: true, messages: messages.rows || [] });
    }

    if (action === 'markRead') {
      const messageId = String(body.messageId || '');
      const result = await listRows('messages', [equal('$id', messageId), limit(1)], jwt);
      const message = result.rows?.[0];
      if (!message || message.recipient_id !== user.$id) {
        return response({ ok: false, error: 'Only the recipient can mark this message as read.' }, 403);
      }

      const conversations = await listRows('conversations', [
        equal('$id', message.conversation_id),
        limit(1)
      ], jwt);
      const conversation = conversations.rows?.[0];
      if (!conversation) return response({ ok: false, error: 'Conversation not found.' }, 404);

      const updated = await updateRow('messages', messageId, { is_read: true },
        perms(conversation.user_one, conversation.user_two), jwt);
      return response({ ok: true, message: updated });
    }

    return response({ ok: false, error: 'Unknown chat action.' }, 400);
  } catch (err) {
    error(err.stack || err.message);
    return response({ ok: false, error: err.message || 'Chat backend error.' }, err.status || 500);
  }
};
