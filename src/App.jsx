import { useEffect, useMemo, useRef, useState } from "react";
import { Home, Search, Bell, UserRound, ImagePlus, Heart, ThumbsUp, MessageCircle, Share2, MoreHorizontal, MoreVertical, X, Send, Users, MessageSquare, Plus, Edit3, Trash2, ArrowLeft, Check, Menu, ShieldCheck, RefreshCw } from "lucide-react";
import { ID } from "appwrite";
import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { account, getCurrentUser, isConfigured, loadFeed, publishPost, ensureProfile, toggleLike, countLikes, listMyLikes, listComments, addComment, listPeople, listMyFollows, toggleFollow, updatePost, deletePost, updateComment, deleteComment, updateProfile, listConversations, getOrCreateConversation, listMessages, sendMessage, markMessageRead, listFollowers, createNotification, listNotifications, markNotificationRead, sendFriendRequest, respondToFriendRequest, uploadProfileImage, createGroup, createPage, listMyGroups, listMyPages, countLikesForPosts, listGroups, listPages, listMyPageFollows, togglePageFollow, listGroupMembers, joinGroup, leaveGroup, loadCommunityPosts, getGroupPostPermissions, updateGroup, updatePage, deleteGroup, deletePage, uploadCommunityImage, Permission, Role, inviteToGroup, listMyGroupInvites, respondToGroupInvite, listPageFollowersWithProfiles, setPostReaction, countReactionTypesForPosts, countCommentsForPosts, recordPostShare, loadAdminDashboard } from "./lib/appwrite";

function Avatar({ name = "Member", url, size = "" }) {
  const initial = (name || "M").trim().slice(0, 1).toUpperCase();
  return <div className={"avatar " + size}>{url ? <img src={url} alt="" loading="lazy" decoding="async" /> : initial}</div>;
}
function ago(value) {
  const seconds = Math.max(1, Math.floor((Date.now() - new Date(value || Date.now()).getTime()) / 1000));
  if (seconds < 60) return "now";
  if (seconds < 3600) return Math.floor(seconds / 60) + "m";
  if (seconds < 86400) return Math.floor(seconds / 3600) + "h";
  return Math.floor(seconds / 86400) + "d";
}
const uiText = { English: { Home:"Home", Friends:"Friends", Create:"Create", Chat:"Chat", Profile:"Profile", notifications:"Notifications", menu:"Menu", search:"Search", options:"More options", groups:"Create Group", pages:"Create Page", password:"Change Password", logout:"Log out", deletePost:"Delete this post?", deleteComment:"Delete this comment?", cancel:"Cancel", delete:"Delete" }, Hausa: { Home:"Gida", Friends:"Abokai", Create:"Ƙirƙira", Chat:"Saƙonni", Profile:"Bayanan martaba", notifications:"Sanarwa", menu:"Menu", search:"Bincika", options:"Ƙarin zaɓuɓɓuka", groups:"Ƙirƙiri ƙungiya", pages:"Ƙirƙiri shafi", password:"Canza kalmar sirri", logout:"Fita", deletePost:"A goge wannan wallafa?", deleteComment:"A goge wannan sharhi?", cancel:"Soke", delete:"Goge" }, Yoruba: { Home:"Ile", Friends:"Awọn ọrẹ", Create:"Ṣẹda", Chat:"Ifiranṣẹ", Profile:"Profaili", notifications:"Awọn iwifunni", menu:"Akojọ", search:"Wa", options:"Awọn aṣayan diẹ sii", groups:"Ṣẹda ẹgbẹ", pages:"Ṣẹda oju-iwe", password:"Yi ọrọ igbaniwọle pada", logout:"Jade", deletePost:"Pa atẹjade yii rẹ?", deleteComment:"Pa asọye yii rẹ?", cancel:"Fagilee", delete:"Pa rẹ" } };
const nav = [
  { name: "Home", icon: Home },
  { name: "Friends", icon: Users },
  { name: "Create", icon: Plus },
  { name: "Chat", icon: MessageSquare },
  { name: "Profile", icon: UserRound }
];

