import { Account, Client, ID, Permission, Role, Storage, TablesDB, Query, Functions } from "appwrite";

// Pin the production Appwrite region and project so stale Vercel environment variables cannot
// silently redirect authentication requests to a different or invalid endpoint.
const endpoint = "https://fra.cloud.appwrite.io/v1";
const projectId = "6b0f1825002490ccb238";
export const databaseId = import.meta.env.VITE_APPWRITE_DATABASE_ID || "allinone_db";
export const bucketId = import.meta.env.VITE_APPWRITE_BUCKET_ID || "allinone_media";

export const client = new Client().setEndpoint(endpoint).setProject(projectId);
export const account = new Account(client);
export const tables = new TablesDB(client);
export const storage = new Storage(client);
const functions = new Functions(client);

async function runChatFunction(payload) {
  // Pass the signed-in member's JWT to the function. Without this header Appwrite
  // executes the request as guests, so the function cannot identify the member.
  const sessionJwt = await account.createJWT();
  const execution = await functions.createExecution({
    functionId: "chat-secure",
    body: JSON.stringify({ ...payload, userJwt: sessionJwt.jwt }),
    async: false,
    path: "/",
    method: "POST"
  });
  let result = {};
  try { result = JSON.parse(execution.responseBody || "{}"); }
  catch { throw new Error("Chat service returned an unreadable response."); }
  if (execution.responseStatusCode < 200 || execution.responseStatusCode >= 300 || !result.ok) {
    throw new Error(result.error || `Chat service failed (HTTP ${execution.responseStatusCode || "unknown"}).`);
  }
  return result;
}
export { ID, Permission, Role, Query };
export const isConfigured = Boolean(endpoint && projectId);

const isValidAppwriteUserId = (id) => typeof id === "string" && /^[A-Za-z0-9][A-Za-z0-9._-]{0,35}$/.test(id);
const userPermission = (action, userId) => {
  if (!isValidAppwriteUserId(userId)) throw new Error("A valid Appwrite user ID is required for permissions.");
  return Permission[action](Role.user(userId));
};
const ownerPermissions = (userId) => [
  Permission.read(Role.users()),
  userPermission("write", userId)
];
const cleanPermissionList = (items) => (Array.isArray(items) ? items : []).filter((item) => {
  if (typeof item !== "string") return false;
  if (/^(read|create|update|delete|write)\("(any|users|users\/unverified|user:[A-Za-z0-9][A-Za-z0-9._-]{0,35}|user:[A-Za-z0-9][A-Za-z0-9._-]{0,35}\/unverified)"\)$/.test(item)) return true;
  return false;
});

export async function getCurrentUser() {
  try { return await account.get(); } catch { return null; }
}

export async function ensureProfile(user) {
  const findProfile = () => tables.listRows({
    databaseId, tableId: "profiles",
    queries: [Query.equal("user_id", user.$id), Query.limit(1)]
  });
  const existing = await findProfile().catch(() => ({ rows: [] }));
  if (existing.rows?.length) return existing.rows[0];

  try {
    return await tables.createRow({
      databaseId, tableId: "profiles", rowId: ID.unique(),
      data: {
        user_id: user.$id,
        display_name: user.name || user.email?.split("@")[0] || "Member",
        bio: "", avatar_url: "", cover_url: "", location: "", website: "",
        work: "", education: "", created_at: new Date().toISOString()
      },
      permissions: ownerPermissions(user.$id)
    });
  } catch (error) {
    // React StrictMode can start two profile checks at once. A stable row ID
    // prevents duplicate profile rows; return the row created by the first call.
    const retry = await findProfile().catch(() => ({ rows: [] }));
    if (retry.rows?.length) return retry.rows[0];
    throw error;
  }
}

