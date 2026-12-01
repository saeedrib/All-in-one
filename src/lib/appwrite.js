import { Account, Client, ID, Permission, Role, Storage, TablesDB, Query } from "appwrite";

const endpoint = import.meta.env.VITE_APPWRITE_ENDPOINT || "https://fra.cloud.appwrite.io/v1";
const projectId = import.meta.env.VITE_APPWRITE_PROJECT_ID || "6b0f1825002490ccb238";
export const databaseId = import.meta.env.VITE_APPWRITE_DATABASE_ID || "allinone_db";
export const bucketId = import.meta.env.VITE_APPWRITE_BUCKET_ID || "allinone_media";

export const client = new Client().setEndpoint(endpoint).setProject(projectId);
export const account = new Account(client);
export const tables = new TablesDB(client);
export const storage = new Storage(client);
export { ID, Permission, Role, Query };
export const isConfigured = Boolean(endpoint && projectId);

const ownerPermissions = (userId) => [
  Permission.read(Role.users()),
  Permission.write(Role.user(userId))
];

export async function getCurrentUser() {
  try { return await account.get(); } catch { return null; }
}

export async function ensureProfile(user) {
  try {
    const existing = await tables.listRows({
      databaseId, tableId: "profiles",
      queries: [Query.equal("user_id", user.$id), Query.limit(1)]
    });
    if (existing.rows?.length) return existing.rows[0];
  } catch {}
  return tables.createRow({
    databaseId, tableId: "profiles", rowId: ID.unique(),
    data: { user_id: user.$id, display_name: user.name || user.email?.split("@")[0] || "Member", bio: "", avatar_url: "", cover_url: "", location: "", website: "", work: "", education: "", created_at: new Date().toISOString() },
    permissions: ownerPermissions(user.$id)
  });
}

export async function loadFeed() {
  const [postResult, profileResult] = await Promise.all([
    tables.listRows({ databaseId, tableId: "posts", queries: [Query.orderDesc("$createdAt"), Query.limit(40)] }),
    tables.listRows({ databaseId, tableId: "profiles", queries: [Query.limit(100)] }).catch(() => ({ rows: [] }))
  ]);
  const profiles = new Map((profileResult.rows || []).map(p => [p.user_id, p]));
  return (postResult.rows || []).map(row => ({ ...row, author: profiles.get(row.user_id)?.display_name || "All In One Member", author_avatar: profiles.get(row.user_id)?.avatar_url || "" }));
}

export async function publishPost(user, content, file) {
  let mediaUrl = "";
  let mediaType = "none";
  if (file) {
    const uploaded = await storage.createFile({ bucketId, fileId: ID.unique(), file, permissions: [Permission.read(Role.users()), Permission.write(Role.user(user.$id))] });
    mediaUrl = storage.getFileView({ bucketId, fileId: uploaded.$id }).toString();
    mediaType = file.type.startsWith("video/") ? "video" : "image";
  }
  return tables.createRow({
    databaseId, tableId: "posts", rowId: ID.unique(),
    data: { user_id: user.$id, content: content.trim(), media_url: mediaUrl, media_type: mediaType, created_at: new Date().toISOString() },
    permissions: ownerPermissions(user.$id)
  });
}

export async function listComments(postId) {
  const result = await tables.listRows({
    databaseId, tableId: "comments",
    queries: [Query.equal("post_id", postId), Query.orderAsc("$createdAt"), Query.limit(50)]
  });
  const rows = result.rows || [];
  const userIds = [...new Set(rows.map(row => row.user_id))];
  const profiles = await Promise.all(userIds.map(async userId => {
    const found = await tables.listRows({ databaseId, tableId: "profiles", queries: [Query.equal("user_id", userId), Query.limit(1)] }).catch(() => ({ rows: [] }));
    return [userId, found.rows?.[0]];
  }));
  const names = new Map(profiles);
  return rows.map(row => ({ ...row, author: names.get(row.user_id)?.display_name || "Member", author_avatar: names.get(row.user_id)?.avatar_url || "" }));
}

export async function addComment(user, postId, content) {
  return tables.createRow({
    databaseId, tableId: "comments", rowId: ID.unique(),
    data: { post_id: postId, user_id: user.$id, content: content.trim(), created_at: new Date().toISOString() },
    permissions: ownerPermissions(user.$id)
  });
}

export async function listMyLikes(userId) {
  const result = await tables.listRows({
    databaseId, tableId: "likes",
    queries: [Query.equal("user_id", userId), Query.limit(100)]
  });
  return result.rows || [];
}