export default function App() {
  const [user, setUser] = useState(null);
  const [adminData, setAdminData] = useState(null);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState("");
  const isAdmin = ["internationalworldplan@gmail.com", "yahyasaidumodibbo@gmail.com", "nisauljanna58@gmail.com"].includes(String(user?.email || "").toLowerCase());
  const [authChecking, setAuthChecking] = useState(true);
  const [gender, setGender] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [profile, setProfile] = useState(null);
  const [feed, setFeed] = useState([]);
  const [feedLoading, setFeedLoading] = useState(false);
  const [feedRefreshing, setFeedRefreshing] = useState(false);
  const [touchStartY, setTouchStartY] = useState(0);
  const [page, setPage] = useState("Home");
  const [peopleMode, setPeopleMode] = useState("My Friends");
  const [lightbox, setLightbox] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [topSearchOpen, setTopSearchOpen] = useState(false);
  const [language, setLanguage] = useState(() => { try { return localStorage.getItem("allinone-language") || "English"; } catch { return "English"; } });
  const [confirmAction, setConfirmAction] = useState(null);
  const t = uiText[language] || uiText.English;
  const [chatMobileOpen, setChatMobileOpen] = useState(false);
  const [friendsTab, setFriendsTab] = useState("friends");
  const [chatMessagesLoading, setChatMessagesLoading] = useState(false);
  const [viewedMember, setViewedMember] = useState(null);
  const [passwordForm, setPasswordForm] = useState({ oldPassword: "", newPassword: "", confirmPassword: "" });
  const [authMode, setAuthMode] = useState("login");
  const [authOpen, setAuthOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [authError, setAuthError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [composer, setComposer] = useState("");
  const [media, setMedia] = useState(null);
  const [liked, setLiked] = useState([]);
  const [myReactions, setMyReactions] = useState({});
  const [likeCounts, setLikeCounts] = useState({});
  const [reactionCounts, setReactionCounts] = useState({});
  const [commentCounts, setCommentCounts] = useState({});
  const [shareCounts, setShareCounts] = useState({});
  const [openComments, setOpenComments] = useState({});
  const [commentsByPost, setCommentsByPost] = useState({});
  const [commentDrafts, setCommentDrafts] = useState({});
  const [people, setPeople] = useState([]);
  const [following, setFollowing] = useState([]);
  const [followers, setFollowers] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [search, setSearch] = useState("");
  const [profileTab, setProfileTab] = useState("Posts");
  const [profileName, setProfileName] = useState("");
  const [profileBio, setProfileBio] = useState("");
  const [profileDetails, setProfileDetails] = useState({ location: "", website: "", work: "", education: "" });
  const [groupForm, setGroupForm] = useState({ name: "", description: "", privacy: "public" });
  const [pageForm, setPageForm] = useState({ name: "", category: "", description: "" });
  const [myGroups, setMyGroups] = useState([]);
  const [myPages, setMyPages] = useState([]);
  const [groups, setGroups] = useState([]);
  const [pages, setPages] = useState([]);
  const [pageFollows, setPageFollows] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [selectedPage, setSelectedPage] = useState(null);
  const [groupMembers, setGroupMembers] = useState([]);
  const [groupPosts, setGroupPosts] = useState([]);
  const [pagePosts, setPagePosts] = useState([]);
  const [pageFollowers, setPageFollowers] = useState([]);
  const [groupInvites, setGroupInvites] = useState([]);
  const [inviteTargetId, setInviteTargetId] = useState("");
  const [communityComposer, setCommunityComposer] = useState("");
  const [communityMedia, setCommunityMedia] = useState(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [chatTarget, setChatTarget] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageDraft, setMessageDraft] = useState("");

  const loadAdminStats = async () => { setAdminLoading(true); setAdminError(""); try { setAdminData(await loadAdminDashboard()); } catch (error) { setAdminError(error.message || "Unable to load dashboard."); } finally { setAdminLoading(false); } };
  useEffect(() => { if (page === "Admin" && isAdmin && user) loadAdminStats(); }, [page, user?.$id, isAdmin]);
  useEffect(() => { let alive = true; getCurrentUser().then(value => { if (alive) setUser(value); }).catch(() => { if (alive) setUser(null); }).finally(() => { if (alive) setAuthChecking(false); }); return () => { alive = false; }; }, []);

  useEffect(() => {
    let alive = true;
    if (!user) {
      setFeed([]); setProfile(null); setLiked([]); setFollowing([]); setFollowers([]); setNotifications([]); setPeople([]);
      setConversations([]); setActiveConversation(null); setMessages([]); setGroups([]); setPages([]); setGroupInvites([]); setPageFollows([]); setMyGroups([]); setMyPages([]);
      setFeedLoading(false);
      return () => { alive = false; };
    }
    setFeedLoading(true);
    // Load the profile and feed first so a slow secondary request cannot hold up the screen.
    Promise.all([
      ensureProfile(user),
      loadFeed(),
      listMyLikes(user.$id),
      listMyFollows(user.$id)
    ]).then(([p, posts, likes, follows]) => {
      if (!alive) return;
      setProfile(p);
      setProfileName(p.display_name || user.name || "");
      setProfileBio(p.bio || "");
      setProfileDetails({ location: p.location || "", website: p.website || "", work: p.work || "", education: p.education || "" });
      setFeed(posts);
      setLiked(likes.map(x => x.post_id));
      setMyReactions(Object.fromEntries(likes.map(x => [x.post_id, x.reaction || "Like"])));
      setFollowing(follows.map(x => x.following_id));
      setShareCounts(Object.fromEntries(posts.map(post => [post.$id, Number(post.share_count || 0)])));
      setFeedLoading(false);

      const postIds = posts.map(post => post.$id);
      Promise.all([countLikesForPosts(postIds), countReactionTypesForPosts(postIds), countCommentsForPosts(postIds)])
        .then(([likeRows, reactions, comments]) => {
          if (alive) { setLikeCounts(likeRows); setReactionCounts(reactions); setCommentCounts(comments); }
        }).catch(() => {});

      // Load secondary sections independently after the first screen is ready.
      Promise.allSettled([
        listPeople(user.$id),
        listConversations(user.$id),
        listFollowers(user.$id),
        listNotifications(user.$id)
      ]).then(results => {
        if (!alive) return;
        if (results[0].status === "fulfilled") setPeople(results[0].value);
        if (results[1].status === "fulfilled") setConversations(results[1].value);
        if (results[2].status === "fulfilled") setFollowers(results[2].value.map(x => x.follower_id));
        if (results[3].status === "fulfilled") setNotifications(results[3].value);
      });
    }).catch(err => {
      if (alive) setNotice(err.message || "Could not load account data.");
    }).finally(() => { if (alive) setFeedLoading(false); });
    return () => { alive = false; };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    if (page === "Create Group" || page === "Group") {
      Promise.all([listGroups(), listMyGroups(user.$id), listMyGroupInvites(user.$id)]).then(([all, mine, invites]) => {
        if (!active) return;
        setGroups(all); setMyGroups(mine.map(row => row.group_id)); setGroupInvites(invites);
      }).catch(err => { if (active) setNotice(err.message || "Could not load groups."); });
    }
    if (page === "Create Page" || page === "Page") {
      Promise.all([listPages(), listMyPages(user.$id), listMyPageFollows(user.$id)]).then(([all, mine, follows]) => {
        if (!active) return;
        setPages(all); setMyPages(mine); setPageFollows(follows);
      }).catch(err => { if (active) setNotice(err.message || "Could not load pages."); });
    }
    return () => { active = false; };
  }, [user, page]);

  useEffect(() => {
    if (!user) return;
    const refreshNotifications = async () => { try { setNotifications(await listNotifications(user.$id)); } catch {} };
    const timer = setInterval(() => { if (document.visibilityState === "visible") refreshNotifications(); }, 15000);
    return () => clearInterval(timer);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const refreshInbox = async () => { try { const rows = await listConversations(user.$id); if (active) setConversations(rows); } catch {} };
    refreshInbox();
    const timer = setInterval(() => { if (document.visibilityState === "visible") refreshInbox(); }, 15000);
    const onVisible = () => { if (document.visibilityState === "visible") refreshInbox(); };
    window.addEventListener("focus", refreshInbox);
    document.addEventListener("visibilitychange", onVisible);
    return () => { active = false; clearInterval(timer); window.removeEventListener("focus", refreshInbox); document.removeEventListener("visibilitychange", onVisible); };
  }, [user]);

  useEffect(() => {
    if (!user || page !== "Friends") return;
    let active = true;
    const refreshFollowStatus = async () => {
      try {
        const [mine, theirs] = await Promise.all([listMyFollows(user.$id), listFollowers(user.$id)]);
        if (active) {
          setFollowing(mine.map(row => row.following_id));
          setFollowers(theirs.map(row => row.follower_id));
        }
      } catch {}
    };
    refreshFollowStatus();
    const timer = setInterval(refreshFollowStatus, 15000);
    return () => { active = false; clearInterval(timer); };
  }, [user, page]);

  useEffect(() => {
    if (!activeConversation || !user) return;
    let alive = true;
    const refresh = async () => {
      try {
        const rows = await listMessages(activeConversation.$id);
        if (alive) {
          setMessages(rows);
          const unread = rows.filter(m => m.recipient_id === user.$id && !m.is_read);
          if (unread.length) {
            await Promise.all(unread.map(m => markMessageRead(m.$id).catch(() => null)));
            const refreshed = await listConversations(user.$id).catch(() => null);
            if (alive && refreshed) setConversations(refreshed);
          }
        }
      } catch (err) { if (alive) setNotice("Could not load messages. Check your connection."); }
      finally { if (alive) setChatMessagesLoading(false); }
    };
    refresh();
    const poll = setInterval(refresh, 5000);
    return () => { alive = false; clearInterval(poll); };
  }, [activeConversation, user]);

  const searchedPeople = useMemo(() => people.filter(p => (p.display_name || "").toLowerCase().includes(search.toLowerCase())), [people, search]);
  const myPosts = useMemo(() => feed.filter(p => p.user_id === user?.$id), [feed, user]);
  const followedPeople = useMemo(() => people.filter(p => following.includes(p.user_id)), [people, following]);
  const friendPeople = useMemo(() => people.filter(p => following.includes(p.user_id) && followers.includes(p.user_id)), [people, following, followers]);
  const chatEligiblePeople = friendPeople;
  const unreadNotifications = notifications.filter(item => !item.is_read).length;
  const unreadMessages = conversations.reduce((total, conversation) => total + Number(conversation.unread_count || 0), 0);
  const visibleFriends = friendsTab === "friends"
    ? friendPeople.filter(person => (person.display_name || "").toLowerCase().includes(search.toLowerCase()))
    : people.filter(person => !friendPeople.some(friend => friend.user_id === person.user_id) && !following.includes(person.user_id) && (person.display_name || "").toLowerCase().includes(search.toLowerCase()));

  async function refreshFeed() {
    if (!user || feedRefreshing) return;
    setFeedRefreshing(true);
    try {
      const latest = await loadFeed(true);
      setFeed(latest);
      setShareCounts(Object.fromEntries(latest.map(post => [post.$id, Number(post.share_count || 0)])));
      setNotice("Feed updated.");
    } catch { setNotice("Could not refresh posts. Check your connection."); }
    finally { setFeedRefreshing(false); }
  }

  function openAuth(mode = "login") {
    setAuthMode(mode); setAuthError(""); setAuthOpen(true);
  }
  function selectMediaFile(file, setter) {
    if (!file) { setter(null); return; }
    if (file.type.startsWith("video/") && file.size > 45 * 1024 * 1024) { setNotice("Video is too large. You can upload videos up to 45 MB."); return; }
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) { setNotice("Please choose a valid image or video."); return; }
    setter(file);
  }
  async function submitAuth(e) {
    e.preventDefault(); setAuthError(""); setBusy(true);
    try {
      if (!isConfigured) throw new Error("Appwrite configuration is incomplete.");
      let signedIn = null;
      // Keep the existing device session. Appwrite prohibits creating a second
      // session while one is already active on this browser/device.
      try { signedIn = await account.get(); } catch { signedIn = null; }

      if (authMode === "signup") {
        if (!displayName.trim()) throw new Error("Please enter your name.");
        if (!gender || !dateOfBirth || !phoneNumber.trim()) throw new Error("Please complete gender, date of birth and phone number.");
        const birth = new Date(dateOfBirth + "T00:00:00");
        const age = (Date.now() - birth.getTime()) / 31557600000;
        if (!Number.isFinite(birth.getTime()) || age < 13 || age > 120) throw new Error("Please enter a valid date of birth. You must be at least 13 years old.");
        if (signedIn) {
          await account.deleteSession({ sessionId: "current" });
          signedIn = null;
        }
        await account.create({ userId: ID.unique(), email, password, name: displayName.trim() });
        signedIn = await account.createEmailPasswordSession({ email, password });
        signedIn = await account.get();
        await account.updatePrefs({ gender, date_of_birth: dateOfBirth, phone_number: phoneNumber.trim() });
      } else if (signedIn) {
        // Never silently show a different saved account when the visitor typed
        // credentials for another email on this same device.
        if ((signedIn.email || "").toLowerCase() !== email.trim().toLowerCase()) {
          throw new Error("An account is already signed in on this device. Log out first, then sign in with the other email.");
        }
      } else {
        await account.createEmailPasswordSession({ email: email.trim(), password });
        signedIn = await account.get();
      }
      if (authMode === "signup") await ensureProfile(signedIn);
      setUser(signedIn); setAuthOpen(false); setPassword(""); setPage("Home");
    } catch (err) {
      const message = err?.message || "Could not sign in. Please try again.";
      setAuthError(/failed to fetch|network|fetch/i.test(message) ? "Could not connect. Check your internet connection and try again." : message);
    }
    finally { setBusy(false); }
  }
  async function changePassword(e) {
    e.preventDefault();
    if (passwordForm.newPassword.length < 8) return setNotice("Your new password must be at least 8 characters.");
    if (passwordForm.newPassword !== passwordForm.confirmPassword) return setNotice("The new passwords do not match.");
    setBusy(true);
    try {
      await account.updatePassword({ password: passwordForm.newPassword, oldPassword: passwordForm.oldPassword });
      setPasswordForm({ oldPassword: "", newPassword: "", confirmPassword: "" });
      setNotice("Password updated successfully.");
      setPage("Home");
    } catch (err) { setNotice(err.message || "Could not update password."); }
    finally { setBusy(false); }
  }
  async function logout() {
    try { await account.deleteSession({ sessionId: "current" }); } catch {}
    setUser(null); setPage("Home"); setAuthOpen(false);
  }
  async function handleReaction(postId, reaction) {
    if (!user) return openAuth();
    try {
      const previous = myReactions[postId] || null;
      const next = await setPostReaction(user, postId, reaction);
      setMyReactions(old => {
        const updated = { ...old };
        if (next) updated[postId] = next;
        else delete updated[postId];
        return updated;
      });
      setLiked(old => next ? (old.includes(postId) ? old : [...old, postId]) : old.filter(id => id !== postId));
      if (!previous && next) setLikeCounts(old => ({ ...old, [postId]: (old[postId] || 0) + 1 }));
      if (previous && !next) setLikeCounts(old => ({ ...old, [postId]: Math.max(0, (old[postId] || 0) - 1) }));
      setReactionCounts(old => {
        const current = old[postId] || { like: 0, love: 0 };
        const updated = { ...current };
        if (previous === "Love") updated.love = Math.max(0, updated.love - 1);
        else if (previous === "Like" || (previous === null && liked.includes(postId))) updated.like = Math.max(0, updated.like - 1);
        if (next === "Love") updated.love += 1;
        else if (next === "Like") updated.like += 1;
        return { ...old, [postId]: updated };
      });
      if (next && !previous) {
        const target = [...feed,...groupPosts,...pagePosts].find(x => x.$id === postId);
        if (target) createNotification(target.user_id, user.$id, "like", (profile?.display_name || user.name || "Someone") + (next === "Love" ? " loved your post." : " liked your post."), postId).catch(() => {});
      }
    } catch (err) { setNotice(err.message || "Could not update reaction."); }
  }
  async function toggleComments(postId) {
    const opening = !openComments[postId];
    setOpenComments(old => ({ ...old, [postId]: opening }));
    if (opening && !commentsByPost[postId]) {
      try { const rows = await listComments(postId); setCommentsByPost(old => ({ ...old, [postId]: rows })); }
      catch (err) { setNotice("Could not load comments."); }
    }
  }
  async function submitComment(e, postId) {
    e.preventDefault();
    const content = (commentDrafts[postId] || "").trim();
    if (!content) return;
    try {
      const row = await addComment(user, postId, content);
      setCommentsByPost(old => ({ ...old, [postId]: [...(old[postId] || []), { ...row, author: profile?.display_name || user.name }] }));
      setCommentCounts(old => ({ ...old, [postId]: (old[postId] || 0) + 1 }));
      const target = [...feed,...groupPosts,...pagePosts].find(x => x.$id === postId); if (target) createNotification(target.user_id, user.$id, "comment", (profile?.display_name || user.name || "Someone") + " commented on your post.", postId).catch(() => {});
      setCommentDrafts(old => ({ ...old, [postId]: "" }));
    } catch (err) { setNotice(err.message || "Could not post comment."); }
  }
  async function editComment(comment) {
    const value = window.prompt("Edit your comment:", comment.content);
    if (value === null || !value.trim() || value.trim() === comment.content) return;
    try {
      await updateComment(comment.$id, value);
      setCommentsByPost(old => Object.fromEntries(Object.entries(old).map(([id, rows]) => [id, rows.map(row => row.$id === comment.$id ? { ...row, content: value.trim() } : row)])));
    } catch (err) { setNotice("Could not edit comment."); }
  }
  async function removeComment(comment, postId) {
    setConfirmAction({ title: t.deleteComment, run: async () => {
      try {
        await deleteComment(comment.$id);
        setCommentsByPost(old => ({ ...old, [postId]: (old[postId] || []).filter(x => x.$id !== comment.$id) }));
        setCommentCounts(old => ({ ...old, [postId]: Math.max(0, (old[postId] || 0) - 1) }));
      } catch { setNotice("Could not delete comment. Please try again."); }
    }});
  }
  async function editMyPost(post) {
    const value = window.prompt("Gyara rubutun post:", post.content || "");
    if (value === null || value.trim() === (post.content || "").trim()) return;
    try {
      await updatePost(post.$id, value);
      setFeed(old => old.map(x => x.$id === post.$id ? { ...x, content: value.trim() } : x)); setGroupPosts(old => old.map(x => x.$id === post.$id ? { ...x, content: value.trim() } : x)); setPagePosts(old => old.map(x => x.$id === post.$id ? { ...x, content: value.trim() } : x));
      setNotice("Your post was updated.");
    } catch (err) { setNotice("Could not edit post."); }
  }
  async function removeMyPost(post) {
    setConfirmAction({ title: t.deletePost, run: async () => {
      try {
        await deletePost(post.$id);
        setFeed(old => old.filter(x => x.$id !== post.$id)); setGroupPosts(old => old.filter(x => x.$id !== post.$id)); setPagePosts(old => old.filter(x => x.$id !== post.$id));
        setNotice("Post deleted.");
      } catch { setNotice("Could not delete post. Please try again."); }
    }});
  }
  async function submitPost(e) {
    e.preventDefault();
    if (!composer.trim() && !media) return;
    if (media?.type?.startsWith("video/") && media.size > 45 * 1024 * 1024) return setNotice("Video is too large. Choose a video under 45 MB.");
    setBusy(true);
    try {
      const row = await publishPost(user, composer, media);
      setFeed(old => [{ ...row, author: profile?.display_name || user.name || user.email }, ...old]);
      setComposer(""); setMedia(null); setPage("Home"); setNotice("Your post was published.");
    } catch (err) { setNotice(err.message || "Could not publish post. Check Appwrite Storage permissions."); }
    finally { setBusy(false); }
  }
  async function sharePost(post) {
    try {
      const shareUrl = new URL(location.href);
      shareUrl.searchParams.set("post", post.$id);
      const shareText = post.content || "Check out this post on All In One";
      if (Capacitor.isNativePlatform()) {
        await Share.share({ title: "All In One", text: shareText, url: shareUrl.toString(), dialogTitle: "Share post" });
        await Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
      } else if (navigator.share) {
        await navigator.share({ title: "All In One", text: shareText, url: shareUrl.toString() });
      } else {
        await navigator.clipboard.writeText(shareText + " " + shareUrl.toString());
        setNotice("An kwafi hanyar post.");
      }
      const updated = await recordPostShare(post.$id);
      setShareCounts(old => ({ ...old, [post.$id]: Number(updated.share_count || 0) }));
    } catch (err) { if (err?.name !== "AbortError") setNotice(err.message || "Could not share this post."); }
  }
  async function followPerson(targetId) {
    if (!user?.$id || !targetId || targetId === user.$id) {
      setNotice("Please sign in and choose another member.");
      return;
    }
    if (friendPeople.some(person => person.user_id === targetId) || following.includes(targetId)) return;
    try {
      await sendFriendRequest(user, targetId, profile?.display_name || user.name || "Someone");
      setFollowing(old => old.includes(targetId) ? old : [...old, targetId]);
      setNotice("Friend request sent.");
      setNotifications(await listNotifications(user.$id));
    } catch (err) { setNotice(err.message || "Could not send friend request."); }
  }
  async function answerFriendRequest(item, accept) {
    try {
      await respondToFriendRequest(user, item, accept);
      setNotifications(await listNotifications(user.$id));
      const [mine, theirs] = await Promise.all([listMyFollows(user.$id), listFollowers(user.$id)]);
      setFollowing(mine.map(row => row.following_id));
      setFollowers(theirs.map(row => row.follower_id));
      if (accept) {
        createNotification(item.actor_id, user.$id, "friend_accepted", (profile?.display_name || user.name || "Someone") + " accepted your friend request.", user.$id).catch(() => {});
        const person = people.find(row => row.user_id === item.actor_id) || { user_id: item.actor_id, display_name: "Friend" };
        const conversation = await getOrCreateConversation(user, item.actor_id);
        setMessages([]);
        setChatMessagesLoading(true);
        setChatTarget(person);
        setActiveConversation(conversation);
        setConversations(await listConversations(user.$id));
        setChatMobileOpen(true);
        setPage("Chat");
        setNotice("Friend request accepted. Your private chat is ready.");
      } else {
        setNotice("Friend request declined.");
      }
    } catch (err) { setNotice(err.message || "Could not respond to friend request."); }
  }
  async function saveProfile(e) {
    e.preventDefault();
    try {
      const updated = await updateProfile(user, { display_name: profileName, bio: profileBio, ...profileDetails });
      setProfile(updated); setEditingProfile(false); setNotice("Profile updated.");
    } catch (err) { setNotice("Could not update profile."); }
  }
  async function handleProfileImage(file, kind) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setNotice("Please choose an image file.");
    try { const updated = await uploadProfileImage(user, file, kind); setProfile(updated); setNotice(kind === "cover" ? "Cover photo updated." : "Profile photo updated."); }
    catch (err) { setNotice(err.message || "Could not upload image."); }
  }
  async function submitGroup(e) { e.preventDefault(); setBusy(true); try { const row = await createGroup(user, groupForm.name, groupForm.description, groupForm.privacy); setGroups(old => [row, ...old]); setMyGroups(old => [...old, row.$id]); setGroupForm({ name: "", description: "", privacy: "public" }); setNotice("Group created successfully."); await openGroup(row); } catch (err) { setNotice(err.message || "Could not create group."); } finally { setBusy(false); } }
  async function submitPage(e) { e.preventDefault(); setBusy(true); try { const row = await createPage(user, pageForm.name, pageForm.category, pageForm.description); setMyPages(old => [row, ...old]); setPages(old => [row, ...old]); setPageForm({ name: "", category: "", description: "" }); setNotice("Page created successfully."); await openPage(row); } catch (err) { setNotice(err.message || "Could not create page."); } finally { setBusy(false); } }
  async function openGroup(group) {
    setSelectedGroup(group); setSelectedPage(null); setPage("Group"); setCommunityComposer(""); setCommunityMedia(null);
    try {
      const [members, posts] = await Promise.all([listGroupMembers(group.$id), loadCommunityPosts("group_id", group.$id)]);
      setGroupMembers(members); setGroupPosts(posts);
      const [likes, counts] = await Promise.all([listMyLikes(user.$id), countLikesForPosts(posts.map(post => post.$id))]);
      setLiked(old => [...new Set([...old, ...likes.filter(row => posts.some(post => post.$id === row.post_id)).map(row => row.post_id)])]); setMyReactions(old => ({...old,...Object.fromEntries(likes.filter(row => posts.some(post => post.$id === row.post_id)).map(row => [row.post_id,row.reaction || "Like"]))})); setLikeCounts(old => ({...old,...counts}));
    } catch (err) { setNotice(err.message || "Could not load group."); }
  }
  async function openPage(pageRow) {
    setSelectedPage(pageRow); setSelectedGroup(null); setPage("Page"); setCommunityComposer(""); setCommunityMedia(null);
    try { const posts = await loadCommunityPosts("page_id", pageRow.$id); setPagePosts(posts); setPageFollowers(await listPageFollowersWithProfiles(pageRow.$id)); const [likes,counts] = await Promise.all([listMyLikes(user.$id),countLikesForPosts(posts.map(post => post.$id))]); setLiked(old => [...new Set([...old,...likes.filter(row => posts.some(post => post.$id === row.post_id)).map(row => row.post_id)])]); setMyReactions(old => ({...old,...Object.fromEntries(likes.filter(row => posts.some(post => post.$id === row.post_id)).map(row => [row.post_id,row.reaction || "Like"]))})); setLikeCounts(old => ({...old,...counts})); }
    catch (err) { setNotice(err.message || "Could not load page."); }
  }
  async function sendGroupInvite() {
    if (!selectedGroup || !inviteTargetId) return;
    try { await inviteToGroup(user, selectedGroup, inviteTargetId); const person = people.find(p => p.user_id === inviteTargetId); createNotification(inviteTargetId,user.$id,"group_invite","You were invited to join " + selectedGroup.name + ".",selectedGroup.$id).catch(()=>{}); setInviteTargetId(""); setNotice("Invitation sent to " + (person?.display_name || "member") + "."); } catch(err) { setNotice(err.message || "Could not send invitation."); }
  }
  async function answerGroupInvite(invite, accept) {
    try { const group = await respondToGroupInvite(user, invite, accept); setGroupInvites(old => old.filter(item => item.$id !== invite.$id)); if (accept) { setMyGroups(old => [...new Set([...old, group.$id])]); setGroups(old => old.some(item => item.$id === group.$id) ? old : [group,...old]); await openGroup(group); } setNotice(accept ? "You joined the group." : "Invitation declined."); } catch(err) { setNotice(err.message || "Could not update invitation."); }
  }
  async function joinGroupFromCard(group) { try { await joinGroup(user, group); setMyGroups(old => old.includes(group.$id) ? old : [...old, group.$id]); createNotification(group.owner_id,user.$id,"group_join",(profile?.display_name || user.name || "Someone") + " joined your group " + group.name + ".",group.$id).catch(()=>{}); setNotice("You joined the group."); } catch (err) { setNotice(err.message || "Could not join group."); } }
  async function joinSelectedGroup() {
    if (!selectedGroup) return;
    try {
      await joinGroup(user, selectedGroup);
      setMyGroups(old => old.includes(selectedGroup.$id) ? old : [...old, selectedGroup.$id]);
      const members = await listGroupMembers(selectedGroup.$id); setGroupMembers(members);
      createNotification(selectedGroup.owner_id, user.$id, "group_join", (profile?.display_name || user.name || "Someone") + " joined your group " + selectedGroup.name + ".", selectedGroup.$id).catch(() => {});
      setNotice("You joined the group.");
    } catch (err) { setNotice(err.message || "Could not join group."); }
  }
  async function leaveSelectedGroup() {
    if (!selectedGroup) return;
    try {
      await leaveGroup(user, selectedGroup);
      setMyGroups(old => old.filter(id => id !== selectedGroup.$id));
      setGroupMembers(await listGroupMembers(selectedGroup.$id)); setNotice("You left the group.");
    } catch (err) { setNotice(err.message || "Could not leave group."); }
  }
  async function toggleSelectedPageFollow() {
    if (!selectedPage) return;
    try {
      const followed = await togglePageFollow(user, selectedPage);
      setPageFollows(old => followed ? [...old, selectedPage.$id] : old.filter(id => id !== selectedPage.$id));
      setPageFollowers(await listPageFollowersWithProfiles(selectedPage.$id));
      if (followed) createNotification(selectedPage.owner_id, user.$id, "page_follow", (profile?.display_name || user.name || "Someone") + " followed your page " + selectedPage.name + ".", selectedPage.$id).catch(() => {});
    } catch (err) { setNotice(err.message || "Could not update page follow."); }
  }
  async function submitCommunityPost(e) {
    e.preventDefault();
    if (!communityComposer.trim() && !communityMedia) return;
    if (communityMedia?.type?.startsWith("video/") && communityMedia.size > 45 * 1024 * 1024) return setNotice("Video ya yi girma. Zaɓi bidiyo da bai wuce 45 MB ba.");
    try {
      let context = {};
      if (selectedGroup) {
        if (!myGroups.includes(selectedGroup.$id)) return setNotice("Join this group before posting.");
        context = { groupId: selectedGroup.$id, groupPermissions: await getGroupPostPermissions(selectedGroup, user.$id) };
      } else if (selectedPage) {
        if (selectedPage.owner_id !== user.$id) return setNotice("Only the page owner can publish posts.");
        context = { pageId: selectedPage.$id, groupPermissions: [Permission.read(Role.users()), Permission.update(Role.user(user.$id)), Permission.delete(Role.user(user.$id))] };
      } else return;
      const row = await publishPost(user, communityComposer, communityMedia, context);
      const newPost = { ...row, author: profile?.display_name || user.name, author_avatar: profile?.avatar_url || "" };
      if (selectedGroup) setGroupPosts(old => [newPost, ...old]); else setPagePosts(old => [newPost, ...old]);
      setCommunityComposer(""); setCommunityMedia(null); setNotice("Your post was published.");
    } catch (err) { setNotice(err.message || "Could not publish community post."); }
  }
  async function changeCommunityCover(file, type) {
    const target = type === "group" ? selectedGroup : selectedPage;
    if (!target || !file) return;
    try {
      const updated = await uploadCommunityImage(user, file, type, target.$id);
      if (type.startsWith("group")) { setSelectedGroup(updated); setGroups(old => old.map(x => x.$id === updated.$id ? updated : x)); }
      else { setSelectedPage(updated); setPages(old => old.map(x => x.$id === updated.$id ? updated : x)); setMyPages(old => old.map(x => x.$id === updated.$id ? updated : x)); }
      setNotice("Cover photo updated.");
    } catch (err) { setNotice(err.message || "Could not update cover photo."); }
  }
  async function editCommunity(target, type) {
    const name = window.prompt(type === "group" ? "Group name" : "Page name", target.name);
    if (name === null || !name.trim()) return;
    const description = window.prompt("Description", target.description || "");
    if (description === null) return;
    try {
      const updated = type === "group" ? await updateGroup(target.$id, { name: name.trim(), description: description.trim() }) : await updatePage(target.$id, { name: name.trim(), description: description.trim() });
      if (type === "group") { setSelectedGroup(updated); setGroups(old => old.map(x => x.$id === updated.$id ? updated : x)); }
      else { setSelectedPage(updated); setPages(old => old.map(x => x.$id === updated.$id ? updated : x)); setMyPages(old => old.map(x => x.$id === updated.$id ? updated : x)); }
      setNotice("Details updated.");
    } catch (err) { setNotice(err.message || "Could not update details."); }
  }
  async function removeCommunity(target, type) {
    if (!window.confirm(type === "group" ? "Delete this group and its posts permanently?" : "Delete this page and its posts permanently?")) return;
    try {
      if (type === "group") { await deleteGroup(target.$id); setGroups(old => old.filter(x => x.$id !== target.$id)); setMyGroups(old => old.filter(x => x !== target.$id)); setSelectedGroup(null); }
      else { await deletePage(target.$id); setPages(old => old.filter(x => x.$id !== target.$id)); setMyPages(old => old.filter(x => x.$id !== target.$id)); setSelectedPage(null); }
      setPage(type === "group" ? "Create Group" : "Create Page"); setNotice("Deleted successfully.");
    } catch (err) { setNotice(err.message || "Could not delete."); }
  }
  async function startChat(person) {
    if (!friendPeople.some(friend => friend.user_id === person.user_id)) { setNotice("You can send a private message after the friend request is accepted."); return; }
    try {
      setMessages([]);
      setChatMessagesLoading(true);
      const conv = await getOrCreateConversation(user, person.user_id);
      setActiveConversation(conv); setChatTarget(person); setChatMobileOpen(true); setPage("Chat");
      setConversations(await listConversations(user.$id));
    } catch (err) { setChatMessagesLoading(false); setNotice(err.message || "Could not open chat. Check chat permissions."); }
  }
  async function sendChat(e) {
    e.preventDefault();
    if (!messageDraft.trim() || !activeConversation || !chatTarget) return;
    const value = messageDraft.trim(); setMessageDraft("");
    try {
      const row = await sendMessage(user, activeConversation, chatTarget.user_id, value);
      setMessages(old => [...old, row]);
      setConversations(await listConversations(user.$id));
    } catch (err) { setMessageDraft(value); setNotice(err.message || "Sakon bai tafi ba."); }
  }
  function openMemberProfile(person) {
    if (!person?.user_id) return;
    if (person.user_id === user?.$id) { setPage("Profile"); return; }
    const fullProfile = people.find(member => member.user_id === person.user_id);
    setViewedMember({ ...person, ...(fullProfile || {}) });
    setPage("MemberProfile");
    setProfileTab("Posts");
  }

  function personForConversation(conv) {
    const id = conv.user_one === user?.$id ? conv.user_two : conv.user_one;
    return people.find(p => p.user_id === id) || { user_id: id, display_name: "Member" };
  }

  if (authChecking) return <div className="auth-loading-screen"><div className="auth-loading-mark">A</div><b>ALL IN ONE</b><span>Checking your account…</span></div>;
  if (!user && authMode === "signup" && authOpen) return <div className="auth-gate auth-register-page"><section className="auth-register-card"><div className="auth-register-form"><button className="auth-back-link" type="button" onClick={() => { setAuthOpen(false); setAuthMode("login"); setAuthError(""); }}>← Back</button><div className="auth-brand"><span className="brand-mark">A</span><b>ALL IN ONE</b></div><h1>Create your account</h1><p>Create your account to share updates, meet people and stay connected.</p><form onSubmit={submitAuth}><label>Full name<input required autoComplete="name" value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Your full name"/></label><label>Email address<input type="email" autoComplete="email" inputMode="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Phone number<input type="tel" autoComplete="tel" required value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} placeholder="+234 800 000 0000"/></label><div className="auth-register-row"><label>Gender<select required value={gender} onChange={e => setGender(e.target.value)}><option value="">Select gender</option><option value="Female">Female</option><option value="Male">Male</option><option value="Prefer not to say">Prefer not to say</option></select></label><label>Date of birth<input type="date" required value={dateOfBirth} max={new Date().toISOString().slice(0,10)} onChange={e => setDateOfBirth(e.target.value)}/></label></div><label>Password<input type="password" autoComplete="new-password" minLength="8" required value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters"/></label>{authError && <div className="error-text">{authError}</div>}<button className="primary full auth-submit" disabled={busy}>{busy ? "Setting up your account…" : "Sign up"}</button></form><div className="auth-switch">Already have an account? <button onClick={() => { setAuthMode("login"); setAuthOpen(true); setAuthError(""); }}>Log in</button></div><small className="secure-note">Your account is securely managed by Appwrite.</small></div></section></div>;
  if (!user) return <div className="auth-gate">
    <div className="auth-landing">
      
      <div className="auth-landing-copy">
        <div className="auth-brand"><span className="brand-mark">A</span><b>All In One</b></div>
        <span className="auth-eyebrow">YOUR PEOPLE. YOUR COMMUNITY.</span>
        <h1>Connect with friends and the world around you.</h1>
        <p>Share moments, discover people and stay close to the ones who matter.</p>
        <div className="guest-wall-actions"><button className="primary" onClick={() => { setAuthMode("signup"); setAuthOpen(true); setAuthError(""); }}>Create new account</button><button className="outline" onClick={() => openAuth("login")}>Log in</button></div>
        <small>Join the community. It's free.</small>
      </div>
    </div>
    {authOpen && <div className="modal-backdrop auth-backdrop" onClick={() => setAuthOpen(false)}>
      <section className="auth-modal auth-modal-photo" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={() => setAuthOpen(false)} aria-label="Close"><X/></button>
        
        <div className="auth-modal-content">
          <div className="auth-brand"><span className="brand-mark">A</span><b>All In One</b></div>
          <h2>{authMode === "login" ? "Welcome back" : "Join the community"}</h2>
          <p>{authMode === "login" ? "Log in to reconnect with your community." : "Join people sharing moments and conversations."}</p>
          <form onSubmit={submitAuth}>
            {authMode === "signup" && <label>Full name<input required autoComplete="name" value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Your full name"/></label>}
            <label>Email address<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></label>
            <label>Password<input type="password" autoComplete={authMode === "login" ? "current-password" : "new-password"} minLength="8" required value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters"/></label>
            {authError && <div className="error-text">{authError}</div>}
            <button className="primary full auth-submit" disabled={busy}>{busy ? "Please wait…" : authMode === "login" ? "Log in" : "Create new account"}</button>
          </form>
          <div className="auth-switch">{authMode === "login" ? "Don't have an account?" : "Already have an account?"} <button onClick={() => { setAuthMode(authMode === "login" ? "signup" : "login"); setAuthOpen(true); setAuthError(""); }}>{authMode === "login" ? "Create new account" : "Log in"}</button></div>
          <small className="secure-note">Secure sign-in powered by Appwrite</small>
        </div>
      </section>
    </div>}
  </div>;
  const guestLock = false;
  return <div className="app-shell">
    <header className="topbar">
      <button className="brand" onClick={() => setPage("Home")}><span className="brand-mark">A</span><span>ALL IN ONE</span></button>
      {topSearchOpen && <div className="top-search top-search-mobile"><Search size={18}/><input autoFocus aria-label={t.search} placeholder={t.search + " members…"} value={search} onChange={e => { setSearch(e.target.value); if(page !== "Friends") setPage("Friends"); }}/><button className="search-close" onClick={() => { setTopSearchOpen(false); setSearch(""); }} aria-label="Close search"><X size={17}/></button></div>}
      <div className="top-actions">
        <button className="icon-button" aria-label={t.search} title={t.search} onClick={() => setTopSearchOpen(v => !v)}><Search size={20}/></button>
        <button className="icon-button notification-button" aria-label={t.notifications} title={t.notifications} onClick={() => user ? setPage("Notifications") : openAuth("login")}><Bell size={20}/>{unreadNotifications > 0 && <span className="notification-badge">{unreadNotifications > 99 ? "99+" : unreadNotifications}</span>}</button>
        <button className="icon-button" aria-label={t.menu} title={t.menu} onClick={() => setMenuOpen(true)}><Menu size={20}/></button>
      </div>
    </header>

    <div className="layout">
      <aside className="sidebar">
        <nav className="side-links">{[...nav, ...(isAdmin ? [{ name: "Admin", icon: ShieldCheck }] : [])].map(({name,icon:Icon}) => <button key={name} className={page === name ? "side-link active" : "side-link"} onClick={() => setPage(name)}><Icon size={20}/>{t[name] || name}</button>)}</nav>
        {user && <div className="side-card"><div className="side-card-icon"><Users size={20}/></div><b>Community</b><p>Connect with people, share ideas and have conversations.</p><button className="text-button" onClick={() => setPage("Friends")}>View friends →</button></div>}
        <div className="side-footer">All In One · Connect better</div>
      </aside>

      <main className="main-content">
        {guestLock ? <section className="guest-wall card"><div className="guest-wall-icon"><UserRound size={30}/></div><span className="eyebrow">ALL IN ONE COMMUNITY</span><h1>Log in or create an account to continue</h1><p>Create an account or log in to view posts, comment, like, connect and chat.</p><div className="guest-wall-actions"><button className="primary" onClick={() => { setAuthMode("signup"); setAuthOpen(true); setAuthError(""); }}>Create account</button><button className="outline" onClick={() => openAuth("login")}>Log in</button></div></section> : null}

        {!guestLock && page === "Home" && <section className="page-feed" onTouchStart={e => { if (window.scrollY <= 2) setTouchStartY(e.touches[0].clientY); }} onTouchEnd={e => { const distance = e.changedTouches[0].clientY - touchStartY; if (touchStartY > 0 && distance > 85 && window.scrollY <= 2) refreshFeed(); setTouchStartY(0); }}>
          <div className="page-heading"><div><span className="eyebrow">YOUR COMMUNITY</span><h1>Home</h1><p>See what your friends and community are sharing.</p></div><div className="feed-heading-actions"><button className="outline small" onClick={refreshFeed} disabled={feedRefreshing}>{feedRefreshing ? "Refreshing…" : "Refresh"} </button><button className="primary small" onClick={() => setPage("Create")}><Plus size={17}/> Create post</button></div></div>
          {feedLoading ? <div className="loading-feed card">Loading posts…</div> : feed.length ? <div className="feed-list">{feed.map(post => <PostCard key={post.$id} post={post} user={user} profile={profile} liked={liked} likeCount={likeCounts[post.$id] || 0} reactionCounts={reactionCounts[post.$id] || {like:0,love:0}} commentCount={commentCounts[post.$id] || 0} shareCount={shareCounts[post.$id] ?? Number(post.share_count || 0)} onReact={handleReaction} reaction={myReactions[post.$id] || (liked.includes(post.$id) ? "Like" : null)} onComment={toggleComments} onShare={sharePost} openComments={!!openComments[post.$id]} comments={commentsByPost[post.$id] || []} draft={commentDrafts[post.$id] || ""} setDraft={value => setCommentDrafts(old => ({ ...old, [post.$id]: value }))} submitComment={e => submitComment(e, post.$id)} onEditPost={editMyPost} onDeletePost={removeMyPost} onEditComment={editComment} onDeleteComment={comment => removeComment(comment, post.$id)} onOpenPhoto={setLightbox} onOpenProfile={openMemberProfile}/>)}</div> : <div className="empty card"><MessageCircle size={30}/><b>Your feed is waiting</b><p>Be the first to share a moment with your community.</p><button className="primary" onClick={() => setPage("Create")}>Share a post</button></div>}
        </section>}

        {!guestLock && page === "Friends" && <section className="friends-page">
          <div className="page-heading"><div><span className="eyebrow">YOUR COMMUNITY</span><h1>Friends</h1><p>Manage your friends and discover new people.</p></div></div>
          <div className="friends-tabs" role="tablist" aria-label="Friends sections">
            <button role="tab" aria-selected={friendsTab === "friends"} className={friendsTab === "friends" ? "active" : ""} onClick={() => { setFriendsTab("friends"); setSearch(""); }}>Your friends <span>{friendPeople.length}</span></button>
            <button role="tab" aria-selected={friendsTab === "find"} className={friendsTab === "find" ? "active" : ""} onClick={() => { setFriendsTab("find"); setSearch(""); }}>Find friends</button>
          </div>
          <div className="explore-search"><Search size={19}/><input aria-label={friendsTab === "friends" ? "Search your friends" : "Find people"} placeholder={friendsTab === "friends" ? "Search your friends…" : "Find people…"} value={search} onChange={e => setSearch(e.target.value)}/></div>
          {visibleFriends.length ? <div className="people-grid">{visibleFriends.map(person => <PersonCard key={person.$id} person={person} following={following.includes(person.user_id)} mutual={friendPeople.some(friend => friend.user_id === person.user_id)} onFollow={() => followPerson(person.user_id)} onChat={() => startChat(person)}/>)}</div> : <div className="empty card"><Users size={28}/><b>{friendsTab === "friends" ? "No friends yet" : "No new people to show"}</b><p>{friendsTab === "friends" ? "When someone accepts your friend request, they will appear here." : "People who are already your friends are hidden from this list."}</p></div>}
        </section>}

        {!guestLock && page === "Create" && <section className="create-page">
          <div className="page-heading"><div><span className="eyebrow">SHARE A MOMENT</span><h1>Create a post</h1><p>Share a photo, video or thought with your community.</p></div></div>
          <form className="create-composer card" onSubmit={submitPost}>
            <div className="composer-top"><Avatar name={profile?.display_name || user.name}/><div className="composer-field"><b>{profile?.display_name || user.name}</b><textarea aria-label="Write a post" placeholder="What's on your mind?" value={composer} onChange={e => setComposer(e.target.value)} rows="6"/></div></div>
            {media && <div className="selected-file">{media.name}<button type="button" onClick={() => setMedia(null)} aria-label="Remove file"><X size={16}/></button></div>}
            <div className="create-tools"><label aria-label="Add photo or video"><ImagePlus size={23}/><span>Add photo or video</span><input type="file" accept="image/*,video/*" hidden onChange={e => selectMediaFile(e.target.files?.[0] || null, setMedia)}/></label></div>
            <button type="submit" className="primary create-submit" disabled={busy || (!composer.trim() && !media)}>{busy ? "Sharing…" : "Share post"}</button>
          </form>
        </section>}

        {!guestLock && page === "Profile" && <section className="profile-page">
          <div className="profile-cover" style={profile?.cover_url ? { backgroundImage: `url(${profile.cover_url})` } : {}}><label className="cover-upload">Change cover photo<input type="file" accept="image/*" hidden onChange={e => handleProfileImage(e.target.files?.[0], "cover")}/></label></div>
          <div className="profile-summary card">
            <div className="profile-avatar-wrap"><Avatar name={profile?.display_name || user.name} url={profile?.avatar_url} size="xl"/><label className="avatar-upload" title="Change profile picture"><ImagePlus size={16}/><input type="file" accept="image/*" hidden onChange={e => handleProfileImage(e.target.files?.[0], "avatar")}/></label></div>
            <div className="profile-actions"><button className="outline" onClick={() => setEditingProfile(!editingProfile)}><Edit3 size={15}/> {editingProfile ? "Cancel" : "Edit profile"}</button></div>
            <h1>{profile?.display_name || user.name || "Member"}</h1><p className="profile-bio">{profile?.bio || "Welcome to my All In One profile."}</p>
            <div className="profile-counts"><span><b>{myPosts.length}</b> posts</span><span><b>{friendPeople.length}</b> friends</span></div><div className="profile-details">{profile?.work && <span>Work: {profile.work}</span>}{profile?.education && <span>Education: {profile.education}</span>}{profile?.location && <span>Lives in {profile.location}</span>}{profile?.website && <a href={profile.website.startsWith("http") ? profile.website : `https://${profile.website}`} target="_blank" rel="noreferrer">{profile.website}</a>}</div>
            {editingProfile && <form className="profile-edit-form" onSubmit={saveProfile}><label>Display name<input value={profileName} onChange={e => setProfileName(e.target.value)} required/></label><label>Bio<textarea value={profileBio} onChange={e => setProfileBio(e.target.value)} rows="3" maxLength="160"/></label><label>Location<input value={profileDetails.location} onChange={e => setProfileDetails(v => ({...v,location:e.target.value}))}/></label><label>Website<input value={profileDetails.website} onChange={e => setProfileDetails(v => ({...v,website:e.target.value}))}/></label><label>Work<input value={profileDetails.work} onChange={e => setProfileDetails(v => ({...v,work:e.target.value}))}/></label><label>Education<input value={profileDetails.education} onChange={e => setProfileDetails(v => ({...v,education:e.target.value}))}/></label><button className="primary">Save profile</button></form>}
          </div>
          <div className="profile-tabs"><button className={profileTab === "Posts" ? "active" : ""} onClick={() => setProfileTab("Posts")}>Posts</button><button className={profileTab === "Replies" ? "active" : ""} onClick={() => setProfileTab("Replies")}>Replies</button></div>
          {profileTab === "Posts" ? <div className="feed-list">{myPosts.length ? myPosts.map(post => <PostCard key={post.$id} post={post} user={user} profile={profile} liked={liked} likeCount={likeCounts[post.$id] || 0} reactionCounts={reactionCounts[post.$id] || {like:0,love:0}} commentCount={commentCounts[post.$id] || 0} shareCount={shareCounts[post.$id] ?? Number(post.share_count || 0)} onReact={handleReaction} reaction={myReactions[post.$id] || (liked.includes(post.$id) ? "Like" : null)} onComment={toggleComments} onShare={sharePost} openComments={!!openComments[post.$id]} comments={commentsByPost[post.$id] || []} draft={commentDrafts[post.$id] || ""} setDraft={value => setCommentDrafts(old => ({ ...old, [post.$id]: value }))} submitComment={e => submitComment(e, post.$id)} onEditPost={editMyPost} onDeletePost={removeMyPost} onEditComment={editComment} onDeleteComment={comment => removeComment(comment, post.$id)} onOpenPhoto={setLightbox} onOpenProfile={openMemberProfile}/>) : <div className="empty card"><b>No posts on your profile</b><p>Posts you share will appear here.</p></div>}</div> : <div className="empty card"><b>No replies yet</b><p>Your comments will appear here.</p></div>}
        </section>}

        {!guestLock && page === "MemberProfile" && viewedMember && <section className="profile-page member-profile-page">
          <div className="page-heading"><button className="outline small" onClick={() => setPage("Home")}>← Back</button><div><span className="eyebrow">ALL IN ONE MEMBER</span><h1>Profile</h1></div></div>
          <div className="profile-cover" style={viewedMember.cover_url ? { backgroundImage: `url(${viewedMember.cover_url})` } : {}}></div>
          <div className="profile-summary card">
            <Avatar name={viewedMember.display_name || "Member"} url={viewedMember.avatar_url} size="xl"/>
            <h1>{viewedMember.display_name || "All In One Member"}</h1>
            <p className="profile-bio">{viewedMember.bio || "Welcome to this All In One profile."}</p>
            <div className="profile-counts"><span><b>{feed.filter(post => post.user_id === viewedMember.user_id).length}</b> posts</span></div>
            <div className="profile-details">{viewedMember.work && <span>Work: {viewedMember.work}</span>}{viewedMember.education && <span>Education: {viewedMember.education}</span>}{viewedMember.location && <span>Lives in {viewedMember.location}</span>}{viewedMember.website && <a href={viewedMember.website.startsWith("http") ? viewedMember.website : `https://${viewedMember.website}`} target="_blank" rel="noreferrer">{viewedMember.website}</a>}</div>
            {friendPeople.some(friend => friend.user_id === viewedMember.user_id) && <button className="primary small" onClick={() => startChat(viewedMember)}>Message</button>}
          </div>
          <div className="profile-tabs"><button className="active">Posts</button></div>
          <div className="feed-list">{feed.filter(post => post.user_id === viewedMember.user_id).length ? feed.filter(post => post.user_id === viewedMember.user_id).map(post => <PostCard key={post.$id} post={post} user={user} profile={profile} liked={liked} likeCount={likeCounts[post.$id] || 0} reactionCounts={reactionCounts[post.$id] || {like:0,love:0}} commentCount={commentCounts[post.$id] || 0} shareCount={shareCounts[post.$id] ?? Number(post.share_count || 0)} onReact={handleReaction} reaction={myReactions[post.$id] || (liked.includes(post.$id) ? "Like" : null)} onComment={toggleComments} onShare={sharePost} openComments={!!openComments[post.$id]} comments={commentsByPost[post.$id] || []} draft={commentDrafts[post.$id] || ""} setDraft={value => setCommentDrafts(old => ({ ...old, [post.$id]: value }))} submitComment={e => submitComment(e, post.$id)} onEditPost={editMyPost} onDeletePost={removeMyPost} onEditComment={editComment} onDeleteComment={comment => removeComment(comment, post.$id)} onOpenPhoto={setLightbox} onOpenProfile={openMemberProfile}/>) : <div className="empty card"><b>No posts yet</b><p>This member has not shared any posts.</p></div>}</div>
        </section>}

        {!guestLock && page === "Chat" && <section className="chat-page">
          <div className="page-heading"><div><span className="eyebrow">PRIVATE MESSAGES</span><h1>Chat</h1><p>Your conversations, newest messages first.</p></div></div>
          <div className={chatMobileOpen && activeConversation ? "chat-layout card mobile-chat-open" : "chat-layout card"}>
            <div className="chat-list">
              <div className="chat-list-title">Messages</div>
              {conversations.filter(conv => friendPeople.some(friend => friend.user_id === (conv.user_one === user.$id ? conv.user_two : conv.user_one))).map(conv => { const person = personForConversation(conv); return <button key={conv.$id} className={activeConversation?.$id === conv.$id ? "chat-person active" : "chat-person"} onClick={() => { setMessages([]); setChatMessagesLoading(true); setActiveConversation(conv); setChatTarget(person); setChatMobileOpen(true); }}>
                <Avatar name={person.display_name} url={person.avatar_url}/>
                <span className="chat-person-copy"><b>{person.display_name || "Member"}</b><small>{conv.last_message || "Start chatting"}</small></span>
                <span className="chat-person-meta">{conv.unread_count > 0 && <i className="chat-unread-badge">{conv.unread_count > 99 ? "99+" : conv.unread_count}</i>}<small>{conv.updated_at ? ago(conv.updated_at) : ""}</small></span>
              </button>; })}
              {!conversations.some(conv => friendPeople.some(friend => friend.user_id === (conv.user_one === user.$id ? conv.user_two : conv.user_one))) && <div className="chat-inbox-empty"><MessageSquare size={30}/><b>No conversations yet</b><span>Open a friend's profile and tap Message to start chatting.</span></div>}
            </div>
            <div className="chat-window">
              {activeConversation && chatTarget ? <><div className="chat-window-head"><button className="chat-back" onClick={() => setChatMobileOpen(false)}><ArrowLeft size={19}/></button><Avatar name={chatTarget.display_name} url={chatTarget.avatar_url}/><b>{chatTarget.display_name || "Member"}</b></div><div className="message-list">{chatMessagesLoading ? <div className="chat-loading"><span className="chat-spinner"/>Loading messages…</div> : messages.map(m => <div key={m.$id} className={m.sender_id === user.$id ? "message-bubble mine" : "message-bubble"}><p>{m.content}</p><small>{ago(m.created_at || m.$createdAt)} {m.sender_id === user.$id && m.is_read ? "· Seen" : ""}</small></div>)}</div><form className="message-form" onSubmit={sendChat}><input aria-label="Write message" placeholder="Write a message…" value={messageDraft} onChange={e => setMessageDraft(e.target.value)}/><button className="primary" disabled={!messageDraft.trim()} aria-label="Send message"><Send size={18}/></button></form></> : <div className="chat-empty"><MessageSquare size={38}/><b>Select a conversation</b><span>Your private messages will appear here.</span></div>}
            </div>
          </div>
        </section>}

        {!guestLock && page === "Notifications" && <section className="notifications-page"><div className="page-heading"><div><span className="eyebrow">YOUR ACTIVITY</span><h1>Notifications</h1><p>Friend requests, likes, comments and messages.</p></div></div>{notifications.length ? <div className="notification-list card">{notifications.map(item => <div key={item.$id} className={item.is_read ? "notification-item" : "notification-item unread"}><span className="notification-icon">{item.kind === "like" ? <Heart size={18}/> : item.kind === "comment" ? <MessageCircle size={18}/> : <Users size={18}/>}</span><span className="notification-copy"><b>{item.message}</b><small>{ago(item.created_at || item.$createdAt)}</small>{item.kind === "friend_request" && <span className="friend-request-actions"><button className="primary small" onClick={() => answerFriendRequest(item,true)}>Accept</button><button className="outline small" onClick={() => answerFriendRequest(item,false)}>Decline</button></span>}</span>{item.kind !== "friend_request" && <button className="outline small" onClick={() => { markNotificationRead(item.$id).catch(() => {}); setNotifications(old => old.map(n => n.$id === item.$id ? { ...n, is_read: true } : n)); if (item.kind === "group_invite" || item.kind === "group_join") setPage("Create Group"); else if (item.kind === "page_follow") setPage("Create Page"); else if (item.target_id) setPage("Home"); }}>View</button>}</div>)}</div> : <div className="empty card"><Bell size={32}/><b>No notifications yet</b><p>Friend requests, likes and comments will appear here.</p></div>}</section>}

        {!guestLock && page === "Admin" && isAdmin && <section className="admin-dashboard">
          <div className="page-heading"><div><span className="eyebrow">PRIVATE CONTROL PANEL</span><h1><ShieldCheck size={27}/> Admin Dashboard</h1><p>Live account and community records from Appwrite.</p></div><button className="outline small" onClick={loadAdminStats} disabled={adminLoading}><RefreshCw size={15}/> {adminLoading ? "Loading…" : "Refresh data"}</button></div>
          {adminError && <div className="admin-error" role="alert">{adminError}</div>}
          {adminLoading && !adminData ? <div className="card admin-loading">Loading verified statistics…</div> : adminData && <>
            <div className="admin-welcome card"><div><b>Welcome, {adminData.admin?.name || user?.name || "Admin"}</b><span>{adminData.admin?.email || user?.email}</span></div><span className="admin-secure-label"><ShieldCheck size={16}/> Authorized admin</span></div>
            <div className="admin-stat-grid">
              <article className="admin-stat card"><span>Registered users</span><strong>{Number(adminData.stats?.registeredUsers || 0).toLocaleString()}</strong><small>Appwrite Auth accounts</small></article>
              <article className="admin-stat card"><span>Profile records</span><strong>{Number(adminData.stats?.profileRecords || 0).toLocaleString()}</strong><small>Saved member profiles</small></article>
              <article className="admin-stat card"><span>Total posts</span><strong>{Number(adminData.stats?.posts || 0).toLocaleString()}</strong><small>Community posts</small></article>
            </div>
            <div className="card admin-recent"><div className="admin-section-head"><h2>Recent signups</h2><span>Latest 8 accounts</span></div>
              {adminData.stats?.recentSignups?.length ? <div className="admin-signup-list">{adminData.stats.recentSignups.map(item => <div className="admin-signup-row" key={item.id}><div className="admin-signup-avatar">{(item.name || "M").slice(0,1).toUpperCase()}</div><div className="admin-signup-info"><b>{item.name}</b><span>{item.email}</span><small>{item.createdAt ? new Date(item.createdAt).toLocaleString() : "Date unavailable"}</small></div><span className={item.status === "Active" ? "admin-status active" : "admin-status"}>{item.status}</span></div>)}</div> : <p className="admin-empty">No signup records were returned.</p>}
            </div>
            <div className="admin-notes card"><b>Metrics not enabled yet</b><p>Online users and visitor totals are not shown as numbers because presence and anonymous visitor tracking have not been configured.</p></div>
          </>}
        </section>}
      </main>

      <aside className="rightbar"><div className="right-card"><span className="eyebrow">ALL IN ONE</span><h3>Connect. Share. Make friends.</h3><p>A place to connect and share with your community.</p><div className="mini-stat"><span><Users size={16}/> Community first</span><Check size={18}/></div></div><div className="right-note">Be respectful and keep your account safe.</div></aside>
    </div>

    <nav className="mobile-nav">{[...nav, ...(isAdmin ? [{ name: "Admin", icon: ShieldCheck }] : [])].map(({name,icon:Icon}) => <button key={name} className={page === name ? "mobile-link active" : "mobile-link"} onClick={() => { setPage(name); if(name !== "Chat") setChatMobileOpen(false); }}><span className="mobile-icon-wrap"><Icon size={21}/>{name === "Chat" && unreadMessages > 0 && <i className="nav-unread-badge">{unreadMessages > 99 ? "99+" : unreadMessages}</i>}</span><span>{name}</span></button>)}</nav>

    {menuOpen && <div className="menu-backdrop" onClick={() => setMenuOpen(false)}><section className="quick-menu" onClick={e => e.stopPropagation()}><div className="quick-menu-head"><b>{t.options}</b><button className="icon-button" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={18}/></button></div><label className="language-choice">Language<select value={language} onChange={e => { setLanguage(e.target.value); try { localStorage.setItem("allinone-language", e.target.value); } catch {} }}><option>English</option><option>Hausa</option><option>Yoruba</option></select></label><button onClick={() => { setMenuOpen(false); if(user) setPage("Create Group"); else openAuth("login"); }}><Users size={19}/> {t.groups}</button><button onClick={() => { setMenuOpen(false); if(user) setPage("Create Page"); else openAuth("login"); }}><Plus size={19}/> {t.pages}</button><button onClick={() => { setMenuOpen(false); if(user) setPage("Change Password"); else openAuth("login"); }}><Edit3 size={19}/> {t.password}</button>{user && <button className="menu-logout" onClick={() => { setMenuOpen(false); logout(); }}>{t.logout}</button>}</section></div>}
    {!guestLock && page === "Change Password" && <section className="settings-page card"><div className="page-heading"><div><span className="eyebrow">ACCOUNT SECURITY</span><h1>Change Password</h1><p>Update your password to keep your account secure.</p></div></div><form className="settings-form" onSubmit={changePassword}><label>Current password<input type="password" autoComplete="current-password" required value={passwordForm.oldPassword} onChange={e => setPasswordForm(v => ({...v,oldPassword:e.target.value}))}/></label><label>New password<input type="password" autoComplete="new-password" minLength="8" required value={passwordForm.newPassword} onChange={e => setPasswordForm(v => ({...v,newPassword:e.target.value}))}/></label><label>Confirm new password<input type="password" autoComplete="new-password" minLength="8" required value={passwordForm.confirmPassword} onChange={e => setPasswordForm(v => ({...v,confirmPassword:e.target.value}))}/></label><button className="primary" disabled={busy}>{busy ? "Saving…" : "Update password"}</button></form></section>}
    {!guestLock && page === "Create Group" && <section className="settings-page card community-directory">
      <div className="page-heading"><div><span className="eyebrow">COMMUNITY</span><h1>Create a Group</h1><p>Build a space around an interest, activity or community.</p></div></div>
      {groupInvites.length > 0 && <div className="group-invites card"><b>Group invitations</b>{groupInvites.map(invite => <div key={invite.$id}><span><strong>{invite.group.name}</strong><small>Invitation to join this group</small></span><button className="primary small" onClick={() => answerGroupInvite(invite,true)}>Accept</button><button className="outline small" onClick={() => answerGroupInvite(invite,false)}>Decline</button></div>)}</div>}
      <form className="settings-form" onSubmit={submitGroup}>
        <label>Group name<input required maxLength="120" value={groupForm.name} onChange={e => setGroupForm(v => ({...v,name:e.target.value}))} placeholder="e.g. Football Fans"/></label>
        <label>Description<textarea value={groupForm.description} onChange={e => setGroupForm(v => ({...v,description:e.target.value}))} rows="3" placeholder="What is this group about?"/></label>
        <label>Privacy<select value={groupForm.privacy} onChange={e => setGroupForm(v => ({...v,privacy:e.target.value}))}><option value="public">Public — anyone can join</option><option value="private">Private — members only</option></select></label>
        <button className="primary" disabled={busy}>{busy ? "Creating…" : "Create group"}</button>
      </form>
      <div className="community-section-head"><div><b>Discover Groups</b><span>{groups.length} groups</span></div></div>
      <div className="community-grid">{groups.map(group => <article className="community-card card" key={group.$id}>
        <div className="community-cover" style={group.cover_url ? {backgroundImage:"url(" + group.cover_url + ")"} : {}}><span>{group.privacy === "private" ? "Private" : "Public"}</span></div>
        <div className="community-card-body"><b>{group.name}</b><p>{group.description || "A community on All In One."}</p><small>{myGroups.includes(group.$id) ? "Member" : "Join this community"}</small>
          <div className="community-card-actions"><button className="outline" onClick={() => openGroup(group)}>Open group</button>{!myGroups.includes(group.$id) && group.owner_id !== user.$id && group.privacy !== "private" && <button className="primary" onClick={() => joinGroupFromCard(group)}>Join</button>}</div>
        </div>
      </article>)}</div>
      {myGroups.length > 0 && <div className="created-list"><b>Your Groups</b><span>{myGroups.length} joined</span></div>}
    </section>}
    {!guestLock && page === "Create Page" && <section className="settings-page card community-directory">
      <div className="page-heading"><div><span className="eyebrow">PUBLIC PRESENCE</span><h1>Create a Page</h1><p>Build a public presence for your business, brand or community.</p></div></div>
      <form className="settings-form" onSubmit={submitPage}>
        <label>Page name<input required maxLength="120" value={pageForm.name} onChange={e => setPageForm(v => ({...v,name:e.target.value}))} placeholder="Enter a page name"/></label>
        <label>Category<input value={pageForm.category} onChange={e => setPageForm(v => ({...v,category:e.target.value}))} placeholder="Community, business, creator…"/></label>
        <label>Description<textarea value={pageForm.description} onChange={e => setPageForm(v => ({...v,description:e.target.value}))} rows="3" placeholder="Tell people about this page."/></label>
        <button className="primary" disabled={busy}>{busy ? "Creating…" : "Create page"}</button>
      </form>
      <div className="community-section-head"><div><b>Discover Pages</b><span>{pages.length} pages</span></div></div>
      <div className="community-grid">{pages.map(pageRow => <article className="community-card card" key={pageRow.$id}>
        <div className="community-cover page-cover" style={pageRow.cover_url ? {backgroundImage:"url(" + pageRow.cover_url + ")"} : {}}/>
        <div className="community-card-body"><b>{pageRow.name}</b><p>{pageRow.description || pageRow.category || "A page on All In One."}</p><small>{pageFollows.includes(pageRow.$id) ? "Following" : "Discover this page"}</small>
          <div className="community-card-actions"><button className="outline" onClick={() => openPage(pageRow)}>View page</button>{pageRow.owner_id !== user.$id && <button className={pageFollows.includes(pageRow.$id) ? "outline" : "primary"} onClick={async () => { try { const yes = await togglePageFollow(user, pageRow); setPageFollows(old => yes ? [...old,pageRow.$id] : old.filter(id => id !== pageRow.$id)); if (yes) createNotification(pageRow.owner_id,user.$id,"page_follow",(profile?.display_name || user.name || "Someone")+" followed your page "+pageRow.name+".",pageRow.$id).catch(()=>{}); } catch(err) { setNotice(err.message || "Could not follow page."); } }}>{pageFollows.includes(pageRow.$id) ? "Following" : "Follow"}</button>}</div>
        </div>
      </article>)}</div>
      {myPages.length > 0 && <div className="created-list"><b>Your Pages</b>{myPages.map(p => <button key={p.$id} className="text-button" onClick={() => openPage(p)}>{p.name}</button>)}</div>}
    </section>}
    {!guestLock && page === "Group" && selectedGroup && <section className="community-detail">
      <div className="community-detail-cover" style={selectedGroup.cover_url ? {backgroundImage:"url(" + selectedGroup.cover_url + ")"} : {}}>
        <button className="outline community-back" onClick={() => setPage("Create Group")}><ArrowLeft size={16}/> Groups</button>
        {selectedGroup.owner_id === user.$id && <label className="cover-upload">Change cover<input type="file" accept="image/*" hidden onChange={e => changeCommunityCover(e.target.files?.[0],"group")}/></label>}
      </div>
      <div className="community-detail-head card">
        <div className="community-title-row">{selectedGroup.avatar_url && <img className="community-avatar" src={selectedGroup.avatar_url} alt="Group profile"/>}<div><span className="eyebrow">{selectedGroup.privacy === "private" ? "PRIVATE GROUP" : "PUBLIC GROUP"}</span><h1>{selectedGroup.name}</h1></div></div>
        <div className="community-description"><p>{selectedGroup.description}</p><small>{groupMembers.length} members</small></div>
        <div className="community-detail-actions">{selectedGroup.owner_id === user.$id ? <><button className="outline" onClick={() => editCommunity(selectedGroup,"group")}>Edit group</button><button className="outline danger" onClick={() => removeCommunity(selectedGroup,"group")}>Delete</button></> : myGroups.includes(selectedGroup.$id) ? <button className="outline" onClick={leaveSelectedGroup}>Leave group</button> : selectedGroup.privacy !== "private" && <button className="primary" onClick={joinSelectedGroup}>Join group</button>}</div>
      </div>
      {selectedGroup.owner_id === user.$id && <label className="community-avatar-upload">Change group photo<input type="file" accept="image/*" hidden onChange={e => changeCommunityCover(e.target.files?.[0],"group-avatar")}/></label>}
      {selectedGroup.owner_id === user.$id && <div className="group-invite-tools card"><b>Invite people</b><select aria-label="Select a member to invite" value={inviteTargetId} onChange={e => setInviteTargetId(e.target.value)}><option value="">Choose a person…</option>{people.filter(person => person.user_id !== user.$id && !groupMembers.some(member => member.user_id === person.user_id)).map(person => <option key={person.user_id} value={person.user_id}>{person.display_name || "Member"}</option>)}</select><button className="primary" disabled={!inviteTargetId} onClick={sendGroupInvite}>Send invitation</button></div>}
      {myGroups.includes(selectedGroup.$id) && <form className="community-composer card" onSubmit={submitCommunityPost}><Avatar name={profile?.display_name || user.name} url={profile?.avatar_url}/><div><textarea placeholder="Share something with this group…" value={communityComposer} onChange={e => setCommunityComposer(e.target.value)}/>{communityMedia && <small>{communityMedia.name}</small>}<div className="community-compose-actions"><label><ImagePlus size={18}/> Photo / Video<input type="file" accept="image/*,video/*" hidden onChange={e => selectMediaFile(e.target.files?.[0] || null, setCommunityMedia)}/></label><button className="primary" disabled={!communityComposer.trim() && !communityMedia}>Post</button></div></div></form>}
      <div className="community-posts">{groupPosts.map(post => <PostCard key={post.$id} post={post} user={user} profile={profile} liked={liked} likeCount={likeCounts[post.$id] || 0} reactionCounts={reactionCounts[post.$id] || {like:0,love:0}} commentCount={commentCounts[post.$id] || 0} shareCount={shareCounts[post.$id] ?? Number(post.share_count || 0)} onReact={handleReaction} reaction={myReactions[post.$id] || (liked.includes(post.$id) ? "Like" : null)} onComment={toggleComments} onShare={sharePost} openComments={!!openComments[post.$id]} comments={commentsByPost[post.$id] || []} draft={commentDrafts[post.$id] || ""} setDraft={value => setCommentDrafts(old => ({...old,[post.$id]:value}))} submitComment={e => submitComment(e,post.$id)} onEditPost={editMyPost} onDeletePost={removeMyPost} onEditComment={editComment} onDeleteComment={comment => removeComment(comment,post.$id)} onOpenPhoto={setLightbox} onOpenProfile={openMemberProfile}/>)}</div>
      <div className="community-members card"><b>Members</b>{groupMembers.map(member => <div key={member.$id}><Avatar name={member.display_name || "Member"} url={member.avatar_url}/><span>{member.display_name || "Member"}</span><small>{member.role}</small></div>)}</div>
    </section>}
    {!guestLock && page === "Page" && selectedPage && <section className="community-detail">
      <div className="community-detail-cover page-cover" style={selectedPage.cover_url ? {backgroundImage:"url(" + selectedPage.cover_url + ")"} : {}}>
        <button className="outline community-back" onClick={() => setPage("Create Page")}><ArrowLeft size={16}/> Pages</button>
        {selectedPage.owner_id === user.$id && <label className="cover-upload">Change cover<input type="file" accept="image/*" hidden onChange={e => changeCommunityCover(e.target.files?.[0],"page")}/></label>}
      </div>
      <div className="community-detail-head card"><div className="community-title-row">{selectedPage.profile_image_url && <img className="community-avatar" src={selectedPage.profile_image_url} alt="Page profile"/>}<div><span className="eyebrow">{selectedPage.category || "COMMUNITY PAGE"}</span><h1>{selectedPage.name}</h1></div></div><div className="community-description"><p>{selectedPage.description}</p><small>{pageFollowers.length} followers</small></div>
        <div className="community-detail-actions">{selectedPage.owner_id === user.$id ? <><button className="outline" onClick={() => editCommunity(selectedPage,"page")}>Edit page</button><button className="outline danger" onClick={() => removeCommunity(selectedPage,"page")}>Delete</button></> : <button className={pageFollows.includes(selectedPage.$id) ? "outline" : "primary"} onClick={toggleSelectedPageFollow}>{pageFollows.includes(selectedPage.$id) ? "Following" : "Follow page"}</button>}</div>
      </div>
      {selectedPage.owner_id === user.$id && <label className="community-avatar-upload">Change page photo<input type="file" accept="image/*" hidden onChange={e => changeCommunityCover(e.target.files?.[0],"page-avatar")}/></label>}
      <div className="community-followers card"><b>Page followers</b>{pageFollowers.length ? pageFollowers.map(person => <div key={person.$id}><Avatar name={person.display_name || "Member"} url={person.avatar_url}/><span>{person.display_name || "Member"}</span></div>) : <small>No followers yet.</small>}</div>
      {selectedPage.owner_id === user.$id && <form className="community-composer card" onSubmit={submitCommunityPost}><Avatar name={profile?.display_name || user.name} url={profile?.avatar_url}/><div><textarea placeholder="Write an update for your page…" value={communityComposer} onChange={e => setCommunityComposer(e.target.value)}/>{communityMedia && <small>{communityMedia.name}</small>}<div className="community-compose-actions"><label><ImagePlus size={18}/> Photo / Video<input type="file" accept="image/*,video/*" hidden onChange={e => setCommunityMedia(e.target.files?.[0] || null)}/></label><button className="primary" disabled={!communityComposer.trim() && !communityMedia}>Publish</button></div></div></form>}
      <div className="community-posts">{pagePosts.map(post => <PostCard key={post.$id} post={post} user={user} profile={profile} liked={liked} likeCount={likeCounts[post.$id] || 0} onReact={handleReaction} reaction={myReactions[post.$id] || (liked.includes(post.$id) ? "Like" : null)} onComment={toggleComments} onShare={sharePost} openComments={!!openComments[post.$id]} comments={commentsByPost[post.$id] || []} draft={commentDrafts[post.$id] || ""} setDraft={value => setCommentDrafts(old => ({...old,[post.$id]:value}))} submitComment={e => submitComment(e,post.$id)} onEditPost={editMyPost} onDeletePost={removeMyPost} onEditComment={editComment} onDeleteComment={comment => removeComment(comment,post.$id)} onOpenPhoto={setLightbox} onOpenProfile={openMemberProfile}/>)}</div>
    </section>}
    {lightbox && <div className="photo-lightbox" role="dialog" aria-modal="true" aria-label="Photo viewer" onClick={() => setLightbox(null)}><button className="lightbox-close" aria-label="Close photo" onClick={() => setLightbox(null)}><X size={27}/></button><img src={lightbox} alt="Full-size post" onClick={e => e.stopPropagation()}/></div>}
    {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss"><X size={16}/></button></div>}
    {confirmAction && <div className="confirm-backdrop"><section className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title"><h3 id="confirm-title">{confirmAction.title}</h3><p>This action cannot be undone.</p><div><button className="outline" onClick={() => setConfirmAction(null)}>{t.cancel}</button><button className="danger-confirm" onClick={async () => { const action = confirmAction.run; setConfirmAction(null); await action(); }}>{t.delete}</button></div></section></div>}
    {confirmAction && <div className="confirm-backdrop" role="presentation"><section className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title"><h3 id="confirm-title">{confirmAction.title}</h3><p>This action cannot be undone.</p><div><button className="outline" onClick={() => setConfirmAction(null)}>{t.cancel}</button><button className="danger-confirm" onClick={async () => { const action = confirmAction.run; setConfirmAction(null); await action(); }}>{t.delete}</button></div></section></div>}
    {authOpen && <div className="modal-backdrop" onClick={() => setAuthOpen(false)}><section className="auth-modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setAuthOpen(false)} aria-label="Close"><X/></button><div className="auth-brand"><span className="brand-mark">A</span><b>All In One</b></div><h2>{authMode === "login" ? "Welcome back" : "Join All In One"}</h2><p>{authMode === "login" ? "Log in to see posts and interact." : "Create an account to join the community."}</p><form onSubmit={submitAuth}>{authMode === "signup" && <label>Your name<input required value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Full name"/></label>}<label>Email address<input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input type="password" minLength="8" required value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters"/></label>{authError && <div className="error-text">{authError}</div>}<button className="primary full" disabled={busy}>{busy ? "Please wait…" : authMode === "login" ? "Log in" : "Create account"}</button></form><div className="auth-switch">{authMode === "login" ? "Don't have an account?" : "Already have an account?"} <button onClick={() => { setAuthMode(authMode === "login" ? "signup" : "login"); setAuthError(""); }}>{authMode === "login" ? "Sign up" : "Log in"}</button></div><small className="secure-note">Secure sign-in powered by Appwrite</small></section></div>}
  </div>;
}

function PersonCard({ person, following, mutual = false, onFollow, onChat }) {
  const label = mutual ? "Friends" : following ? "Request sent" : "Add Friend";
  return <article className="person-card card"><Avatar name={person.display_name || "Member"} url={person.avatar_url}/><div className="person-info"><b>{person.display_name || "Member"}</b><span>{mutual ? "Friends · Private chat available" : following ? "Waiting for response" : "People you may know"}</span></div><button className={following || mutual ? "outline follow-btn following" : "primary small follow-btn"} onClick={onFollow} disabled={following || mutual}>{label}</button><button className="icon-button chat-icon" onClick={onChat} aria-label={mutual ? "Chat" : "Chat available after acceptance"} disabled={!mutual} title={mutual ? "Start chat" : "Accept friend request first"}><MessageCircle size={18}/></button></article>;
}

function PostCard({ post, user, profile, liked, reaction, likeCount, reactionCounts, commentCount, shareCount, onReact, onComment, onShare, openComments, comments, draft, setDraft, submitComment, onEditPost, onDeletePost, onEditComment, onDeleteComment, onOpenPhoto, onOpenProfile }) {
  const mine = post.user_id === user?.$id;
  const videoRef = useRef(null);
  const [showReactions, setShowReactions] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const pauseVideo = () => { if (document.visibilityState !== "visible" && !video.paused) video.pause(); };
    const observer = "IntersectionObserver" in window ? new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || entry.intersectionRatio < 0.35) video.pause();
    }, { threshold: [0, 0.35] }) : null;
    observer?.observe(video);
    document.addEventListener("visibilitychange", pauseVideo);
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", pauseVideo);
      video.pause();
    };
  }, [post.media_url]);
  const currentReaction = reaction || (liked.includes(post.$id) ? "Like" : null);
  return <article className="post card">
    <div className="post-head"><button type="button" className="post-author-link" onClick={() => onOpenProfile?.({ user_id: post.user_id, display_name: post.author || (mine ? profile?.display_name : "Member"), avatar_url: post.author_avatar || (mine ? profile?.avatar_url : ""), ...(mine ? profile : {}) })} aria-label={`Open ${post.author || "member"} profile`}><Avatar name={post.author || (mine ? profile?.display_name : "Member")} url={post.author_avatar || (mine ? profile?.avatar_url : "")}/><span className="post-author"><b>{post.author || (mine ? profile?.display_name : "All In One Member")}</b><small>{ago(post.created_at || post.$createdAt)} · <span className="public-dot">●</span> Members</small></span></button>
      {mine && <div className="post-menu"><button className="icon-button muted" aria-label="Post options" onClick={e => e.currentTarget.nextSibling.classList.toggle("show")}><MoreHorizontal size={20}/></button><div className="post-menu-pop"><button onClick={() => onEditPost(post)}><Edit3 size={15}/> Edit post</button><button onClick={() => onDeletePost(post)}><Trash2 size={15}/> Delete post</button></div></div>}
    </div>
    {post.content && <p className="post-copy">{post.content}</p>}
    {post.media_url && (post.media_type === "video" ? <video ref={videoRef} className="post-media post-video" src={post.media_url} controls playsInline preload="none" controlsList="nodownload" aria-label="Post video"/> : <img className="post-media" loading="lazy" decoding="async" src={post.media_url} alt="Post attachment" role="button" tabIndex={0} onClick={() => onOpenPhoto(post.media_url)} onDoubleClick={() => onReact(post.$id, "Like")} onKeyDown={e => { if(e.key === "Enter" || e.key === " ") onOpenPhoto(post.media_url); }}/>)}
    <div className="post-stats post-counts" aria-label="Post activity counts">
      <span className="post-count"><ThumbsUp size={15} aria-hidden="true"/><b>Like</b><strong>{Number(likeCount) || 0}</strong></span>
      <button type="button" className="post-count post-count-comments" onClick={() => onComment(post.$id)}><MessageCircle size={15} aria-hidden="true"/><b>Comment</b><strong>{Number(commentCount) || 0}</strong></button>
      <span className="post-count"><Share2 size={15} aria-hidden="true"/><b>Share</b><strong>{Number(shareCount) || 0}</strong></span>
    </div>
    <div className="post-actions">
      <div className="reaction-control" onMouseEnter={() => setShowReactions(true)} onMouseLeave={() => setShowReactions(false)}>
        {showReactions && <div className="reaction-picker" role="group" aria-label="Choose a reaction">
          <button type="button" className="reaction-choice" aria-label="Like" onClick={() => { onReact(post.$id, "Like"); setShowReactions(false); }}><ThumbsUp size={24} fill="currentColor"/></button>
          <button type="button" className="reaction-choice" aria-label="Love" onClick={() => { onReact(post.$id, "Love"); setShowReactions(false); }}>❤️</button>
        </div>}
        <button className={currentReaction ? "post-action liked" : "post-action"} onClick={() => currentReaction ? onReact(post.$id, currentReaction) : onReact(post.$id, "Like")} onContextMenu={e => { e.preventDefault(); setShowReactions(v => !v); }}>
          {currentReaction === "Love" ? <Heart size={20} fill="currentColor"/> : <ThumbsUp size={20} fill="currentColor"/>}
          <span>{currentReaction || "Like"}</span>
        </button>
        <button type="button" className="reaction-more" aria-label="More reactions" onClick={() => setShowReactions(v => !v)}>⌄</button>
      </div>
      <button className="post-action" onClick={() => onComment(post.$id)}><MessageCircle size={20}/><span>Comment</span></button>
      <button className="post-action" onClick={() => onShare(post)}><Share2 size={20}/><span>Share</span></button>
    </div>
    {openComments && <div className="comments-area">
      {comments.map(comment => <div className="comment-item" key={comment.$id}><Avatar name={comment.author || "Member"} url={comment.author_avatar} size="sm"/><div className="comment-content"><div><b>{comment.author || "Member"}</b><p>{comment.content}</p></div>{comment.user_id === user.$id && <div className="comment-tools"><button onClick={() => onEditComment(comment)} aria-label="Edit comment"><Edit3 size={14}/></button><button onClick={() => onDeleteComment(comment)} aria-label="Delete comment"><Trash2 size={14}/></button></div>}</div></div>)}
      <form className="comment-form" onSubmit={submitComment}><input aria-label="Write a comment" placeholder="Write a comment…" value={draft} onChange={e => setDraft(e.target.value)}/><button className="primary small" disabled={!draft.trim()}><Send size={15}/></button></form>
    </div>}
  </article>;
}