export async function loadFeed(forceRefresh = false) {
  const [postResult] = await Promise.all([
    tables.listRows({ databaseId, tableId: "posts", queries: [Query.isNull("group_id"), Query.isNull("page_id"), Query.orderDesc("created_at"), Query.limit(30)], ttl: forceRefresh ? 0 : 8 })
  ]);
  const rows = postResult.rows || [];
  const ids = [...new Set(rows.map(row => row.user_id))];
  if (!ids.length) return [];
  const profileResult = await tables.listRows({ databaseId, tableId: "profiles", queries: [Query.equal("user_id", ids), Query.limit(100)], ttl: 20 }).catch(() => ({ rows: [] }));
  const profiles = new Map((profileResult.rows || []).map(p => [p.user_id, p]));
  return rows.map(row => ({ ...row, author: profiles.get(row.user_id)?.display_name || "All In One Member", author_avatar: profiles.get(row.user_id)?.avatar_url || "" }));
}

export async function countLikesForPosts(postIds) {
  if (!Array.isArray(postIds) || !postIds.length) return {};
  const result = await tables.listRows({ databaseId, tableId: "likes", queries: [Query.equal("post_id", postIds), Query.limit(500)], ttl: 5 });
  return (result.rows || []).reduce((counts, row) => {
    counts[row.post_id] = (counts[row.post_id] || 0) + 1;
    return counts;
  }, {});
}

export async function countReactionTypesForPosts(postIds) {
  if (!Array.isArray(postIds) || !postIds.length) return {};
  const result = await tables.listRows({ databaseId, tableId: "likes", queries: [Query.equal("post_id", postIds), Query.limit(500)], ttl: 0 });
  return (result.rows || []).reduce((counts, row) => {
    const item = counts[row.post_id] || { like: 0, love: 0 };
    if (row.reaction === "Love") item.love += 1;
    else item.like += 1;
    counts[row.post_id] = item;
    return counts;
  }, {});
}

export async function countCommentsForPosts(postIds) {
  if (!Array.isArray(postIds) || !postIds.length) return {};
  const result = await tables.listRows({ databaseId, tableId: "comments", queries: [Query.equal("post_id", postIds), Query.limit(500)], ttl: 0 });
  return (result.rows || []).reduce((counts, row) => {
    counts[row.post_id] = (counts[row.post_id] || 0) + 1;
    return counts;
  }, {});
}

export async function recordPostShare(postId) {
  if (!postId) throw new Error("Post not found.");
  const post = await tables.getRow({ databaseId, tableId: "posts", rowId: postId });
  if (!post?.$id) throw new Error("Post not found.");
  return tables.updateRow({ databaseId, tableId: "posts", rowId: postId, data: { share_count: Number(post.share_count || 0) + 1 } });
}

export async function publishPost(user, content, file, context = {}) {
  let mediaUrl = "";
  let mediaType = "none";
  if (file) {
    const uploaded = await storage.createFile({ bucketId, fileId: ID.unique(), file, permissions: [Permission.read(Role.users()), Permission.write(Role.user(user.$id))] });
    mediaUrl = storage.getFileView({ bucketId, fileId: uploaded.$id }).toString();
    mediaType = file.type.startsWith("video/") ? "video" : "image";
  }
  const data = { user_id: user.$id, content: content.trim(), media_url: mediaUrl, media_type: mediaType, created_at: new Date().toISOString() };
  if (context.groupId) data.group_id = context.groupId;
  if (context.pageId) data.page_id = context.pageId;
  const permissions = context.groupPermissions || ownerPermissions(user.$id);
  return tables.createRow({ databaseId, tableId: "posts", rowId: ID.unique(), data, permissions });
}

export async function listComments(postId) {
  if (typeof postId !== "string" || !postId.trim()) return [];
  const result = await tables.listRows({ databaseId, tableId: "comments", queries: [Query.equal("post_id", postId), Query.orderAsc("created_at"), Query.limit(50)], ttl: 8 });
  const rows = result.rows || [];
  const ids = [...new Set(rows.map(row => row.user_id))];
  if (!ids.length) return [];
  const profiles = await tables.listRows({ databaseId, tableId: "profiles", queries: [Query.equal("user_id", ids), Query.limit(100)], ttl: 20 }).catch(() => ({ rows: [] }));
  const names = new Map((profiles.rows || []).map(p => [p.user_id, p]));
  return rows.map(row => ({ ...row, author: names.get(row.user_id)?.display_name || "Member", author_avatar: names.get(row.user_id)?.avatar_url || "" }));
}