export async function toggleLike(user, postId) {
  const result = await tables.listRows({
    databaseId, tableId: "likes",
    queries: [Query.equal("post_id", postId), Query.equal("user_id", user.$id), Query.limit(1)]
  });
  if (result.rows?.length) {
    await tables.deleteRow({ databaseId, tableId: "likes", rowId: result.rows[0].$id });
    return false;
  }
  await tables.createRow({
    databaseId, tableId: "likes", rowId: ID.unique(),
    data: { post_id: postId, user_id: user.$id, created_at: new Date().toISOString() },
    permissions: ownerPermissions(user.$id)
  });
  return true;
}

export async function countLikes(postId) {
  const result = await tables.listRows({
    databaseId, tableId: "likes",
    queries: [Query.equal("post_id", postId), Query.limit(100)]
  });
  return result.total || result.rows?.length || 0;
}

export async function listPeople(currentUserId) {
  const result = await tables.listRows({ databaseId, tableId: "profiles", queries: [Query.limit(100)] });
  return (result.rows || []).filter(profile => profile.user_id !== currentUserId);
}

export async function listMyFollows(userId) {
  const result = await tables.listRows({ databaseId, tableId: "follows", queries: [Query.equal("follower_id", userId), Query.limit(100)] });
  return result.rows || [];
}

export async function toggleFollow(user, targetUserId) {
  const result = await tables.listRows({
    databaseId, tableId: "follows",
    queries: [Query.equal("follower_id", user.$id), Query.equal("following_id", targetUserId), Query.limit(1)]
  });
  if (result.rows?.length) {
    await tables.deleteRow({ databaseId, tableId: "follows", rowId: result.rows[0].$id });
    return false;
  }
  await tables.createRow({
    databaseId, tableId: "follows", rowId: ID.unique(),
    data: { follower_id: user.$id, following_id: targetUserId, created_at: new Date().toISOString() },
    permissions: ownerPermissions(user.$id)
  });
  return true;
}


export async function updatePost(postId, content) {
  return tables.updateRow({ databaseId, tableId: "posts", rowId: postId, data: { content: content.trim() } });
}
export async function deletePost(postId) {
  return tables.deleteRow({ databaseId, tableId: "posts", rowId: postId });
}
export async function updateComment(commentId, content) {
  return tables.updateRow({ databaseId, tableId: "comments", rowId: commentId, data: { content: content.trim() } });
}
export async function deleteComment(commentId) {
  return tables.deleteRow({ databaseId, tableId: "comments", rowId: commentId });
}
export async function updateProfile(user, fields) {
  const found = await tables.listRows({ databaseId, tableId: "profiles", queries: [Query.equal("user_id", user.$id), Query.limit(1)] });
  if (found.rows?.length) return tables.updateRow({ databaseId, tableId: "profiles", rowId: found.rows[0].$id, data: { ...fields, display_name: fields.display_name.trim(), bio: (fields.bio || "").trim() } });
  return ensureProfile({ ...user, name: fields.display_name.trim() });
}
export async function listConversations(userId) {
  const [one, two] = await Promise.all([
    tables.listRows({ databaseId, tableId: "conversations", queries: [Query.equal("user_one", userId), Query.limit(100)] }),
    tables.listRows({ databaseId, tableId: "conversations", queries: [Query.equal("user_two", userId), Query.limit(100)] })
  ]);
  return [...(one.rows || []), ...(two.rows || [])].sort((a,b) => new Date(b.updated_at || b.$updatedAt) - new Date(a.updated_at || a.$updatedAt));
}
export async function getOrCreateConversation(user, otherUserId) {
  const [a,b] = await Promise.all([
    tables.listRows({ databaseId, tableId: "conversations", queries: [Query.equal("user_one", user.$id), Query.equal("user_two", otherUserId), Query.limit(1)] }),
    tables.listRows({ databaseId, tableId: "conversations", queries: [Query.equal("user_one", otherUserId), Query.equal("user_two", user.$id), Query.limit(1)] })
  ]);
  if (a.rows?.[0]) return a.rows[0];
  if (b.rows?.[0]) return b.rows[0];
  const now = new Date().toISOString();
  return tables.createRow({
    databaseId, tableId: "conversations", rowId: ID.unique(),
    data: { user_one: user.$id, user_two: otherUserId, last_message: "", updated_at: now },
    permissions: [Permission.read(Role.user(user.$id)), Permission.read(Role.user(otherUserId)), Permission.update(Role.user(user.$id)), Permission.update(Role.user(otherUserId))]
  });
}
export async function listMessages(conversationId) {
  const result = await tables.listRows({ databaseId, tableId: "messages", queries: [Query.equal("conversation_id", conversationId), Query.orderAsc("created_at"), Query.limit(200)] });
  return result.rows || [];
}
export async function sendMessage(user, conversation, recipientId, content) {
  const now = new Date().toISOString();
  const row = await tables.createRow({
    databaseId, tableId: "messages", rowId: ID.unique(),
    data: { conversation_id: conversation.$id, sender_id: user.$id, recipient_id: recipientId, content: content.trim(), is_read: false, created_at: now },
    permissions: [Permission.read(Role.user(user.$id)), Permission.read(Role.user(recipientId)), Permission.update(Role.user(user.$id)), Permission.update(Role.user(recipientId)), Permission.delete(Role.user(user.$id))]
  });
  await tables.updateRow({ databaseId, tableId: "conversations", rowId: conversation.$id, data: { last_message: content.trim(), updated_at: now } });
  return row;
}
export async function markMessageRead(messageId) {
  return tables.updateRow({ databaseId, tableId: "messages", rowId: messageId, data: { is_read: true } });
}

