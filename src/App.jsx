import { useEffect, useMemo, useState } from "react";
import { Home, Search, Bell, UserRound, ImagePlus, Heart, MessageCircle, Share2, MoreHorizontal, MoreVertical, X, Send, Users, MessageSquare, Plus, Edit3, Trash2, ArrowLeft, Check } from "lucide-react";
import { ID } from "appwrite";
import { account, getCurrentUser, isConfigured, loadFeed, publishPost, ensureProfile, toggleLike, countLikes, listMyLikes, listComments, addComment, listPeople, listMyFollows, toggleFollow, updatePost, deletePost, updateComment, deleteComment, updateProfile, listConversations, getOrCreateConversation, listMessages, sendMessage, markMessageRead, listFollowers, createNotification, listNotifications, markNotificationRead, uploadProfileImage, createGroup, createPage, listMyGroups, listMyPages } from "./lib/appwrite";

function Avatar({ name = "Member", url, size = "" }) {
  const initial = (name || "M").trim().slice(0, 1).toUpperCase();
  return <div className={"avatar " + size}>{url ? <img src={url} alt="" /> : initial}</div>;
}
function ago(value) {
  const seconds = Math.max(1, Math.floor((Date.now() - new Date(value || Date.now()).getTime()) / 1000));
  if (seconds < 60) return "Yanzu";
  if (seconds < 3600) return Math.floor(seconds / 60) + "m";
  if (seconds < 86400) return Math.floor(seconds / 3600) + "h";
  return Math.floor(seconds / 86400) + "d";
}
const nav = [
  { name: "Home", icon: Home },
  { name: "Friends", icon: Users },
  { name: "Create", icon: Plus },
  { name: "Chat", icon: MessageSquare },
  { name: "Profile", icon: UserRound }
];

