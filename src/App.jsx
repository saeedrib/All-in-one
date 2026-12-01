import { useEffect, useMemo, useState } from "react";
import { Home, Search, Bell, UserRound, ImagePlus, Video, Smile, Heart, MessageCircle, Share2, MoreHorizontal, Compass, LogOut, X, Menu, Camera, Send, Users, ShieldCheck, Moon, Sun } from "lucide-react";
import { account, getCurrentUser, isConfigured, loadFeed, publishPost, ensureProfile, toggleLike, countLikes, listMyLikes, listComments, addComment, listPeople, listMyFollows, toggleFollow, ID } from "./lib/appwrite";

function Avatar({ name = "A", url, size = "md" }) {
  return <div className={`avatar ${size}`}>{url ? <img src={url} alt="" /> : (name.trim()[0] || "A").toUpperCase()}</div>;
}
function timeAgo(value) {
  const seconds = Math.max(1, Math.floor((Date.now() - new Date(value || Date.now()).getTime()) / 1000));
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return Math.floor(seconds/60) + "m";
  if (seconds < 86400) return Math.floor(seconds/3600) + "h";
  return Math.floor(seconds/86400) + "d";
}

export default function App() {
  const [user, setUser] = useState(null);
  const [feed, setFeed] = useState([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [page, setPage] = useState("Home");
  const [authMode, setAuthMode] = useState("login");
  const [authOpen, setAuthOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [authError, setAuthError] = useState("");
  const [composer, setComposer] = useState("");
  const [media, setMedia] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [liked, setLiked] = useState([]);
  const [likeCounts, setLikeCounts] = useState({});
  const [openComments, setOpenComments] = useState({});
  const [commentsByPost, setCommentsByPost] = useState({});
  const [commentDrafts, setCommentDrafts] = useState({});
  const [people, setPeople] = useState([]);
  const [following, setFollowing] = useState([]);
  const [search, setSearch] = useState("");
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => { getCurrentUser().then(u => { if (u) setUser(u); }); }, []);
  useEffect(() => { if (user && isConfigured) { ensureProfile(user).catch(() => {}); listMyLikes(user.$id).then(rows => setLiked(rows.map(row => row.post_id))).catch(() => {}); listMyFollows(user.$id).then(rows => setFollowing(rows.map(row => row.following_id))).catch(() => {}); listPeople(user.$id).then(setPeople).catch(() => {}); } else if (isConfigured) { listPeople("").then(setPeople).catch(() => {}); } }, [user]);
  useEffect(() => {
    let active = true;
    setFeedLoading(true);
    loadFeed().then(async rows => {
      if (!active) return;
      setFeed(rows);
      const counts = await Promise.all(rows.map(async row => [row.$id, await countLikes(row.$id).catch(() => 0)]));
      if (active) setLikeCounts(Object.fromEntries(counts));
    }).catch(() => {
      if (active) { setFeed([]); setNotice("The public feed could not load. Please refresh in a moment."); }
    }).finally(() => { if (active) setFeedLoading(false); });
    return () => { active = false; };
  }, [user]);

  const visibleFeed = useMemo(() => feed.filter(p => (p.content || "").toLowerCase().includes(search.toLowerCase()) || (p.author || "").toLowerCase().includes(search.toLowerCase())), [feed, search]);

  async function submitAuth(e) {
    e.preventDefault(); setAuthError(""); setBusy(true);
    try {
      if (!isConfigured) throw new Error("Appwrite is not configured yet. Add the VITE_APPWRITE settings in your hosting environment.");
      if (authMode === "signup") {
        if (!displayName.trim()) throw new Error("Please enter your name.");
        await account.create({ userId: ID.unique(), email, password, name: displayName.trim() });
      }
      await account.createEmailPasswordSession({ email, password });
      const signedIn = await account.get();
      setUser(signedIn);
      await ensureProfile(signedIn).catch(() => {});
      setAuthOpen(false); setPassword("");
    } catch (err) { setAuthError(err.message || "Unable to sign in. Please try again."); }
    finally { setBusy(false); }
  }
  async function logout() {
    try { await account.deleteSession({ sessionId: "current" }); } catch {}
    setUser(null); setPage("Home");
  }
  async function handleFollow(targetId) {
    if (!user) { setAuthOpen(true); return; }
    try {
      const nowFollowing = await toggleFollow(user, targetId);
      setFollowing(old => nowFollowing ? [...old, targetId] : old.filter(id => id !== targetId));
    } catch (err) { setNotice(err.message || "Could not update follow."); }
  }
  async function handleLike(postId) {
    if (!user) { setAuthOpen(true); return; }
    try {
      const nowLiked = await toggleLike(user, postId);
      setLiked(old => nowLiked ? [...old, postId] : old.filter(id => id !== postId));
      setLikeCounts(old => ({ ...old, [postId]: Math.max(0, (old[postId] || 0) + (nowLiked ? 1 : -1)) }));
    } catch (err) { setNotice(err.message || "Could not update like."); }
  }
  async function toggleComments(postId) {
    const opening = !openComments[postId];
    setOpenComments(old => ({ ...old, [postId]: opening }));
    if (opening && !commentsByPost[postId]) {
      try { const rows = await listComments(postId); setCommentsByPost(old => ({ ...old, [postId]: rows })); }
      catch (err) { setNotice("Comments could not be loaded. Check table permissions."); }
    }
  }
  async function submitComment(e, postId) {
    e.preventDefault();
    const content = (commentDrafts[postId] || "").trim();
    if (!user) { setAuthOpen(true); return; }
    if (!content) return;
    try {
      const row = await addComment(user, postId, content);
      setCommentsByPost(old => ({ ...old, [postId]: [...(old[postId] || []), { ...row, author: user.name || user.email }] }));
      setCommentDrafts(old => ({ ...old, [postId]: "" }));
    } catch (err) { setNotice(err.message || "Could not add comment."); }
  }

  async function submitPost(e) {
    e.preventDefault();
    if (!user) { setAuthOpen(true); return; }
    if (!composer.trim() && !media) return;
    setBusy(true);
    try {
      const row = await publishPost(user, composer, media);
      setFeed(old => [{ ...row, author: user.name || user.email, likes: 0 }, ...old]);
      setComposer(""); setMedia(null); setNotice("Your post has been shared.");
    } catch (err) { setNotice(err.message || "Could not publish. Check Appwrite permissions and storage settings."); }
    finally { setBusy(false); }
  }

  const nav = [{name:"Home",icon:Home},{name:"Explore",icon:Compass},{name:"Create",icon:ImagePlus},{name:"Profile",icon:UserRound}];
  return <div className={`app-shell ${darkMode ? "dark-mode" : ""}`}>
    <header className="topbar">
      <a className="brand" href="#" onClick={e=>{e.preventDefault();setPage("Home")}}><span className="brand-mark">A</span><span>All In One</span></a>
      <div className="top-search"><Search size={18}/><input aria-label="Search posts" placeholder="Search All In One" value={search} onChange={e=>{setSearch(e.target.value);setPage("Explore")}} /></div>
      <div className="top-actions"><button className="icon-button theme-toggle" aria-label="Toggle colour theme" onClick={()=>setDarkMode(v=>!v)}>{darkMode?<Sun size={19}/>:<Moon size={19}/>}</button><button className="icon-button notification-button" aria-label="Notifications" onClick={()=>setPage("Notifications")}><Bell size={19}/></button>{user ? <button className="user-chip" onClick={()=>setPage("Profile")}><Avatar name={user.name || user.email}/></button> : <><button className="guest-login" onClick={()=>{setAuthMode("login");setAuthOpen(true)}}>Log in</button><button className="primary small" onClick={()=>{setAuthMode("signup");setAuthOpen(true)}}>Join free</button></>}</div>
    </header>
    <div className="layout">
      <aside className="sidebar">
        <div className="side-links">{nav.map(({name,icon:Icon})=><button key={name} className={page===name?"side-link active":"side-link"} onClick={()=>setPage(name)}><Icon size={20}/>{name}</button>)}</div>
        <div className="side-card"><div className="side-card-icon"><Users size={20}/></div><b>Find your people</b><p>Discover conversations and connect with your community.</p><button className="text-button" onClick={()=>setPage("Explore")}>Explore now <span>→</span></button></div>
        <div className="side-footer">All In One · Connect better</div>
      </aside>
      <main className="main-content">
        {page === "Home" || page === "Explore" ? <>
          <div className="welcome"><div><span className="eyebrow">{page==="Home"?"YOUR COMMUNITY":"DISCOVER"}</span><h1>{page==="Home"?"Your world, together.":"Explore All In One"}</h1><p>{page==="Home"?"See what friends and your community are sharing.":"Find posts and conversations from your community."}</p></div><div className="welcome-art"><Users size={34}/></div></div>
          {user ? <form className="composer card" onSubmit={submitPost}><div className="composer-top"><Avatar name={user.name || user.email}/><textarea aria-label="Write a post" placeholder="What's happening?" value={composer} onChange={e=>setComposer(e.target.value)} rows="2"/></div>{media && <div className="selected-file">{media.name}<button type="button" onClick={()=>setMedia(null)} aria-label="Remove file"><X size={16}/></button></div>}<div className="composer-bottom"><label className="attach"><ImagePlus size={18}/> Photo / Video<input type="file" accept="image/*,video/*" hidden onChange={e=>setMedia(e.target.files?.[0] || null)}/></label><button className="primary" disabled={busy || (!composer.trim()&&!media)}><Send size={16}/> {busy?"Sharing…":"Share post"}</button></div></form> : <div className="join-banner"><div><b>Welcome to your new social space</b><p>Browse public posts freely. Join for free to publish, comment, like and follow people.</p></div><button className="primary" onClick={()=>{setAuthMode("signup");setAuthOpen(true)}}>Create free account</button></div>}
          <div className="feed-heading"><div><h2>{page==="Home"?"Latest from the community":"Search results"}</h2><span className="feed-subtitle">Public posts · No account needed to browse</span></div><span>{visibleFeed.length} posts</span></div>
          {page==="Explore" && <section className="people-section"><div className="feed-heading"><h2>People to connect with</h2><span>{people.length} people</span></div><div className="people-grid">{people.filter(person => (person.display_name || "").toLowerCase().includes(search.toLowerCase())).map(person=><div className="person-card card" key={person.$id}><Avatar name={person.display_name || "Member"}/><div className="person-info"><b>{person.display_name || "Member"}</b><span>All In One member</span></div><button className={following.includes(person.user_id)?"outline follow-btn following":"primary small follow-btn"} onClick={()=>handleFollow(person.user_id)}>{following.includes(person.user_id)?"Following":"Follow"}</button></div>)}</div></section> }
          <div className="feed-list">{feedLoading ? <div className="loading-feed card"><span className="loading-spinner"></span><b>Loading public posts…</b><p>Getting the latest from All In One.</p></div> : visibleFeed.length ? visibleFeed.map(post=><article className="post card" key={post.$id}><div className="post-head"><Avatar name={post.author || post.user_id || "Member"}/><div className="post-author"><b>{post.author || (post.user_id==="allinone"?"All In One Community":"All In One Member")}</b><span>{timeAgo(post.created_at || post.$createdAt)} · <span className="public-dot">●</span> Public</span></div><button className="icon-button muted" aria-label="More options"><MoreHorizontal size={20}/></button></div><p className="post-copy">{post.content}</p>{post.media_url && (post.media_type==="video"?<video className="post-media" src={post.media_url} controls/>:<img className="post-media" src={post.media_url} alt="Post attachment"/>)}<div className="post-stats"><span>💙 {likeCounts[post.$id] ?? post.likes ?? 0} likes</span><span>{commentsByPost[post.$id]?.length || 0} comments</span></div><div className="post-actions"><button className={liked.includes(post.$id)?"post-action liked":"post-action"} onClick={()=>handleLike(post.$id)}><Heart size={18} fill={liked.includes(post.$id)?"currentColor":"none"}/> Like</button><button className="post-action" onClick={()=>toggleComments(post.$id)}><MessageCircle size={18}/> Comment</button><button className="post-action" onClick={()=>navigator.share?.({title:"All In One",text:post.content,url:location.href}).catch(()=>{})}><Share2 size={18}/> Share</button></div>{openComments[post.$id] && <div className="comments-area">
              {(commentsByPost[post.$id] || []).map(comment => <div className="comment-item" key={comment.$id}><Avatar name={comment.author || comment.user_id} size="sm"/><div><b>{comment.author || "Member"}</b><p>{comment.content}</p></div></div>)}
              <form className="comment-form" onSubmit={e=>submitComment(e,post.$id)}><input aria-label="Write a comment" placeholder={user?"Write a comment…":"Log in to comment"} value={commentDrafts[post.$id] || ""} onChange={e=>setCommentDrafts(old=>({...old,[post.$id]:e.target.value}))}/><button className="primary small" disabled={!user || !(commentDrafts[post.$id] || "").trim()}>Send</button></form>
            </div>}</article>) : <div className="empty card"><Search size={26}/><b>{search?"No posts found":"The community is just getting started"}</b><p>{search?"Try another search term.":"Be among the first to share something with everyone."}</p>{!search && <button className="primary" onClick={()=>{setAuthMode("signup");setAuthOpen(true)}}>Create your free account</button>}</div>}</div>
        </> : page==="Create" ? <section className="create-page"><div className="page-intro"><span className="eyebrow">CREATE SOMETHING</span><h1>Share a moment</h1><p>Post an update, photo or video for your community.</p></div>{user ? <form className="composer card create-composer" onSubmit={submitPost}><div className="composer-top"><Avatar name={user.name || user.email}/><textarea aria-label="Write a post" placeholder="What would you like to share?" value={composer} onChange={e=>setComposer(e.target.value)} rows="5"/></div>{media && <div className="selected-file">{media.name}<button type="button" onClick={()=>setMedia(null)} aria-label="Remove file"><X size={16}/></button></div>}<div className="composer-bottom"><label className="attach"><ImagePlus size={18}/> Add photo or video<input type="file" accept="image/*,video/*" hidden onChange={e=>setMedia(e.target.files?.[0] || null)}/></label><button className="primary" disabled={busy || (!composer.trim()&&!media)}><Send size={16}/> {busy?"Publishing…":"Publish post"}</button></div></form>:<div className="join-banner"><div><b>Join the conversation</b><p>Create a free account to publish posts, photos and videos.</p></div><button className="primary" onClick={()=>{setAuthMode("signup");setAuthOpen(true)}}>Join free</button></div>}</section> : page==="Profile" ? <section className="card profile-card"><div className="profile-cover"></div><Avatar name={user?.name || "Guest"} size="xl"/><h1>{user?.name || "Your profile"}</h1><p>{user?.email || "Sign in to view your profile and manage your account."}</p>{user?<button className="outline" onClick={logout}><LogOut size={17}/> Log out</button>:<button className="primary" onClick={()=>setAuthOpen(true)}>Log in / Sign up</button>}</section>
        : page==="Notifications" ? <section className="card empty"><Bell size={28}/><h2>You're all caught up</h2><p>New activity and updates will appear here.</p></section>
        : <section className="card empty"><Compass size={28}/><h2>Explore your community</h2><p>Search posts using the search bar above.</p><button className="outline" onClick={()=>setPage("Home")}>Back to Home</button></section>}
      </main>
      <aside className="rightbar"><div className="right-card"><span className="eyebrow">COMMUNITY</span><h3>A place to belong.</h3><p>Share ideas, celebrate moments and make meaningful connections.</p><div className="mini-stat"><span><Users size={16}/> Community first</span><ShieldCheck size={18}/></div></div><div className="right-note">Be kind. Stay safe. Respect everyone.</div></aside>
    </div>
    <nav className="mobile-nav">{nav.map(({name,icon:Icon})=><button key={name} className={page===name?"mobile-link active":"mobile-link"} onClick={()=>setPage(name)}><Icon size={21}/><span>{name}</span></button>)}</nav>
    {notice && <div className="toast" role="status">{notice}<button onClick={()=>setNotice("")} aria-label="Dismiss"><X size={16}/></button></div>}
    {authOpen && <div className="modal-backdrop" onClick={()=>setAuthOpen(false)}><section className="auth-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setAuthOpen(false)} aria-label="Close"><X/></button><div className="auth-brand"><span className="brand-mark">A</span><b>All In One</b></div><h2>{authMode==="login"?"Welcome back":"Join the community"}</h2><p>{authMode==="login"?"Log in to continue to your world.":"Create your account and start connecting."}</p><form onSubmit={submitAuth}>{authMode==="signup"&&<label>Your name<input required value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="Full name"/></label>}<label>Email address<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input type="password" minLength="8" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label>{authError&&<div className="error-text">{authError}</div>}<button className="primary full" disabled={busy}>{busy?"Please wait…":authMode==="login"?"Log in":"Create account"}</button></form><div className="auth-switch">{authMode==="login"?"Don't have an account?":"Already have an account?"} <button onClick={()=>{setAuthMode(authMode==="login"?"signup":"login");setAuthError("")}}>{authMode==="login"?"Sign up":"Log in"}</button></div><small className="secure-note">Secure sign-in powered by Appwrite</small></section></div>}
  </div>;
}