export async function listFollowers(userId) {
  const result = await tables.listRows({ databaseId, tableId: "follows", queries: [Query.equal("following_id", userId), Query.limit(100)] });
  return result.rows || [];
}
export async function createNotification(recipientId, actorId, kind, message, targetId = "") {
  if (!recipientId || recipientId === actorId) return null;
  return tables.createRow({
    databaseId, tableId: "notifications", rowId: ID.unique(),
    data: { user_id: recipientId, actor_id: actorId, kind, message, target_id: targetId || "", is_read: false, created_at: new Date().toISOString() },
    permissions: [Permission.read(Role.user(recipientId)), Permission.update(Role.user(recipientId)), Permission.delete(Role.user(recipientId))]
  });
}
export async function listNotifications(userId) {
  const result = await tables.listRows({ databaseId, tableId: "notifications", queries: [Query.equal("user_id", userId), Query.orderDesc("created_at"), Query.limit(50)] });
  return result.rows || [];
}
export async function markNotificationRead(notificationId) {
  return tables.updateRow({ databaseId, tableId: "notifications", rowId: notificationId, data: { is_read: true } });
}


export async function uploadProfileImage(user, file, kind = "avatar") {
  if (!file) return "";
  const uploaded = await storage.createFile({
    bucketId, fileId: ID.unique(), file,
    permissions: [Permission.read(Role.users()), Permission.write(Role.user(user.$id))]
  });
  const url = storage.getFileView({ bucketId, fileId: uploaded.$id }).toString();
  const found = await tables.listRows({ databaseId, tableId: "profiles", queries: [Query.equal("user_id", user.$id), Query.limit(1)] });
  if (!found.rows?.[0]) throw new Error("Profile not found");
  const field = kind === "cover" ? "cover_url" : "avatar_url";
  return tables.updateRow({ databaseId, tableId: "profiles", rowId: found.rows[0].$id, data: { [field]: url } });
}

export async function createGroup(user, name, description, privacy = "public") {
  const row = await tables.createRow({
    databaseId, tableId: "groups", rowId: ID.unique(),
    data: { owner_id: user.$id, name: name.trim(), description: description.trim(), privacy, created_at: new Date().toISOString() },
    permissions: [Permission.read(privacy === "private" ? Role.user(user.$id) : Role.users()), Permission.update(Role.user(user.$id)), Permission.delete(Role.user(user.$id))]
  });
  await tables.createRow({
    databaseId, tableId: "group_members", rowId: ID.unique(),
    data: { group_id: row.$id, user_id: user.$id, role: "admin", created_at: new Date().toISOString() },
    permissions: [Permission.read(Role.users()), Permission.update(Role.user(user.$id)), Permission.delete(Role.user(user.$id))]
  });
  return row;
}

export async function createPage(user, name, category, description) {
  return tables.createRow({
    databaseId, tableId: "pages", rowId: ID.unique(),
    data: { owner_id: user.$id, name: name.trim(), category: category.trim(), description: description.trim(), profile_image_url: "", cover_url: "", created_at: new Date().toISOString() },
    permissions: [Permission.read(Role.users()), Permission.update(Role.user(user.$id)), Permission.delete(Role.user(user.$id))]
  });
}

export async function listMyGroups(userId) {
  const result = await tables.listRows({ databaseId, tableId: "group_members", queries: [Query.equal("user_id", userId), Query.limit(100)] });
  return result.rows || [];
}
export async function listMyPages(userId) {
  const result = await tables.listRows({ databaseId, tableId: "pages", queries: [Query.equal("owner_id", userId), Query.limit(100)] });
  return result.rows || [];
}
