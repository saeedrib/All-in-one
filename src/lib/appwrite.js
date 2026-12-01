import { Account, Client, ID, Permission, Role, Storage, TablesDB, Query } from "appwrite";

const endpoint = import.meta.env.VITE_APPWRITE_ENDPOINT || "https://fra.cloud.appwrite.io/v1";
const projectId = import.meta.env.VITE_APPWRITE_PROJECT_ID || "6b0f1825002490ccb238";
export const databaseId = import.meta.env.VITE_APPWRITE_DATABASE_ID || "allinone_db";
export const bucketId = import.meta.env.VITE_APPWRITE_BUCKET_ID || "allinone_media";

export const client = new Client();
if (endpoint && projectId) client.setEndpoint(endpoint).setProject(projectId);
export const account = new Account(client);
export const tables = new TablesDB(client);
export const storage = new Storage(client);
export { ID, Permission, Role, Query };
export const isConfigured = Boolean(endpoint && projectId);

export async function getCurrentUser() {
  try { return await account.get(); } catch { return null; }
}
export async function loadFeed() {
  const result = await tables.listRows({ databaseId, tableId: "posts", queries: [Query.orderDesc("$createdAt"), Query.limit(40)] });
  return result.rows || [];
}
export async function publishPost(user, content, file) {
  let mediaUrl = "";
  let mediaType = "";
  if (file) {
    const uploaded = await storage.createFile({ bucketId, fileId: ID.unique(), file });
    mediaUrl = storage.getFileView({ bucketId, fileId: uploaded.$id }).toString();
    mediaType = file.type.startsWith("video/") ? "video" : "image";
  }
  return tables.createRow({
    databaseId, tableId: "posts", rowId: ID.unique(),
    data: { user_id: user.$id, content: content.trim(), media_url: mediaUrl, media_type: mediaType, created_at: new Date().toISOString() },
    permissions: [Permission.read(Role.any()), Permission.update(Role.user(user.$id)), Permission.delete(Role.user(user.$id))]
  });
}