export default function App() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [feed, setFeed] = useState([]);
  const [feedLoading, setFeedLoading] = useState(false);
  const [page, setPage] = useState("Home");
  const [peopleMode, setPeopleMode] = useState("My Friends");
  const [lightbox, setLightbox] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [chatMobileOpen, setChatMobileOpen] = useState(false);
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
  const [likeCounts, setLikeCounts] = useState({});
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
  const [editingProfile, setEditingProfile] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [chatTarget, setChatTarget] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageDraft, setMessageDraft] = useState("");

  useEffect(() => { getCurrentUser().then(setUser); }, []);

  useEffect(() => {
    let alive = true;
    if (!user) {
      setFeed([]); setProfile(null); setLiked([]); setFollowing([]); setFollowers([]); setNotifications([]); setPeople([]);
      setConversations([]); setActiveConversation(null); setMessages([]);
      setFeedLoading(false);
      return () => { alive = false; };
    }
    setFeedLoading(true);
    Promise.all([
      ensureProfile(user),
      loadFeed(),
      listMyLikes(user.$id),
      listMyFollows(user.$id),
      listPeople(user.$id),
      listConversations(user.$id),
      listFollowers(user.$id),
      listNotifications(user.$id),
      listMyGroups(user.$id),
      listMyPages(user.$id)
    ]).then(([p, posts, likes, follows, members, chats, followerRows, noticeRows, groups, pages]) => {
      if (!alive) return;
      setProfile(p);
      setProfileName(p.display_name || user.name || "");
      setProfileBio(p.bio || "");
      setProfileDetails({ location: p.location || "", website: p.website || "", work: p.work || "", education: p.education || "" });
      setMyGroups(groups.map(m => m.group_id));
      setMyPages(pages);
      setFeed(posts);
      setLiked(likes.map(x => x.post_id));
      setFollowing(follows.map(x => x.following_id));
      setFollowers(followerRows.map(x => x.follower_id));
      setNotifications(noticeRows);
      setPeople(members);
      setConversations(chats);
      Promise.all(posts.map(async post => [post.$id, await countLikes(post.$id).catch(() => 0)])).then(counts => {
        if (alive) setLikeCounts(Object.fromEntries(counts));
      });
    }).catch(err => { if (alive) setNotice(err.message || "Ba a iya loda bayanai ba."); })
      .finally(() => { if (alive) setFeedLoading(false); });
    return () => { alive = false; };
  }, [user]);

  useEffect(() => {
    if (!activeConversation || !user) return;
    let alive = true;
    const refresh = async () => {
      try {
        const rows = await listMessages(activeConversation.$id);
        if (alive) {
          setMessages(rows);
          rows.filter(m => m.recipient_id === user.$id && !m.is_read).forEach(m => markMessageRead(m.$id).catch(() => {}));
        }
      } catch (err) { if (alive) setNotice("Chat bai samu damar loda sakonni ba."); }
    };
    refresh();
    const poll = setInterval(refresh, 5000);
    return () => { alive = false; clearInterval(poll); };
  }, [activeConversation, user]);

  const searchedPeople = useMemo(() => people.filter(p => (p.display_name || "").toLowerCase().includes(search.toLowerCase())), [people, search]);
  const myPosts = useMemo(() => feed.filter(p => p.user_id === user?.$id), [feed, user]);
  const followedPeople = useMemo(() => people.filter(p => following.includes(p.user_id)), [people, following]);
  const friendPeople = useMemo(() => people.filter(p => following.includes(p.user_id) && followers.includes(p.user_id)), [people, following, followers]);
  const chatEligiblePeople = useMemo(() => people.filter(p => followers.includes(p.user_id)), [people, followers]);

  function openAuth(mode = "login") {
    setAuthMode(mode); setAuthError(""); setAuthOpen(true);
  }
  async function submitAuth(e) {
    e.preventDefault(); setAuthError(""); setBusy(true);
    try {
      if (!isConfigured) throw new Error("Appwrite settings ba su kammala ba.");
      if (authMode === "signup") {
        if (!displayName.trim()) throw new Error("Shigar da sunanka.");
        await account.create({ userId: ID.unique(), email, password, name: displayName.trim() });
      }
      await account.createEmailPasswordSession({ email, password });
      const signedIn = await account.get();
      setUser(signedIn); setAuthOpen(false); setPassword(""); setPage("Home");
    } catch (err) { setAuthError(err.message || "Ba a iya shiga ba. Ka sake gwadawa."); }
    finally { setBusy(false); }
  }
  async function changePassword(e) {
    e.preventDefault();
    if (passwordForm.newPassword.length < 8) return setNotice("Sabon password ya zama aƙalla haruffa 8.");
    if (passwordForm.newPassword !== passwordForm.confirmPassword) return setNotice("Sabbin passwords ba su yi daidai ba.");
    setBusy(true);
    try {
      await account.updatePassword({ password: passwordForm.newPassword, oldPassword: passwordForm.oldPassword });
      setPasswordForm({ oldPassword: "", newPassword: "", confirmPassword: "" });
      setNotice("An canza password cikin nasara.");
      setPage("Home");
    } catch (err) { setNotice(err.message || "Ba a iya canza password ba."); }
    finally { setBusy(false); }
  }
  async function logout() {
    try { await account.deleteSession({ sessionId: "current" }); } catch {}
    setUser(null); setPage("Home"); setAuthOpen(false);
  }
  async function handleLike(postId) {
    if (!user) return openAuth();
    try {
      const yes = await toggleLike(user, postId);
      setLiked(old => yes ? [...old, postId] : old.filter(id => id !== postId));
      setLikeCounts(old => ({ ...old, [postId]: Math.max(0, (old[postId] || 0) + (yes ? 1 : -1)) }));
      if (yes) { const target = feed.find(x => x.$id === postId); if (target) createNotification(target.user_id, user.$id, "like", (profile?.display_name || user.name || "Someone") + " ya yi like a post dinka.", postId).catch(() => {}); }
    } catch (err) { setNotice(err.message || "Like bai yi aiki ba."); }
  }
  async function toggleComments(postId) {
    const opening = !openComments[postId];
    setOpenComments(old => ({ ...old, [postId]: opening }));
    if (opening && !commentsByPost[postId]) {
      try { const rows = await listComments(postId); setCommentsByPost(old => ({ ...old, [postId]: rows })); }
      catch (err) { setNotice("Ba a iya loda comments ba."); }
    }
  }
  async function submitComment(e, postId) {
    e.preventDefault();
    const content = (commentDrafts[postId] || "").trim();
    if (!content) return;
    try {
      const row = await addComment(user, postId, content);
      setCommentsByPost(old => ({ ...old, [postId]: [...(old[postId] || []), { ...row, author: profile?.display_name || user.name }] }));
      const target = feed.find(x => x.$id === postId); if (target) createNotification(target.user_id, user.$id, "comment", (profile?.display_name || user.name || "Someone") + " yayi comment a post dinka.", postId).catch(() => {});
      setCommentDrafts(old => ({ ...old, [postId]: "" }));
    } catch (err) { setNotice(err.message || "Ba a aika comment ba."); }
  }
  async function editComment(comment) {
    const value = window.prompt("Gyara comment dinka:", comment.content);
    if (value === null || !value.trim() || value.trim() === comment.content) return;
    try {
      await updateComment(comment.$id, value);
      setCommentsByPost(old => Object.fromEntries(Object.entries(old).map(([id, rows]) => [id, rows.map(row => row.$id === comment.$id ? { ...row, content: value.trim() } : row)])));
    } catch (err) { setNotice("Ba a iya gyara comment ba."); }
  }
  async function removeComment(comment, postId) {
    if (!window.confirm("Kana son goge wannan comment?")) return;
    try {
      await deleteComment(comment.$id);
      setCommentsByPost(old => ({ ...old, [postId]: (old[postId] || []).filter(x => x.$id !== comment.$id) }));
    } catch (err) { setNotice("Ba a iya goge comment ba."); }
  }
  async function editMyPost(post) {
    const value = window.prompt("Gyara rubutun post:", post.content || "");
    if (value === null || value.trim() === (post.content || "").trim()) return;
    try {
      await updatePost(post.$id, value);
      setFeed(old => old.map(x => x.$id === post.$id ? { ...x, content: value.trim() } : x));
      setNotice("An gyara post dinka.");
    } catch (err) { setNotice("Ba a iya gyara post ba."); }
  }
  async function removeMyPost(post) {
    if (!window.confirm("Kana son goge wannan post gaba daya?")) return;
    try {
      await deletePost(post.$id);
      setFeed(old => old.filter(x => x.$id !== post.$id));
      setNotice("An goge post.");
    } catch (err) { setNotice("Ba a iya goge post ba."); }
  }
  async function submitPost(e) {
    e.preventDefault();
    if (!composer.trim() && !media) return;
    setBusy(true);
    try {
      const row = await publishPost(user, composer, media);
      setFeed(old => [{ ...row, author: profile?.display_name || user.name || user.email }, ...old]);
      setComposer(""); setMedia(null); setPage("Home"); setNotice("An wallafa post dinka.");
    } catch (err) { setNotice(err.message || "Ba a iya wallafa post ba. Duba Appwrite Storage permissions."); }
    finally { setBusy(false); }
  }
  async function sharePost(post) {
    try {
      if (navigator.share) await navigator.share({ title: "All In One", text: post.content || "Duba wannan post a All In One", url: location.href });
      else { await navigator.clipboard.writeText((post.content || "") + " " + location.href); setNotice("An kwafi hanyar post."); }
    } catch {}
  }
  async function followPerson(targetId) {
    try {
      const yes = await toggleFollow(user, targetId);
      setFollowing(old => yes ? [...old, targetId] : old.filter(id => id !== targetId));
      if (yes) createNotification(targetId, user.$id, "follow", (profile?.display_name || user.name || "Someone") + " ya fara following dinka.", "").catch(() => {});
    } catch (err) { setNotice("Ba a iya sabunta follow ba."); }
  }
  async function saveProfile(e) {
    e.preventDefault();
    try {
      const updated = await updateProfile(user, { display_name: profileName, bio: profileBio, ...profileDetails });
      setProfile(updated); setEditingProfile(false); setNotice("An sabunta profile.");
    } catch (err) { setNotice("Ba a iya sabunta profile ba."); }
  }
  async function handleProfileImage(file, kind) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setNotice("Please choose an image file.");
    try { const updated = await uploadProfileImage(user, file, kind); setProfile(updated); setNotice(kind === "cover" ? "Cover photo updated." : "Profile photo updated."); }
    catch (err) { setNotice(err.message || "Could not upload image."); }
  }
  async function submitGroup(e) { e.preventDefault(); try { const row = await createGroup(user, groupForm.name, groupForm.description, groupForm.privacy); setMyGroups(old => [...old, row.$id]); setGroupForm({ name: "", description: "", privacy: "public" }); setNotice("Group created successfully."); } catch (err) { setNotice(err.message || "Could not create group."); } }
  async function submitPage(e) { e.preventDefault(); try { const row = await createPage(user, pageForm.name, pageForm.category, pageForm.description); setMyPages(old => [row, ...old]); setPageForm({ name: "", category: "", description: "" }); setNotice("Page created successfully."); } catch (err) { setNotice(err.message || "Could not create page."); } }
  async function startChat(person) {
    if (!followers.includes(person.user_id)) { setNotice("Only people who follow you can chat with you."); return; }
    try {
      const conv = await getOrCreateConversation(user, person.user_id);
      setActiveConversation(conv); setChatTarget(person); setChatMobileOpen(true); setPage("Chat");
      setConversations(await listConversations(user.$id));
    } catch (err) { setNotice(err.message || "Ba a iya bude chat ba. Duba chat permissions."); }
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
  function personForConversation(conv) {
    const id = conv.user_one === user?.$id ? conv.user_two : conv.user_one;
    return people.find(p => p.user_id === id) || { user_id: id, display_name: "Member" };
  }

  if (!user) return <div className="auth-gate"><div className="auth-gate-card"><div className="auth-brand"><span className="brand-mark">A</span><b>All In One</b></div><h1>Connect with friends and the world around you.</h1><p>Join the community to share posts, photos and messages.</p><div className="guest-wall-actions"><button className="primary" onClick={() => openAuth("signup")}>Create new account</button><button className="outline" onClick={() => openAuth("login")}>Log in</button></div></div>{authOpen && <div className="modal-backdrop" onClick={() => setAuthOpen(false)}><section className="auth-modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setAuthOpen(false)} aria-label="Close"><X/></button><div className="auth-brand"><span className="brand-mark">A</span><b>All In One</b></div><h2>{authMode === "login" ? "Welcome back" : "Create an account"}</h2><p>{authMode === "login" ? "Log in to see what is happening." : "Join the community and connect with people."}</p><form onSubmit={submitAuth}>{authMode === "signup" && <label>Your name<input required value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Full name"/></label>}<label>Email address<input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input type="password" minLength="8" required value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters"/></label>{authError && <div className="error-text">{authError}</div>}<button className="primary full" disabled={busy}>{busy ? "Please wait…" : authMode === "login" ? "Log in" : "Create account"}</button></form><div className="auth-switch">{authMode === "login" ? "Don't have an account?" : "Already have an account?"} <button onClick={() => { setAuthMode(authMode === "login" ? "signup" : "login"); setAuthError(""); }}>{authMode === "login" ? "Sign up" : "Log in"}</button></div><small className="secure-note">Secure sign-in powered by Appwrite</small></section></div>}</div>;
  const guestLock = false;
  return <div className="app-shell">
    <header className="topbar">
      <button className="brand" onClick={() => setPage("Home")}><span className="brand-mark">A</span><span>All In One</span></button>
      <div className="top-actions">
        <><button className="icon-button" aria-label="Notifications" onClick={() => user ? setPage("Notifications") : openAuth("login")}><Bell size={20}/></button><button className="icon-button" aria-label="More options" onClick={() => setMenuOpen(true)}><MoreVertical size={21}/></button></>
      </div>
    </header>

    <div className="layout">
      <aside className="sidebar">
        <nav className="side-links">{nav.map(({name,icon:Icon}) => <button key={name} className={page === name ? "side-link active" : "side-link"} onClick={() => setPage(name)}><Icon size={20}/>{name}</button>)}</nav>
        {user && <div className="side-card"><div className="side-card-icon"><Users size={20}/></div><b>Community</b><p>Ka haɗu da mutane, ka raba ra'ayoyi, ka tattauna.</p><button className="text-button" onClick={() => setPage("Friends")}>Duba abokai →</button></div>}
        <div className="side-footer">All In One · Connect better</div>
      </aside>

      <main className="main-content">
        {guestLock ? <section className="guest-wall card"><div className="guest-wall-icon"><UserRound size={30}/></div><span className="eyebrow">ALL IN ONE COMMUNITY</span><h1>Ka shiga domin ka ci gaba</h1><p>Yi register ko login domin ganin posts, yin comment, like, abota da chat da sauran mutane.</p><div className="guest-wall-actions"><button className="primary" onClick={() => openAuth("signup")}>Create account</button><button className="outline" onClick={() => openAuth("login")}>Log in</button></div></section> : null}

        {!guestLock && page === "Home" && <section className="page-feed">
          <div className="page-heading"><div><span className="eyebrow">YOUR COMMUNITY</span><h1>Home</h1><p>Sabbin abubuwan da al'umma ta wallafa.</p></div><button className="primary small" onClick={() => setPage("Create")}><Plus size={17}/> Create post</button></div>
          {feedLoading ? <div className="loading-feed card">Ana loda posts…</div> : feed.length ? <div className="feed-list">{feed.map(post => <PostCard key={post.$id} post={post} user={user} profile={profile} liked={liked} likeCount={likeCounts[post.$id] || 0} onLike={handleLike} onComment={toggleComments} onShare={sharePost} openComments={!!openComments[post.$id]} comments={commentsByPost[post.$id] || []} draft={commentDrafts[post.$id] || ""} setDraft={value => setCommentDrafts(old => ({ ...old, [post.$id]: value }))} submitComment={e => submitComment(e, post.$id)} onEditPost={editMyPost} onDeletePost={removeMyPost} onEditComment={editComment} onDeleteComment={comment => removeComment(comment, post.$id)} onOpenPhoto={setLightbox}/>)}</div> : <div className="empty card"><MessageCircle size={30}/><b>Babu post tukuna</b><p>Ka fara da wallafa abu na farko.</p><button className="primary" onClick={() => setPage("Create")}>Wallafa post</button></div>}
        </section>}

        {!guestLock && page === "Friends" && <section className="friends-page">
          <div className="page-heading"><div><span className="eyebrow">YOUR COMMUNITY</span><h1>Friends</h1><p>Abokanka da mutanen da za ka iya haɗuwa da su.</p></div></div>
          <div className="people-switch" role="tablist" aria-label="Friends and discover"><button className={peopleMode === "My Friends" ? "active" : ""} onClick={() => setPeopleMode("My Friends")}>My Friends</button><button className={peopleMode === "Discover People" ? "active" : ""} onClick={() => setPeopleMode("Discover People")}>Discover People</button></div>
          {peopleMode === "Discover People" ? <><div className="explore-search"><Search size={19}/><input aria-label="Search people" placeholder="Search people…" value={search} onChange={e => setSearch(e.target.value)}/></div>{searchedPeople.length ? <div className="people-grid">{searchedPeople.map(person => <PersonCard key={person.$id} person={person} following={following.includes(person.user_id)} onFollow={() => followPerson(person.user_id)} onChat={() => startChat(person)}/>)}</div> : <div className="empty card"><Users size={28}/><b>Ba a samu mutum ba</b><p>Ka gwada wani suna.</p></div>}</> : friendPeople.length ? <div className="people-grid">{friendPeople.map(person => <PersonCard key={person.$id} person={person} following={true} onFollow={() => followPerson(person.user_id)} onChat={() => startChat(person)}/>)}</div> : <div className="empty card"><Users size={30}/><b>Ba ka da abokai tukuna</b><p>Ka bi mutane, su ma su bi ka domin ku zama abokai.</p><button className="primary" onClick={() => setPeopleMode("Discover People")}>Discover People</button></div>}
        </section>}

        {!guestLock && page === "Create" && <section className="create-page">
          <div className="page-heading"><div><span className="eyebrow">SHARE A MOMENT</span><h1>Create post</h1><p>Ka raba tunaninka da al'umma.</p></div></div>
          <form className="create-composer card" onSubmit={submitPost}>
            <div className="composer-top"><Avatar name={profile?.display_name || user.name}/><div className="composer-field"><b>{profile?.display_name || user.name}</b><textarea aria-label="Write a post" placeholder="Me ke ranka? Raba shi da al'umma…" value={composer} onChange={e => setComposer(e.target.value)} rows="6"/></div></div>
            {media && <div className="selected-file">{media.name}<button type="button" onClick={() => setMedia(null)} aria-label="Remove file"><X size={16}/></button></div>}
            <div className="create-tools"><label aria-label="Add photo or video"><ImagePlus size={23}/><span>Photo / Video</span><input type="file" accept="image/*,video/*" hidden onChange={e => setMedia(e.target.files?.[0] || null)}/></label></div>
            <button type="submit" className="primary create-submit" disabled={busy || (!composer.trim() && !media)}>{busy ? "Ana wallafawa…" : "Post"}</button>
          </form>
        </section>}

        {!guestLock && page === "Profile" && <section className="profile-page">
          <div className="profile-cover"><span>All In One</span></div>
          <div className="profile-summary card">
            <Avatar name={profile?.display_name || user.name} size="xl"/>
            <div className="profile-actions"><button className="outline" onClick={() => setEditingProfile(!editingProfile)}><Edit3 size={15}/> {editingProfile ? "Cancel" : "Edit profile"}</button></div>
            <h1>{profile?.display_name || user.name || "Member"}</h1><p className="profile-bio">{profile?.bio || "Barka da zuwa profile dina na All In One."}</p>
            <div className="profile-counts"><span><b>{myPosts.length}</b> posts</span><span><b>{friendPeople.length}</b> friends</span></div>
            {editingProfile && <form className="profile-edit-form" onSubmit={saveProfile}><label>Display name<input value={profileName} onChange={e => setProfileName(e.target.value)} required/></label><label>Bio<textarea value={profileBio} onChange={e => setProfileBio(e.target.value)} rows="3" maxLength="160"/></label><button className="primary">Save profile</button></form>}
          </div>
          <div className="profile-tabs"><button className={profileTab === "Posts" ? "active" : ""} onClick={() => setProfileTab("Posts")}>Posts</button><button className={profileTab === "Replies" ? "active" : ""} onClick={() => setProfileTab("Replies")}>Replies</button></div>
          {profileTab === "Posts" ? <div className="feed-list">{myPosts.length ? myPosts.map(post => <PostCard key={post.$id} post={post} user={user} profile={profile} liked={liked} likeCount={likeCounts[post.$id] || 0} onLike={handleLike} onComment={toggleComments} onShare={sharePost} openComments={!!openComments[post.$id]} comments={commentsByPost[post.$id] || []} draft={commentDrafts[post.$id] || ""} setDraft={value => setCommentDrafts(old => ({ ...old, [post.$id]: value }))} submitComment={e => submitComment(e, post.$id)} onEditPost={editMyPost} onDeletePost={removeMyPost} onEditComment={editComment} onDeleteComment={comment => removeComment(comment, post.$id)} onOpenPhoto={setLightbox}/>) : <div className="empty card"><b>Babu post a profile dinka</b><p>Posts da ka wallafa za su bayyana a nan.</p></div>}</div> : <div className="empty card"><b>Babu replies tukuna</b><p>Comments da ka yi za su bayyana nan gaba.</p></div>}
        </section>}

        {!guestLock && page === "Chat" && <section className="chat-page">
          <div className="page-heading"><div><span className="eyebrow">PRIVATE MESSAGES</span><h1>Chat</h1><p>Saƙonni kai tsaye tsakanin mambobi.</p></div></div>
          <div className={chatMobileOpen && activeConversation ? "chat-layout card mobile-chat-open" : "chat-layout card"}>
            <div className="chat-list">
              <div className="chat-list-title">Conversations</div>
              {conversations.map(conv => { const person = personForConversation(conv); return <button key={conv.$id} className={activeConversation?.$id === conv.$id ? "chat-person active" : "chat-person"} onClick={() => { setActiveConversation(conv); setChatTarget(person); setChatMobileOpen(true); }}><Avatar name={person.display_name}/><span><b>{person.display_name || "Member"}</b><small>{conv.last_message || "Start chatting"}</small></span></button>; })}
              <div className="chat-list-title">Start a new chat</div>
              {chatEligiblePeople.slice(0, 100).map(person => <button key={person.$id} className="chat-person" onClick={() => startChat(person)}><Avatar name={person.display_name}/><span><b>{person.display_name || "Member"}</b><small>Send a message</small></span><MessageCircle size={16}/></button>)}
            </div>
            <div className="chat-window">
              {activeConversation && chatTarget ? <><div className="chat-window-head"><button className="chat-back" onClick={() => setChatMobileOpen(false)}><ArrowLeft size={19}/></button><Avatar name={chatTarget.display_name}/><b>{chatTarget.display_name || "Member"}</b></div><div className="message-list">{messages.map(m => <div key={m.$id} className={m.sender_id === user.$id ? "message-bubble mine" : "message-bubble"}><p>{m.content}</p><small>{ago(m.created_at || m.$createdAt)} {m.sender_id === user.$id && m.is_read ? "· Seen" : ""}</small></div>)}</div><form className="message-form" onSubmit={sendChat}><input aria-label="Write message" placeholder="Write a message…" value={messageDraft} onChange={e => setMessageDraft(e.target.value)}/><button className="primary" disabled={!messageDraft.trim()} aria-label="Send message"><Send size={18}/></button></form></> : <div className="chat-empty"><MessageSquare size={38}/><b>Zaɓi mutum domin fara chat</b><span>Saƙonninka na sirri za su bayyana a nan.</span></div>}
            </div>
          </div>
        </section>}

        {!guestLock && page === "Notifications" && <section className="notifications-page"><div className="page-heading"><div><span className="eyebrow">YOUR ACTIVITY</span><h1>Notifications</h1><p>Sabbin abubuwan da suka shafe ka.</p></div></div>{notifications.length ? <div className="notification-list card">{notifications.map(item => <button key={item.$id} className={item.is_read ? "notification-item" : "notification-item unread"} onClick={() => { markNotificationRead(item.$id).catch(() => {}); setNotifications(old => old.map(n => n.$id === item.$id ? { ...n, is_read: true } : n)); if (item.target_id) setPage("Home"); }}><span className="notification-icon">{item.kind === "like" ? <Heart size={18}/> : item.kind === "comment" ? <MessageCircle size={18}/> : <Users size={18}/>}</span><span><b>{item.message}</b><small>{ago(item.created_at || item.$createdAt)}</small></span></button>)}</div> : <div className="empty card"><Bell size={32}/><b>Babu sabon sanarwa</b><p>Like, comment ko follow da aka yi maka zai bayyana a nan.</p></div>}</section>}
      </main>

      <aside className="rightbar"><div className="right-card"><span className="eyebrow">ALL IN ONE</span><h3>Haɗuwa. Raba ra'ayi. Abota.</h3><p>Wuri guda domin sadarwa da al'umma cikin mutunci.</p><div className="mini-stat"><span><Users size={16}/> Community first</span><Check size={18}/></div></div><div className="right-note">Ka kasance mai mutunta kowa. Ka kiyaye bayananka.</div></aside>
    </div>

    <nav className="mobile-nav">{nav.map(({name,icon:Icon}) => <button key={name} className={page === name ? "mobile-link active" : "mobile-link"} onClick={() => { setPage(name); if(name !== "Chat") setChatMobileOpen(false); }}><Icon size={21}/><span>{name}</span></button>)}</nav>

    {menuOpen && <div className="menu-backdrop" onClick={() => setMenuOpen(false)}><section className="quick-menu" onClick={e => e.stopPropagation()}><div className="quick-menu-head"><b>More options</b><button className="icon-button" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={18}/></button></div><button onClick={() => { setMenuOpen(false); if(user) setPage("Create Group"); else openAuth("login"); }}><Users size={19}/> Create Group</button><button onClick={() => { setMenuOpen(false); if(user) setPage("Create Page"); else openAuth("login"); }}><Plus size={19}/> Create Page</button><button onClick={() => { setMenuOpen(false); if(user) setPage("Change Password"); else openAuth("login"); }}><Edit3 size={19}/> Change Password</button>{user && <button className="menu-logout" onClick={() => { setMenuOpen(false); logout(); }}>Log out</button>}</section></div>}
    {!guestLock && page === "Change Password" && <section className="settings-page card"><div className="page-heading"><div><span className="eyebrow">ACCOUNT SECURITY</span><h1>Change Password</h1><p>Sabunta password ɗinka domin kare account.</p></div></div><form className="settings-form" onSubmit={changePassword}><label>Current password<input type="password" autoComplete="current-password" required value={passwordForm.oldPassword} onChange={e => setPasswordForm(v => ({...v,oldPassword:e.target.value}))}/></label><label>New password<input type="password" autoComplete="new-password" minLength="8" required value={passwordForm.newPassword} onChange={e => setPasswordForm(v => ({...v,newPassword:e.target.value}))}/></label><label>Confirm new password<input type="password" autoComplete="new-password" minLength="8" required value={passwordForm.confirmPassword} onChange={e => setPasswordForm(v => ({...v,confirmPassword:e.target.value}))}/></label><button className="primary" disabled={busy}>{busy ? "Saving…" : "Update password"}</button></form></section>}
    {!guestLock && page === "Create Group" && <section className="settings-page card"><div className="page-heading"><div><span className="eyebrow">COMMUNITY</span><h1>Create Group</h1><p>Ƙirƙiri wuri domin tattaunawa da mutane masu ra'ayi iri ɗaya.</p></div></div><div className="feature-coming"><Users size={34}/><b>Group creation</b><p>Shafin ya shirya a UI. Don a adana groups da members da gaske, sai an ƙara Groups da Group Members tables a Appwrite.</p></div></section>}
    {!guestLock && page === "Create Page" && <section className="settings-page card"><div className="page-heading"><div><span className="eyebrow">PUBLIC PRESENCE</span><h1>Create Page</h1><p>Ƙirƙiri shafin ƙungiya, kasuwanci ko brand.</p></div></div><div className="feature-coming"><Plus size={34}/><b>Page creation</b><p>Shafin ya shirya a UI. Don a adana pages da followers da gaske, sai an ƙara Pages da Page Followers tables a Appwrite.</p></div></section>}
    {lightbox && <div className="photo-lightbox" role="dialog" aria-modal="true" aria-label="Photo viewer" onClick={() => setLightbox(null)}><button className="lightbox-close" aria-label="Close photo" onClick={() => setLightbox(null)}><X size={27}/></button><img src={lightbox} alt="Full-size post" onClick={e => e.stopPropagation()}/></div>}
    {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss"><X size={16}/></button></div>}
    {authOpen && <div className="modal-backdrop" onClick={() => setAuthOpen(false)}><section className="auth-modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setAuthOpen(false)} aria-label="Close"><X/></button><div className="auth-brand"><span className="brand-mark">A</span><b>All In One</b></div><h2>{authMode === "login" ? "Welcome back" : "Join All In One"}</h2><p>{authMode === "login" ? "Shiga domin ganin posts da yin hulɗa." : "Yi register domin shiga cikin al'umma."}</p><form onSubmit={submitAuth}>{authMode === "signup" && <label>Your name<input required value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Full name"/></label>}<label>Email address<input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input type="password" minLength="8" required value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters"/></label>{authError && <div className="error-text">{authError}</div>}<button className="primary full" disabled={busy}>{busy ? "Please wait…" : authMode === "login" ? "Log in" : "Create account"}</button></form><div className="auth-switch">{authMode === "login" ? "Don't have an account?" : "Already have an account?"} <button onClick={() => { setAuthMode(authMode === "login" ? "signup" : "login"); setAuthError(""); }}>{authMode === "login" ? "Sign up" : "Log in"}</button></div><small className="secure-note">Secure sign-in powered by Appwrite</small></section></div>}
  </div>;
}

function PersonCard({ person, following, onFollow, onChat }) {
  return <article className="person-card card"><Avatar name={person.display_name || "Member"}/><div className="person-info"><b>{person.display_name || "Member"}</b><span>All In One member</span></div><button className={following ? "outline follow-btn following" : "primary small follow-btn"} onClick={onFollow}>{following ? "Following" : "Follow"}</button><button className="icon-button chat-icon" onClick={onChat} aria-label="Chat"><MessageCircle size={18}/></button></article>;
}

function PostCard({ post, user, profile, liked, likeCount, onLike, onComment, onShare, openComments, comments, draft, setDraft, submitComment, onEditPost, onDeletePost, onEditComment, onDeleteComment, onOpenPhoto }) {
  const mine = post.user_id === user?.$id;
  return <article className="post card">
    <div className="post-head"><Avatar name={post.author || (mine ? profile?.display_name : "Member")}/><div className="post-author"><b>{post.author || (mine ? profile?.display_name : "All In One Member")}</b><span>{ago(post.created_at || post.$createdAt)} · <span className="public-dot">●</span> Members</span></div>
      {mine && <div className="post-menu"><button className="icon-button muted" aria-label="Post options" onClick={e => e.currentTarget.nextSibling.classList.toggle("show")}><MoreHorizontal size={20}/></button><div className="post-menu-pop"><button onClick={() => onEditPost(post)}><Edit3 size={15}/> Edit post</button><button onClick={() => onDeletePost(post)}><Trash2 size={15}/> Delete post</button></div></div>}
    </div>
    {post.content && <p className="post-copy">{post.content}</p>}
    {post.media_url && (post.media_type === "video" ? <video className="post-media" src={post.media_url} controls/> : <img className="post-media" src={post.media_url} alt="Post attachment" role="button" tabIndex={0} onClick={() => onOpenPhoto(post.media_url)} onKeyDown={e => { if(e.key === "Enter" || e.key === " ") onOpenPhoto(post.media_url); }}/>)}
    <div className="post-stats"><span>{likeCount} likes</span><button onClick={() => onComment(post.$id)}>{comments.length} comments</button></div>
    <div className="post-actions"><button className={liked.includes(post.$id) ? "post-action liked" : "post-action"} onClick={() => onLike(post.$id)}><Heart size={20} fill={liked.includes(post.$id) ? "currentColor" : "none"}/><span>Like</span></button><button className="post-action" onClick={() => onComment(post.$id)}><MessageCircle size={20}/><span>Comment</span></button><button className="post-action" onClick={() => onShare(post)}><Share2 size={20}/><span>Share</span></button></div>
    {openComments && <div className="comments-area">
      {comments.map(comment => <div className="comment-item" key={comment.$id}><Avatar name={comment.author || "Member"} size="sm"/><div className="comment-content"><div><b>{comment.author || "Member"}</b><p>{comment.content}</p></div>{comment.user_id === user.$id && <div className="comment-tools"><button onClick={() => onEditComment(comment)} aria-label="Edit comment"><Edit3 size={14}/></button><button onClick={() => onDeleteComment(comment)} aria-label="Delete comment"><Trash2 size={14}/></button></div>}</div></div>)}
      <form className="comment-form" onSubmit={submitComment}><input aria-label="Write a comment" placeholder="Write a comment…" value={draft} onChange={e => setDraft(e.target.value)}/><button className="primary small" disabled={!draft.trim()}><Send size={15}/></button></form>
    </div>}
  </article>;
}