async function interactionPermissions(user, postId) {
  const post = await tables.getRow({ databaseId, tableId: "posts", rowId: postId });
  if (post.group_id) {
    const group = await tables.getRow({ databaseId, tableId: "groups", rowId: post.group_id }).catch(() => null);
    if (group?.privacy === "private") {
      const members = await listGroupMembers(group.$id);
      return [...members.filter(member => isValidAppwriteUserId(member.user_id)).map(member => userPermission("read", member.user_id)), userPermission("update", user.$id), userPermission("delete", user.$id)];
    }
  }
  return ownerPermissions(user.$id);
}
export async function addComment(user, postId, content) {
  if (!user?.$id || typeof postId !== "string" || !postId.trim() || !String(content || "").trim()) throw new Error("Sign in and write a comment first.");
  return tables.createRow({
    databaseId, tableId: "comments", rowId: ID.unique(),
    data: { post_id: postId, user_id: user.$id, content: content.trim(), created_at: new Date().toISOString() },
    permissions: await interactionPermissions(user, postId)
  });
}

export async function listMyLikes(userId) {
  const id = typeof userId === "string" ? userId.trim() : "";
  if (!id) return [];
  const result = await tables.listRows({
    databaseId, tableId: "likes",
    queries: [Query.equal("user_id", id), Query.limit(100)]
  });
  return result.rows || [];
}

export async function toggleLike(user, postId) {
  if (!user?.$id || typeof postId !== "string" || !postId.trim()) throw new Error("Sign in and choose a valid post first.");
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
    permissions: await interactionPermissions(user, postId)
  });
  return true;
}

export async function setPostReaction(user, postId, reaction) {
  if (!user?.$id || typeof postId !== "string" || !postId.trim()) throw new Error("Sign in and choose a valid post first.");
  if (![ "Like", "Love"].includes(reaction)) throw new Error("Choose a valid reaction.");
  const result = await tables.listRows({
    databaseId, tableId: "likes",
    queries: [Query.equal("post_id", postId), Query.equal("user_id", user.$id), Query.limit(1)]
  });
  const existing = result.rows?.[0];
  if (existing && (existing.reaction === reaction || (!existing.reaction && reaction === "Like"))) {
    await tables.deleteRow({ databaseId, tableId: "likes", rowId: existing.$id });
    return null;
  }
  if (existing) {
    await tables.updateRow({ databaseId, tableId: "likes", rowId: existing.$id, data: { reaction } });
  } else {
    await tables.createRow({
      databaseId, tableId: "likes", rowId: ID.unique(),
      data: { post_id: postId, user_id: user.$id, reaction, created_at: new Date().toISOString() },
      permissions: await interactionPermissions(user, postId)
    });
  }
  return reaction;
}

export async function countLikes(postId) {
  if (typeof postId !== "string" || !postId.trim()) return 0;
  const result = await tables.listRows({
    databaseId, tableId: "likes",
    queries: [Query.equal("post_id", postId), Query.limit(100)]
  });
  return result.total || result.rows?.length || 0;
}

export async function listPeople(currentUserId) {
  const result = await tables.listRows({ databaseId, tableId: "profiles", queries: [Query.limit(500)] });
  return (result.rows || []).filter(profile => profile.user_id !== currentUserId);
}

export async function listMyFollows(userId) {
  const id = typeof userId === "string" ? userId.trim() : "";
  if (!id) return [];
  const result = await tables.listRows({
    databaseId, tableId: "follows",
    queries: [Query.equal("follower_id", id), Query.limit(100)]
  });
  return result.rows || [];
}

export async function toggleFollow(user, targetUserId) {
  const followerId = typeof user?.$id === "string" ? user.$id.trim() : "";
  const followingId = typeof targetUserId === "string" ? targetUserId.trim() : "";
  if (!followerId) throw new Error("Please sign in before following a member.");
  if (!followingId) throw new Error("Choose a valid member to follow.");
  if (followerId === followingId) throw new Error("You cannot follow your own account.");

  const result = await tables.listRows({
    databaseId, tableId: "follows",
    queries: [
      Query.equal("follower_id", followerId),
      Query.equal("following_id", followingId),
      Query.limit(1)
    ]
  });
  if (result.rows?.length) {
    await tables.deleteRow({ databaseId, tableId: "follows", rowId: result.rows[0].$id });
    return false;
  }
  await tables.createRow({
    databaseId, tableId: "follows", rowId: ID.unique(),
    data: { follower_id: followerId, following_id: followingId, created_at: new Date().toISOString() },
    permissions: ownerPermissions(followerId)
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
  const id = typeof userId === "string" ? userId.trim() : "";
  if (!id) return [];
  // Conversation rows are private. Fetch them through the authenticated
  // server function, which filters strictly to the signed-in participant.
  const result = await runChatFunction({ action: "listConversations" });
  return result.conversations || [];
}
export async function getOrCreateConversation(user, otherUserId) {
  if (!user?.$id || !otherUserId) throw new Error("Please sign in and choose a member to message.");
  const result = await runChatFunction({ action: "createConversation", otherUserId });
  if (!result.conversation?.$id) throw new Error("Chat could not open this conversation. Please try again.");
  return result.conversation;
}
export async function listMessages(conversationId) {
  if (typeof conversationId !== "string" || !conversationId.trim()) return [];
  const result = await runChatFunction({ action: "listMessages", conversationId });
  return result.messages || [];
}
export async function sendMessage(user, conversation, recipientId, content) {
  if (!user?.$id || !conversation?.$id || !String(content || "").trim()) throw new Error("Sign in, open a conversation and write a message.");
  const result = await runChatFunction({ action: "sendMessage", conversationId: conversation.$id, content });
  return result.message;
}
export async function markMessageRead(messageId) {
  if (typeof messageId !== "string" || !messageId.trim()) throw new Error("Message not found.");
  const result = await runChatFunction({ action: "markRead", messageId });
  return result.message;
}

export async function listFollowers(userId) {
  const id = typeof userId === "string" ? userId.trim() : "";
  if (!id) return [];
  const result = await tables.listRows({
    databaseId, tableId: "follows",
    queries: [Query.equal("following_id", id), Query.limit(100)]
  });
  return result.rows || [];
}
export async function sendFriendRequest(user, targetUserId, displayName = "Someone") {
  const senderId = typeof user?.$id === "string" ? user.$id.trim() : "";
  const recipientId = typeof targetUserId === "string" ? targetUserId.trim() : "";
  if (!senderId || !recipientId || senderId === recipientId) throw new Error("Choose another member.");
  const existing = await tables.listRows({ databaseId, tableId: "follows", queries: [Query.equal("follower_id", senderId), Query.equal("following_id", recipientId), Query.limit(1)] });
  if (!existing.rows?.length) {
    await tables.createRow({ databaseId, tableId: "follows", rowId: ID.unique(), data: { follower_id: senderId, following_id: recipientId, created_at: new Date().toISOString() }, permissions: ownerPermissions(senderId) });
  }
  const pending = await tables.listRows({ databaseId, tableId: "notifications", queries: [Query.equal("user_id", recipientId), Query.equal("actor_id", senderId), Query.equal("kind", "friend_request"), Query.limit(1)] });
  if (pending.rows?.length) return pending.rows[0];
  return createNotification(recipientId, senderId, "friend_request", displayName + " sent you a friend request.", senderId);
}

export async function respondToFriendRequest(user, notification, accept) {
  const recipientId = typeof user?.$id === "string" ? user.$id.trim() : "";
  const senderId = typeof notification?.actor_id === "string" ? notification.actor_id.trim() : "";
  if (!recipientId || !senderId || notification?.kind !== "friend_request" || notification.user_id !== recipientId) throw new Error("This friend request is no longer available.");
  if (accept) {
    const existing = await tables.listRows({ databaseId, tableId: "follows", queries: [Query.equal("follower_id", recipientId), Query.equal("following_id", senderId), Query.limit(1)] });
    if (!existing.rows?.length) {
      await tables.createRow({ databaseId, tableId: "follows", rowId: ID.unique(), data: { follower_id: recipientId, following_id: senderId, created_at: new Date().toISOString() }, permissions: ownerPermissions(recipientId) });
    }
    return tables.updateRow({ databaseId, tableId: "notifications", rowId: notification.$id, data: { kind: "friend_request_accepted", message: "You accepted this friend request.", is_read: true } });
  }
  const outgoing = await tables.listRows({ databaseId, tableId: "follows", queries: [Query.equal("follower_id", senderId), Query.equal("following_id", recipientId), Query.limit(1)] });
  if (outgoing.rows?.[0]) await tables.deleteRow({ databaseId, tableId: "follows", rowId: outgoing.rows[0].$id });
  return tables.updateRow({ databaseId, tableId: "notifications", rowId: notification.$id, data: { kind: "friend_request_declined", message: "You declined this friend request.", is_read: true } });
}

export async function createNotification(recipientId, actorId, kind, message, targetId = "") {
  if (!recipientId || recipientId === actorId) return null;
  return tables.createRow({
    databaseId, tableId: "notifications", rowId: ID.unique(),
    data: { user_id: recipientId, actor_id: actorId, kind, message, target_id: targetId || "", is_read: false, created_at: new Date().toISOString() },
    permissions: [userPermission("read", recipientId), userPermission("update", recipientId), userPermission("delete", recipientId)]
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
    data: { owner_id: user.$id, name: name.trim(), description: description.trim(), cover_url: "", avatar_url: "", privacy, created_at: new Date().toISOString() },
    permissions: [privacy === "private" ? userPermission("read", user.$id) : Permission.read(Role.users()), userPermission("update", user.$id), userPermission("delete", user.$id)]
  });
  await tables.createRow({
    databaseId, tableId: "group_members", rowId: ID.unique(),
    data: { group_id: row.$id, user_id: user.$id, role: "admin", created_at: new Date().toISOString() },
    permissions: [Permission.read(Role.users()), userPermission("update", user.$id), userPermission("delete", user.$id)]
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


/* Groups and Pages */
export async function listGroups() {
  const result = await tables.listRows({ databaseId, tableId: "groups", queries: [Query.orderDesc("created_at"), Query.limit(50)], ttl: 10 });
  return result.rows || [];
}
export async function listPages() {
  const result = await tables.listRows({ databaseId, tableId: "pages", queries: [Query.orderDesc("created_at"), Query.limit(50)], ttl: 10 });
  return result.rows || [];
}
export async function listMyPageFollows(userId) {
  const result = await tables.listRows({ databaseId, tableId: "page_followers", queries: [Query.equal("user_id", userId), Query.limit(100)], ttl: 5 });
  return (result.rows || []).map(row => row.page_id);
}
export async function listPageFollowers(pageId) {
  const result = await tables.listRows({ databaseId, tableId: "page_followers", queries: [Query.equal("page_id", pageId), Query.limit(200)], ttl: 5 });
  return result.rows || [];
}
export async function togglePageFollow(user, page) {
  const result = await tables.listRows({ databaseId, tableId: "page_followers", queries: [Query.equal("page_id", page.$id), Query.equal("user_id", user.$id), Query.limit(1)] });
  if (result.rows?.[0]) {
    await tables.deleteRow({ databaseId, tableId: "page_followers", rowId: result.rows[0].$id });
    return false;
  }
  await tables.createRow({
    databaseId, tableId: "page_followers", rowId: ID.unique(),
    data: { page_id: page.$id, user_id: user.$id, created_at: new Date().toISOString() },
    permissions: [Permission.read(Role.users()), Permission.update(Role.user(user.$id)), Permission.delete(Role.user(user.$id))]
  });
  return true;
}
export async function listGroupMembers(groupId) {
  const result = await tables.listRows({ databaseId, tableId: "group_members", queries: [Query.equal("group_id", groupId), Query.limit(200)], ttl: 5 });
  const rows = result.rows || [];
  const ids = [...new Set(rows.map(row => row.user_id))];
  if (!ids.length) return [];
  const profiles = await tables.listRows({ databaseId, tableId: "profiles", queries: [Query.equal("user_id", ids), Query.limit(200)], ttl: 20 }).catch(() => ({ rows: [] }));
  const byId = new Map((profiles.rows || []).map(p => [p.user_id, p]));
  return rows.map(row => ({ ...row, ...(byId.get(row.user_id) || {}) }));
}
export async function joinGroup(user, group) {
  const found = await tables.listRows({ databaseId, tableId: "group_members", queries: [Query.equal("group_id", group.$id), Query.equal("user_id", user.$id), Query.limit(1)] });
  if (found.rows?.[0]) return found.rows[0];
  const member = await tables.createRow({
    databaseId, tableId: "group_members", rowId: ID.unique(),
    data: { group_id: group.$id, user_id: user.$id, role: "member", created_at: new Date().toISOString() },
    permissions: [Permission.read(Role.users()), Permission.update(Role.user(user.$id)), Permission.delete(Role.user(user.$id))]
  });
  if (group.privacy === "private") {
    const ownRead = userPermission("read", user.$id);
    const existingPermissions = cleanPermissionList(group.$permissions);
    const permissions = existingPermissions.includes(ownRead) ? existingPermissions : [...existingPermissions, ownRead];
    await tables.updateRow({ databaseId, tableId: "groups", rowId: group.$id, permissions });
  }
  return member;
}
export async function leaveGroup(user, group) {
  if (group.owner_id === user.$id) throw new Error("The group owner cannot leave. Transfer ownership or delete the group.");
  const found = await tables.listRows({ databaseId, tableId: "group_members", queries: [Query.equal("group_id", group.$id), Query.equal("user_id", user.$id), Query.limit(1)] });
  if (found.rows?.[0]) await tables.deleteRow({ databaseId, tableId: "group_members", rowId: found.rows[0].$id });
  if (group.privacy === "private") {
    const ownRead = userPermission("read", user.$id);
    const permissions = cleanPermissionList(group.$permissions).filter(item => item !== ownRead);
    await tables.updateRow({ databaseId, tableId: "groups", rowId: group.$id, permissions });
  }
  return true;
}
export async function loadCommunityPosts(field, id) {
  if (!["group_id", "page_id"].includes(field)) throw new Error("Invalid community feed.");
  const result = await tables.listRows({ databaseId, tableId: "posts", queries: [Query.equal(field, id), Query.orderDesc("created_at"), Query.limit(30)], ttl: 5 });
  const rows = result.rows || [];
  const ids = [...new Set(rows.map(row => row.user_id))];
  if (!ids.length) return [];
  const profiles = await tables.listRows({ databaseId, tableId: "profiles", queries: [Query.equal("user_id", ids), Query.limit(100)], ttl: 20 }).catch(() => ({ rows: [] }));
  const byId = new Map((profiles.rows || []).map(p => [p.user_id, p]));
  return rows.map(row => ({ ...row, author: byId.get(row.user_id)?.display_name || "Member", author_avatar: byId.get(row.user_id)?.avatar_url || "" }));
}
export async function getGroupPostPermissions(group, authorId) {
  if (!isValidAppwriteUserId(authorId)) throw new Error("Invalid post author ID.");
  if (group.privacy !== "private") return [Permission.read(Role.users()), userPermission("update", authorId), userPermission("delete", authorId), ...(group.owner_id !== authorId && isValidAppwriteUserId(group.owner_id) ? [userPermission("update", group.owner_id), userPermission("delete", group.owner_id)] : [])];
  const members = await listGroupMembers(group.$id);
  const permissions = members.filter(member => isValidAppwriteUserId(member.user_id)).flatMap(member => [userPermission("read", member.user_id), ...(member.role === "admin" ? [userPermission("update", member.user_id), userPermission("delete", member.user_id)] : [])]);
  if (!permissions.includes(userPermission("update", authorId))) permissions.push(userPermission("update", authorId), userPermission("delete", authorId));
  return permissions;
}
export async function updateGroup(groupId, data) {
  return tables.updateRow({ databaseId, tableId: "groups", rowId: groupId, data });
}
export async function updatePage(pageId, data) {
  return tables.updateRow({ databaseId, tableId: "pages", rowId: pageId, data });
}
export async function deleteGroup(groupId) {
  const [members, posts, invites] = await Promise.all([
    tables.listRows({ databaseId, tableId: "group_members", queries: [Query.equal("group_id", groupId), Query.limit(500)] }),
    tables.listRows({ databaseId, tableId: "posts", queries: [Query.equal("group_id", groupId), Query.limit(500)] }),
    tables.listRows({ databaseId, tableId: "group_invites", queries: [Query.equal("group_id", groupId), Query.limit(500)] })
  ]);
  const postIds = (posts.rows || []).map(row => row.$id);
  const [likes, comments] = postIds.length ? await Promise.all([tables.listRows({ databaseId, tableId: "likes", queries: [Query.equal("post_id", postIds), Query.limit(500)] }), tables.listRows({ databaseId, tableId: "comments", queries: [Query.equal("post_id", postIds), Query.limit(500)] })]) : [{rows:[]},{rows:[]}];
  await Promise.all([...(members.rows || []).map(row => tables.deleteRow({ databaseId, tableId: "group_members", rowId: row.$id })), ...(invites.rows || []).map(row => tables.deleteRow({ databaseId, tableId: "group_invites", rowId: row.$id })), ...(posts.rows || []).map(row => tables.deleteRow({ databaseId, tableId: "posts", rowId: row.$id })), ...(likes.rows || []).map(row => tables.deleteRow({ databaseId, tableId: "likes", rowId: row.$id })), ...(comments.rows || []).map(row => tables.deleteRow({ databaseId, tableId: "comments", rowId: row.$id }))]);
  return tables.deleteRow({ databaseId, tableId: "groups", rowId: groupId });
}
export async function deletePage(pageId) {
  const [followers, posts] = await Promise.all([
    tables.listRows({ databaseId, tableId: "page_followers", queries: [Query.equal("page_id", pageId), Query.limit(500)] }),
    tables.listRows({ databaseId, tableId: "posts", queries: [Query.equal("page_id", pageId), Query.limit(500)] })
  ]);
  const postIds = (posts.rows || []).map(row => row.$id);
  const [likes, comments] = postIds.length ? await Promise.all([tables.listRows({ databaseId, tableId: "likes", queries: [Query.equal("post_id", postIds), Query.limit(500)] }), tables.listRows({ databaseId, tableId: "comments", queries: [Query.equal("post_id", postIds), Query.limit(500)] })]) : [{rows:[]},{rows:[]}];
  await Promise.all([...(followers.rows || []).map(row => tables.deleteRow({ databaseId, tableId: "page_followers", rowId: row.$id })), ...(posts.rows || []).map(row => tables.deleteRow({ databaseId, tableId: "posts", rowId: row.$id })), ...(likes.rows || []).map(row => tables.deleteRow({ databaseId, tableId: "likes", rowId: row.$id })), ...(comments.rows || []).map(row => tables.deleteRow({ databaseId, tableId: "comments", rowId: row.$id }))]);
  return tables.deleteRow({ databaseId, tableId: "pages", rowId: pageId });
}


export async function uploadCommunityImage(user, file, type, rowId) {
  if (!file || !file.type.startsWith("image/")) throw new Error("Choose a valid image file.");
  const uploaded = await storage.createFile({ bucketId, fileId: ID.unique(), file, permissions: [Permission.read(Role.users()), Permission.write(Role.user(user.$id))] });
  const url = storage.getFileView({ bucketId, fileId: uploaded.$id }).toString();
  if (type === "group-avatar") return updateGroup(rowId, { avatar_url: url });
  if (type === "page-avatar") return updatePage(rowId, { profile_image_url: url });
  if (type === "group") return updateGroup(rowId, { cover_url: url });
  return updatePage(rowId, { cover_url: url });
}


export async function inviteToGroup(user, group, targetUserId) {
  if (!targetUserId || targetUserId === user.$id) throw new Error("Choose another member.");
  const membership = await tables.listRows({ databaseId, tableId: "group_members", queries: [Query.equal("group_id", group.$id), Query.equal("user_id", user.$id), Query.limit(1)] });
  if (group.owner_id !== user.$id) throw new Error("Only the group owner can invite members.");
  const existing = await tables.listRows({ databaseId, tableId: "group_invites", queries: [Query.equal("group_id", group.$id), Query.equal("invited_user_id", targetUserId), Query.equal("status", "pending"), Query.limit(1)] });
  if (existing.rows?.[0]) throw new Error("This member already has a pending invitation.");
  const permissions = [...cleanPermissionList(group.$permissions), userPermission("read", targetUserId)];
  await tables.updateRow({ databaseId, tableId: "groups", rowId: group.$id, permissions });
  return tables.createRow({
    databaseId, tableId: "group_invites", rowId: ID.unique(),
    data: { group_id: group.$id, invited_user_id: targetUserId, invited_by: user.$id, status: "pending", created_at: new Date().toISOString() },
    permissions: [userPermission("read", targetUserId), userPermission("update", targetUserId), userPermission("delete", user.$id)]
  });
}
export async function listMyGroupInvites(userId) {
  const result = await tables.listRows({ databaseId, tableId: "group_invites", queries: [Query.equal("invited_user_id", userId), Query.equal("status", "pending"), Query.orderDesc("created_at"), Query.limit(50)], ttl: 5 });
  const invites = result.rows || [];
  if (!invites.length) return [];
  const groupIds = [...new Set(invites.map(row => row.group_id))];
  const groups = await Promise.all(groupIds.map(async id => tables.getRow({ databaseId, tableId: "groups", rowId: id }).catch(() => null)));
  const byId = new Map(groups.filter(Boolean).map(group => [group.$id, group]));
  return invites.map(invite => ({ ...invite, group: byId.get(invite.group_id) })).filter(invite => invite.group);
}
export async function respondToGroupInvite(user, invite, accept) {
  if (accept) {
    const group = await tables.getRow({ databaseId, tableId: "groups", rowId: invite.group_id });
    if (!group) throw new Error("This group is no longer available.");
    await joinGroup(user, group);
    await tables.updateRow({ databaseId, tableId: "group_invites", rowId: invite.$id, data: { status: "accepted" } });
    return group;
  }
  await tables.updateRow({ databaseId, tableId: "group_invites", rowId: invite.$id, data: { status: "declined" } });
  const group = await tables.getRow({ databaseId, tableId: "groups", rowId: invite.group_id }).catch(() => null);
  if (group?.privacy === "private") { const ownRead = userPermission("read", user.$id); await tables.updateRow({ databaseId, tableId: "groups", rowId: group.$id, permissions: cleanPermissionList(group.$permissions).filter(item => item !== ownRead) }); }
  return true;
}
export async function listPageFollowersWithProfiles(pageId) {
  const rows = await listPageFollowers(pageId);
  const ids = [...new Set(rows.map(row => row.user_id))];
  if (!ids.length) return [];
  const profiles = await tables.listRows({ databaseId, tableId: "profiles", queries: [Query.equal("user_id", ids), Query.limit(200)], ttl: 20 }).catch(() => ({ rows: [] }));
  const byId = new Map((profiles.rows || []).map(profile => [profile.user_id, profile]));
  return rows.map(row => ({ ...row, ...(byId.get(row.user_id) || {}) }));
}

export async function loadAdminDashboard() { const sessionJwt = await account.createJWT(); const execution = await functions.createExecution({ functionId: "admin-secure", body: JSON.stringify({ userJwt: sessionJwt.jwt }), async: false, path: "/", method: "POST" }); let result = {}; try { result = JSON.parse(execution.responseBody || "{}"); } catch { throw new Error("Admin service returned an unreadable response."); } if (execution.responseStatusCode < 200 || execution.responseStatusCode >= 300 || !result.ok) throw new Error(result.error || "Unable to load admin dashboard."); return result; }
